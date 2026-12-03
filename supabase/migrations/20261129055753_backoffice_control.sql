-- Backoffice · ficha y control: suspender/reactivar y cambiar de plan sin perder días, anular pagos,
-- días de cortesía, límites y funciones por cliente, notas y próximo contacto.
-- Todo vencimiento sale de private.next_period: la vista previa y la acción nunca pueden diferir.

-- ---------------------------------------------------------------------------
-- Datos
-- ---------------------------------------------------------------------------
-- Suspendida a mano (distinto de "cancelada por falta de pago", que hace la tarea diaria).
alter table public.subscriptions add column suspended_at timestamptz;
-- Las suspendidas antes de esta migración: canceladas con el período todavía vigente.
update public.subscriptions set suspended_at = updated_at
where status = 'canceled' and (case when plan_code is null then trial_ends_at else current_period_end end) > updated_at;

alter table public.platform_payments
  add column voided_at timestamptz,
  add column voided_by uuid,
  add column void_reason text check (length(void_reason) <= 200),
  -- Cómo estaba la suscripción antes de este pago (para poder volver atrás al anularlo).
  add column before jsonb,
  add constraint platform_payments_void_reason check (voided_at is null or void_reason is not null);

-- El dueño ve solo sus pagos válidos, y nunca las columnas internas.
drop policy platform_payments_select on public.platform_payments;
create policy platform_payments_select on public.platform_payments for select to authenticated
  using (voided_at is null and public.has_role(org_id, array['owner']::public.member_role[]));
revoke select on public.platform_payments from anon, authenticated;
grant select (id, org_id, plan_code, months, amount_gs, method, reference, period_start, period_end, paid_at, voided_at)
  on public.platform_payments to authenticated;

-- Lo que hace el equipo de Glød (bo.*) es interno: no lo lee el negocio.
drop policy audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log for select to authenticated
  using (action not like 'bo.%' and public.has_role(org_id, array['owner', 'manager']::public.member_role[]));

-- Seguimiento interno de cada cliente. Sin políticas ni permisos: solo por RPC del backoffice.
create table public.platform_accounts (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  next_contact_on date,
  next_contact_note text check (length(next_contact_note) <= 200),
  suspend_reason text check (length(suspend_reason) <= 200),
  updated_at timestamptz not null default now()
);
create table public.platform_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  body text not null check (length(trim(body)) between 2 and 1000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  hidden_at timestamptz
);
create index platform_notes_org_idx on public.platform_notes (org_id, created_at desc);
alter table public.platform_accounts enable row level security;
alter table public.platform_notes enable row level security;
revoke all on public.platform_accounts, public.platform_notes from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Límites: un ajuste solo puede ampliar el plan (null = sin tope).
-- Antes lo reemplazaba: al subir de plan, el cliente podía quedar con menos.
-- ---------------------------------------------------------------------------
create function private.limit_with_plan(_org uuid, _plan text, _key text) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  _base int;
  _override int;
begin
  select value into _base from public.plan_limits where plan_code = coalesce(_plan, 'starter') and key = _key;
  if found and _base is null then
    return null;
  end if;
  select value into _override from public.org_limit_overrides where org_id = _org and key = _key;
  if found then
    return case when _override is null then null else greatest(_override, coalesce(_base, 0)) end;
  end if;
  return coalesce(_base, 0);
end;
$$;

create or replace function public.org_limit(_org uuid, _key text) returns int
language sql stable security definer set search_path = '' as $$
  select private.limit_with_plan(_org, (select plan_code from public.subscriptions where org_id = _org), _key);
$$;

-- ---------------------------------------------------------------------------
-- Vencimientos
-- ---------------------------------------------------------------------------
-- Vencimiento real: si está suspendida, los días suspendidos se devuelven (si le quedaban días).
create function private.effective_end(_org uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case
    when s.suspended_at is not null and e.ends_at > s.suspended_at then
      private.local_midnight_after(_org, e.ends_at - interval '1 microsecond',
        1 + (now() at time zone o.timezone)::date - (s.suspended_at at time zone o.timezone)::date)
    else e.ends_at
  end
  from public.subscriptions s
  join public.organizations o on o.id = s.org_id,
  lateral (select public.subscription_ends_at(s.org_id) as ends_at) e
  where s.org_id = _org;
$$;

-- Único cálculo de vencimientos (siempre a las 00:00 del negocio):
--   · _days: suma o quita días. Si ya venció, cuenta desde hoy.
--   · _plan + _months: pago. Mismo plan: se suma al final. Otro plan: primero convierte los días
--     que le quedan según el precio de cada plan (redondeado a favor del cliente).
--   · _plan con _months = 0: solo cambia de plan (convierte los días).
create function private.next_period(_org uuid, _plan text, _months int, _days int,
                                    out starts_at timestamptz, out ends_at timestamptz,
                                    out remaining_days int, out converted_days int)
language plpgsql stable security definer set search_path = '' as $$
declare
  _s public.subscriptions;
  _tz text;
  _today date;
  _cur timestamptz := private.effective_end(_org);
  _end_date date;
  _start date;
  _old bigint;
  _new bigint;
begin
  select * into _s from public.subscriptions where org_id = _org;
  if not found then
    raise exception 'Ese negocio no existe' using errcode = 'P0002';
  end if;
  select timezone into _tz from public.organizations where id = _org;
  _today := (now() at time zone _tz)::date;
  -- Primer día sin servicio (aunque el vencimiento no caiga justo a las 00:00).
  _end_date := ((_cur - interval '1 microsecond') at time zone _tz)::date + 1;
  remaining_days := case when _cur > now() then _end_date - _today else 0 end;
  converted_days := remaining_days;

  if _days is not null then
    if _days = 0 or _days not between -365 and 365 then
      raise exception 'Entre 1 y 365 días' using errcode = 'P0001';
    end if;
    if _cur is null and _s.status = 'active' then
      raise exception 'Esta cuenta no tiene vencimiento' using errcode = 'P0001';
    end if;
    if _days < 0 and -_days > remaining_days then
      raise exception 'No podés quitar tantos días: le quedan %', remaining_days using errcode = 'P0001';
    end if;
    _start := case when remaining_days > 0 then _end_date else _today end;
    starts_at := _start::timestamp at time zone _tz;
    ends_at := (_start + _days)::timestamp at time zone _tz;
    return;
  end if;

  select price_gs into _new from public.plans where code = _plan and active;
  if not found then
    raise exception 'Ese plan no existe' using errcode = 'P0001';
  end if;
  if _months is null or _months not between 0 and 24 then
    raise exception 'Entre 1 y 24 meses' using errcode = 'P0001';
  end if;
  if _s.plan_code is null then
    converted_days := 0; -- la prueba no tiene valor: el plan pago empieza hoy
  elsif _s.plan_code <> _plan and remaining_days > 0 then
    select price_gs into _old from public.plans where code = _s.plan_code;
    if _new > 0 and _old > 0 then
      converted_days := ceil(remaining_days::numeric * _old / _new);
    end if;
  end if;

  if _months = 0 then
    if _s.plan_code is null or _s.plan_code = _plan or (_cur is not null and remaining_days = 0) then
      raise exception 'Solo se cambia el plan de una cuenta con un plan vigente distinto. Si venció, registrá un pago.'
        using errcode = 'P0001';
    end if;
    starts_at := _today::timestamp at time zone _tz;
    ends_at := case when _cur is null then null else (_today + converted_days)::timestamp at time zone _tz end;
    return;
  end if;
  _start := _today + converted_days;
  starts_at := _start::timestamp at time zone _tz;
  ends_at := (_start + make_interval(months => _months))::date::timestamp at time zone _tz;
end;
$$;

-- Aplica un vencimiento. Siempre deja la cuenta habilitada (levanta la suspensión).
-- _expected: lo que mostró la vista previa; evita confirmar sobre datos viejos o dos veces.
create function private.apply_period(_org uuid, _plan text, _ends timestamptz, _expected timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if _expected is not null and _expected is distinct from _ends then
    raise exception 'La cuenta cambió mientras tanto. Revisá la nueva fecha y confirmá de nuevo.' using errcode = 'P0001';
  end if;
  update public.subscriptions
  set plan_code = _plan,
      status = case when _plan is null then 'trialing' else 'active' end::public.subscription_status,
      trial_ends_at = case when _plan is null then _ends else trial_ends_at end,
      current_period_end = case when _plan is null then current_period_end else _ends end,
      suspended_at = null, expired_at = null, trial_ending_notified_at = null, updated_at = now()
  where org_id = _org;
  update public.platform_accounts set suspend_reason = null, updated_at = now() where org_id = _org;
end;
$$;

create function private.assert_reason(_reason text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if length(trim(coalesce(_reason, ''))) < 3 then
    raise exception 'Escribí el motivo' using errcode = 'P0001';
  end if;
  return left(trim(_reason), 200);
end;
$$;

-- Bloquea la suscripción para que dos acciones sobre el mismo negocio no se pisen.
create function private.lock_subscription(_org uuid) returns public.subscriptions
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions;
begin
  perform private.assert_platform_admin();
  select * into _s from public.subscriptions where org_id = _org for update;
  if not found then
    raise exception 'Ese negocio no existe' using errcode = 'P0002';
  end if;
  return _s;
end;
$$;

-- Qué pasaría, sin cambiar nada (incluye si queda por encima de los límites del plan nuevo).
create function public.bo_preview_period(_org uuid, _plan text default null, _months int default 0, _days int default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  _p record;
begin
  perform private.assert_platform_admin();
  select * into _p from private.next_period(_org, _plan, _months, _days);
  return jsonb_build_object(
    'current_ends_at', private.effective_end(_org), 'ends_at', _p.ends_at,
    'remaining_days', _p.remaining_days, 'converted_days', _p.converted_days,
    'branches', (select count(*) from public.branches where org_id = _org and active),
    'staff', (select count(*) from public.staff where org_id = _org and active),
    'max_branches', case when _plan is null then public.org_limit(_org, 'max_branches') else private.limit_with_plan(_org, _plan, 'max_branches') end,
    'max_staff', case when _plan is null then public.org_limit(_org, 'max_staff') else private.limit_with_plan(_org, _plan, 'max_staff') end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Pagos
-- ---------------------------------------------------------------------------
drop function public.bo_register_payment(uuid, text, int, bigint, public.platform_payment_method, text, text);
create function public.bo_register_payment(_org uuid, _plan text, _months int, _amount_gs bigint,
                                           _method public.platform_payment_method default 'transfer',
                                           _reference text default null, _note text default null,
                                           _expected_end timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _p record;
  _id uuid;
begin
  if _months is null or _months not between 1 and 24 then
    raise exception 'Entre 1 y 24 meses' using errcode = 'P0001';
  end if;
  if _amount_gs is null or _amount_gs < 0 then
    raise exception 'Monto inválido' using errcode = 'P0001';
  end if;
  select * into _p from private.next_period(_org, _plan, _months, null);
  perform private.apply_period(_org, _plan, _p.ends_at, _expected_end);

  insert into public.platform_payments (org_id, plan_code, months, amount_gs, method, reference, note, period_start, period_end, before)
  values (_org, _plan, _months, _amount_gs, _method, nullif(trim(_reference), ''), nullif(trim(_note), ''), _p.starts_at, _p.ends_at,
    jsonb_build_object('plan_code', _s.plan_code, 'status', _s.status, 'trial_ends_at', _s.trial_ends_at,
      'current_period_end', _s.current_period_end, 'suspended_at', _s.suspended_at, 'expired_at', _s.expired_at,
      'requested_plan_code', _s.requested_plan_code, 'requested_at', _s.requested_at,
      'suspend_reason', (select suspend_reason from public.platform_accounts where org_id = _org)))
  returning id into _id;

  update public.subscriptions set requested_plan_code = null, requested_at = null where org_id = _org;
  delete from public.org_modules where org_id = _org and source = 'trial';
  perform private.audit(_org, 'bo.payment_registered', 'platform_payments', _id,
    jsonb_build_object('plan', _plan, 'months', _months, 'amount_gs', _amount_gs, 'to', _p.ends_at));
  return jsonb_build_object('id', _id, 'period_end', _p.ends_at);
end;
$$;

-- ¿Anularlo puede devolver la cuenta a como estaba? Solo si nada cambió desde ese pago.
create function private.payment_is_last_change(_payment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p.voided_at is null and p.before is not null and s.suspended_at is null
    and s.plan_code = p.plan_code and s.current_period_end = p.period_end
    -- Nunca saltear un pago posterior que sigue valiendo.
    and not exists (select 1 from public.platform_payments x
                    where x.org_id = p.org_id and x.voided_at is null and x.paid_at > p.paid_at), false)
  from public.platform_payments p join public.subscriptions s on s.org_id = p.org_id
  where p.id = _payment;
$$;

-- Anular un pago mal cargado. Siempre deja de contar en lo cobrado. Si fue el último cambio, la
-- cuenta vuelve a como estaba; si no, el plan y el vencimiento no se tocan (se ajustan aparte).
-- _expect_restore: lo que avisó la pantalla; si cambió, no hace nada.
create function public.bo_void_payment(_payment uuid, _reason text, _expect_restore boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _pay public.platform_payments;
  _s public.subscriptions;
  _restore boolean;
  _why text := private.assert_reason(_reason);
begin
  perform private.assert_platform_admin();
  _s := private.lock_subscription((select org_id from public.platform_payments where id = _payment));
  select * into _pay from public.platform_payments where id = _payment;
  if _pay.voided_at is not null then
    raise exception 'Ese pago ya está anulado' using errcode = 'P0001';
  end if;
  _restore := private.payment_is_last_change(_payment);
  if _restore is distinct from _expect_restore then
    raise exception 'La cuenta cambió mientras tanto. Revisá y confirmá de nuevo.' using errcode = 'P0001';
  end if;

  update public.platform_payments set voided_at = now(), voided_by = auth.uid(), void_reason = _why where id = _payment;
  if _restore then
    update public.subscriptions
    set plan_code = _pay.before ->> 'plan_code',
        status = (_pay.before ->> 'status')::public.subscription_status,
        trial_ends_at = (_pay.before ->> 'trial_ends_at')::timestamptz,
        current_period_end = (_pay.before ->> 'current_period_end')::timestamptz,
        suspended_at = (_pay.before ->> 'suspended_at')::timestamptz,
        expired_at = (_pay.before ->> 'expired_at')::timestamptz,
        requested_plan_code = _pay.before ->> 'requested_plan_code',
        requested_at = (_pay.before ->> 'requested_at')::timestamptz,
        updated_at = now()
    where org_id = _s.org_id;
    update public.platform_accounts set suspend_reason = _pay.before ->> 'suspend_reason', updated_at = now()
    where org_id = _s.org_id;
  end if;
  perform private.audit(_s.org_id, 'bo.payment_voided', 'platform_payments', _payment,
    jsonb_build_object('amount_gs', _pay.amount_gs, 'reason', _why, 'restored', _restore, 'to', private.effective_end(_s.org_id)));
  return jsonb_build_object('restored', _restore, 'ends_at', private.effective_end(_s.org_id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Días, plan, suspender y reactivar
-- ---------------------------------------------------------------------------
create function public.bo_adjust_days(_org uuid, _days int, _reason text, _expected_end timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _why text := private.assert_reason(_reason);
  _p record;
begin
  if _days is null then
    raise exception 'Entre 1 y 365 días' using errcode = 'P0001';
  end if;
  if _s.suspended_at is not null and _days < 0 then
    raise exception 'Reactivá el negocio antes de quitarle días' using errcode = 'P0001';
  end if;
  select * into _p from private.next_period(_org, null, 0, _days);
  perform private.apply_period(_org, _s.plan_code, _p.ends_at, _expected_end);
  perform private.audit(_org, 'bo.days_adjusted', 'subscriptions', _org,
    jsonb_build_object('days', _days, 'reason', _why, 'to', _p.ends_at));
  return jsonb_build_object('ends_at', _p.ends_at);
end;
$$;

-- Se mantiene por compatibilidad: ahora suma los días completos.
create or replace function public.bo_extend_trial(_org uuid, _days int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
begin
  if _days is null or _days not between 1 and 60 then
    raise exception 'Entre 1 y 60 días' using errcode = 'P0001';
  end if;
  if _s.plan_code is not null then
    raise exception 'Solo se extiende una prueba (el negocio todavía no pagó)' using errcode = 'P0001';
  end if;
  perform public.bo_adjust_days(_org, _days, 'Extensión de la prueba');
end;
$$;

create function public.bo_change_plan(_org uuid, _plan text, _reason text, _expected_end timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _why text := private.assert_reason(_reason);
  _p record;
begin
  if _s.suspended_at is not null then
    raise exception 'Reactivá el negocio antes de cambiarle el plan' using errcode = 'P0001';
  end if;
  select * into _p from private.next_period(_org, _plan, 0, null);
  perform private.apply_period(_org, _plan, _p.ends_at, _expected_end);
  update public.subscriptions set requested_plan_code = null, requested_at = null
  where org_id = _org and requested_plan_code = _plan;
  perform private.audit(_org, 'bo.plan_changed', 'subscriptions', _org,
    jsonb_build_object('from_plan', _s.plan_code, 'plan', _plan, 'reason', _why, 'to', _p.ends_at));
  return jsonb_build_object('ends_at', _p.ends_at);
end;
$$;

create or replace function public.bo_suspend(_org uuid, _reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _why text := private.assert_reason(_reason);
begin
  if _s.suspended_at is not null then
    raise exception 'Ese negocio ya está suspendido' using errcode = 'P0001';
  end if;
  update public.subscriptions set status = 'canceled', suspended_at = now(), updated_at = now() where org_id = _org;
  insert into public.platform_accounts (org_id, suspend_reason) values (_org, _why)
  on conflict (org_id) do update set suspend_reason = excluded.suspend_reason, updated_at = now();
  perform private.audit(_org, 'bo.suspended', 'subscriptions', _org, jsonb_build_object('reason', _why));
end;
$$;

-- Reactivar devuelve los días que estuvo suspendido.
create function public.bo_reactivate(_org uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _end timestamptz := private.effective_end(_org);
begin
  if _s.suspended_at is null then
    raise exception 'Ese negocio no está suspendido' using errcode = 'P0001';
  end if;
  if _end <= now() or (_end is null and _s.plan_code is null) then
    raise exception 'Ya estaba vencido cuando lo suspendiste: registrá un pago o dale días para reactivarlo' using errcode = 'P0001';
  end if;
  perform private.apply_period(_org, _s.plan_code, _end, null);
  perform private.audit(_org, 'bo.reactivated', 'subscriptions', _org, jsonb_build_object('to', _end));
  return jsonb_build_object('ends_at', _end);
end;
$$;

create function public.bo_dismiss_request(_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
begin
  if _s.requested_plan_code is null then
    return;
  end if;
  update public.subscriptions set requested_plan_code = null, requested_at = null, updated_at = now() where org_id = _org;
  perform private.audit(_org, 'bo.request_dismissed', 'subscriptions', _org, jsonb_build_object('plan', _s.requested_plan_code));
end;
$$;

-- ---------------------------------------------------------------------------
-- Datos, límites y funciones de un cliente
-- ---------------------------------------------------------------------------
-- La dirección (/b/slug) no se edita: está impresa en los carteles QR.
create function public.bo_update_org(_org uuid, _name text, _contact_phone text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _o public.organizations;
  _phone text := nullif(regexp_replace(coalesce(_contact_phone, ''), '[^0-9]', '', 'g'), '');
begin
  perform private.assert_platform_admin();
  select * into _o from public.organizations where id = _org for update;
  if not found then
    raise exception 'Ese negocio no existe' using errcode = 'P0002';
  end if;
  if length(trim(coalesce(_name, ''))) not between 2 and 80 then
    raise exception 'El nombre tiene que tener entre 2 y 80 letras' using errcode = 'P0001';
  end if;
  if _phone is not null and length(_phone) not between 6 and 15 then
    raise exception 'Revisá el celular' using errcode = 'P0001';
  end if;
  -- 0981… → 595981… (formato de WhatsApp)
  if _phone like '09%' then
    _phone := '595' || substr(_phone, 2);
  end if;
  update public.organizations set name = trim(_name), contact_phone = _phone where id = _org;
  perform private.audit(_org, 'bo.org_updated', 'organizations', _org,
    jsonb_build_object('from_name', _o.name, 'name', trim(_name), 'phone_changed', _o.contact_phone is distinct from _phone));
end;
$$;

-- _value null = volver a lo que dice el plan.
create function public.bo_set_limit(_org uuid, _key text, _value int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  _s public.subscriptions := private.lock_subscription(_org);
  _base int;
begin
  if _key not in ('max_branches', 'max_staff') or _key is null then
    raise exception 'Ese límite no existe' using errcode = 'P0001';
  end if;
  select value into _base from public.plan_limits where plan_code = coalesce(_s.plan_code, 'starter') and key = _key;
  if _value is not null and (_base is null or _value <= _base or _value > 200) then
    raise exception 'Tiene que ser más de lo que da el plan (hasta 200)' using errcode = 'P0001';
  end if;
  delete from public.org_limit_overrides where org_id = _org and key = _key;
  if _value is not null then
    insert into public.org_limit_overrides (org_id, key, value) values (_org, _key, _value);
  end if;
  perform private.audit(_org, 'bo.limit_set', 'org_limit_overrides', _org, jsonb_build_object('key', _key, 'value', _value));
end;
$$;

-- Habilitar a mano una función que su plan no trae (o volver a lo que dice el plan).
create function public.bo_set_module(_org uuid, _module text, _enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_subscription(_org);
  if not exists (select 1 from public.plan_modules where module_code = _module) then
    raise exception 'Esa función no existe' using errcode = 'P0001';
  end if;
  if _enabled then
    insert into public.org_modules (org_id, module_code, source, enabled) values (_org, _module, 'manual', true)
    on conflict (org_id, module_code) do update set source = 'manual', enabled = true;
  else
    delete from public.org_modules where org_id = _org and module_code = _module and source = 'manual';
  end if;
  perform private.audit(_org, 'bo.module_set', 'org_modules', _org, jsonb_build_object('module', _module, 'enabled', _enabled));
end;
$$;

-- ---------------------------------------------------------------------------
-- Seguimiento y soporte
-- ---------------------------------------------------------------------------
create function public.bo_set_next_contact(_org uuid, _on date, _note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_subscription(_org);
  insert into public.platform_accounts (org_id, next_contact_on, next_contact_note)
  values (_org, _on, case when _on is not null then nullif(left(trim(_note), 200), '') end)
  on conflict (org_id) do update
    set next_contact_on = excluded.next_contact_on, next_contact_note = excluded.next_contact_note, updated_at = now();
end;
$$;

create function public.bo_add_note(_org uuid, _body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  _id uuid;
begin
  perform private.lock_subscription(_org);
  if length(trim(coalesce(_body, ''))) not between 2 and 1000 then
    raise exception 'Escribí la nota (hasta 1.000 letras)' using errcode = 'P0001';
  end if;
  insert into public.platform_notes (org_id, body) values (_org, trim(_body)) returning id into _id;
  return _id;
end;
$$;

create function public.bo_hide_note(_note uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  update public.platform_notes set hidden_at = now() where id = _note and hidden_at is null;
end;
$$;

-- Devuelve el correo de un miembro para mandarle el enlace de clave nueva, y deja registro.
-- Por membresía (no por correo): no sirve para escribirle a cualquiera.
create function public.bo_request_recovery(_membership uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  _org uuid;
  _email text;
begin
  perform private.assert_platform_admin();
  select m.org_id, u.email into _org, _email
  from public.memberships m join auth.users u on u.id = m.user_id where m.id = _membership;
  if not found then
    raise exception 'Ese usuario no existe' using errcode = 'P0002';
  end if;
  perform private.audit(_org, 'bo.recovery_requested', 'memberships', _membership);
  return _email;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ficha: cuánto usa el sistema, sin su facturación ni datos de sus clientes.
-- ---------------------------------------------------------------------------
create function public.bo_org_detail(_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return (
    select jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'contact_phone', o.contact_phone, 'created_at', o.created_at,
      'phase', public.subscription_phase(o.id), 'plan_code', s.plan_code, 'ends_at', private.effective_end(o.id),
      'suspended_at', s.suspended_at, 'suspend_reason', a.suspend_reason,
      'requested_plan_code', s.requested_plan_code, 'requested_at', s.requested_at,
      'next_contact_on', a.next_contact_on, 'next_contact_note', a.next_contact_note,
      'usage', jsonb_build_object(
        'visits_30d', (select count(*) from public.visits v where v.org_id = o.id and v.created_at > now() - interval '30 days'),
        'sales_30d', (select count(*) from public.sales x where x.org_id = o.id and x.status = 'completed' and x.created_at > now() - interval '30 days'),
        'last_activity_at', greatest((select max(created_at) from public.visits v where v.org_id = o.id),
                                     (select max(created_at) from public.sales x where x.org_id = o.id))),
      'limits', (select jsonb_agg(jsonb_build_object('key', k.key, 'used', k.used, 'value', public.org_limit(o.id, k.key),
          'plan_value', (select value from public.plan_limits l where l.key = k.key and l.plan_code = coalesce(s.plan_code, 'starter')),
          'override', (select value from public.org_limit_overrides ov where ov.org_id = o.id and ov.key = k.key)))
        from (values ('max_branches', (select count(*) from public.branches b where b.org_id = o.id and b.active)),
                     ('max_staff', (select count(*) from public.staff st where st.org_id = o.id and st.active))) as k (key, used)),
      'modules', (select jsonb_agg(jsonb_build_object('code', m.module_code,
          'in_plan', exists (select 1 from public.plan_modules pm where pm.module_code = m.module_code and pm.plan_code = coalesce(s.plan_code, 'pro')),
          'manual', exists (select 1 from public.org_modules om where om.org_id = o.id and om.module_code = m.module_code and om.source = 'manual' and om.enabled)
        ) order by m.module_code)
        from (select distinct module_code from public.plan_modules) m),
      'branches', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'active', b.active,
          'qr', b.qr_checkin_enabled, 'staff', (select count(*) from public.staff st where st.branch_id = b.id and st.active))
          order by b.created_at), '[]'::jsonb) from public.branches b where b.org_id = o.id),
      'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'role', m.role, 'email', u.email,
          'name', u.raw_user_meta_data ->> 'full_name', 'last_sign_in_at', u.last_sign_in_at)
          order by array_position(array['owner', 'manager', 'reception', 'barber']::public.member_role[], m.role), u.email), '[]'::jsonb)
        from public.memberships m join auth.users u on u.id = m.user_id where m.org_id = o.id),
      'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'paid_at', p.paid_at, 'plan_code', p.plan_code,
          'months', p.months, 'amount_gs', p.amount_gs, 'method', p.method, 'reference', p.reference, 'note', p.note,
          'period_start', p.period_start, 'period_end', p.period_end, 'voided_at', p.voided_at, 'void_reason', p.void_reason,
          'restores', private.payment_is_last_change(p.id)) order by p.paid_at desc, p.period_end desc), '[]'::jsonb)
        from public.platform_payments p where p.org_id = o.id),
      'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'created_at', n.created_at,
          'by', private.user_name(n.created_by)) order by n.created_at desc), '[]'::jsonb)
        from public.platform_notes n where n.org_id = o.id and n.hidden_at is null),
      'history', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'action', h.action, 'diff', h.diff,
          'created_at', h.created_at, 'by', private.user_name(h.actor_id)) order by h.id desc), '[]'::jsonb)
        from (select * from public.audit_log l where l.org_id = o.id
              and (l.action like 'bo.%' or l.action in ('organization.created', 'plan.requested'))
              order by l.id desc limit 50) h)
    )
    from public.organizations o
    join public.subscriptions s on s.org_id = o.id
    left join public.platform_accounts a on a.org_id = o.id
    where o.id = _org
  );
end;
$$;

-- Lista y métricas: sin pagos anulados; con suspensión y próximo contacto.
create or replace function public.bo_list_orgs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'name', o.name, 'slug', o.slug, 'created_at', o.created_at, 'contact_phone', o.contact_phone,
      'status', public.subscription_status(o.id), 'phase', public.subscription_phase(o.id),
      'ends_at', private.effective_end(o.id), 'suspended_at', s.suspended_at,
      'next_contact_on', a.next_contact_on, 'next_contact_note', a.next_contact_note, 'plan_code', s.plan_code,
      'requested_plan_code', s.requested_plan_code, 'requested_at', s.requested_at,
      'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end,
      'branches', (select count(*) from public.branches b where b.org_id = o.id and b.active),
      'staff', (select count(*) from public.staff st where st.org_id = o.id and st.active),
      'max_branches', public.org_limit(o.id, 'max_branches'),
      'max_staff', public.org_limit(o.id, 'max_staff'),
      'owner_email', (select u.email from public.memberships m join auth.users u on u.id = m.user_id
                      where m.org_id = o.id and m.role = 'owner' order by m.created_at limit 1),
      'owner_name', (select u.raw_user_meta_data ->> 'full_name' from public.memberships m join auth.users u on u.id = m.user_id
                     where m.org_id = o.id and m.role = 'owner' order by m.created_at limit 1),
      'sales_30d', (select count(*) from public.sales x where x.org_id = o.id and x.status = 'completed'
                    and x.created_at > now() - interval '30 days'),
      'last_payment', (select jsonb_build_object('paid_at', p.paid_at, 'amount_gs', p.amount_gs, 'plan_code', p.plan_code, 'months', p.months)
                       from public.platform_payments p where p.org_id = o.id and p.voided_at is null order by p.paid_at desc limit 1),
      'paid_total_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments p where p.org_id = o.id and p.voided_at is null)
    ) order by s.requested_at desc nulls last, public.subscription_ends_at(o.id) nulls last)
    from public.organizations o join public.subscriptions s on s.org_id = o.id
    left join public.platform_accounts a on a.org_id = o.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.bo_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_platform_admin();
  return jsonb_build_object(
    'mrr_gs', (select coalesce(sum(p.price_gs), 0) from public.subscriptions s join public.plans p on p.code = s.plan_code
               where public.subscription_phase(s.org_id) = 'active'),
    'collected_month_gs', (select coalesce(sum(amount_gs), 0) from public.platform_payments
                           where voided_at is null and paid_at >= date_trunc('month', now() at time zone 'America/Asuncion') at time zone 'America/Asuncion'),
    'trials', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'trial'),
    'active', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'active'),
    'grace', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'grace'),
    'read_only', (select count(*) from public.subscriptions s where public.subscription_phase(s.org_id) = 'read_only'),
    'ending_7d', (select count(*) from public.subscriptions s
                  where public.subscription_phase(s.org_id) in ('trial', 'active')
                    and public.subscription_ends_at(s.org_id) < now() + interval '7 days')
  );
end;
$$;

drop function public.bo_list_payments(uuid); -- la ficha ya trae los pagos

-- ---------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'bo_preview_period(uuid, text, int, int)',
    'bo_register_payment(uuid, text, int, bigint, public.platform_payment_method, text, text, timestamptz)',
    'bo_void_payment(uuid, text, boolean)', 'bo_adjust_days(uuid, int, text, timestamptz)',
    'bo_change_plan(uuid, text, text, timestamptz)', 'bo_reactivate(uuid)', 'bo_dismiss_request(uuid)',
    'bo_update_org(uuid, text, text)', 'bo_set_limit(uuid, text, int)', 'bo_set_module(uuid, text, boolean)',
    'bo_set_next_contact(uuid, date, text)', 'bo_add_note(uuid, text)', 'bo_hide_note(uuid)',
    'bo_request_recovery(uuid)', 'bo_org_detail(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array[
    'limit_with_plan(uuid, text, text)', 'effective_end(uuid)', 'next_period(uuid, text, int, int)',
    'apply_period(uuid, text, timestamptz, timestamptz)', 'assert_reason(text)', 'lock_subscription(uuid)',
    'payment_is_last_change(uuid)'
  ] loop
    execute format('revoke all on function private.%s from public, anon, authenticated', f);
  end loop;
end $$;
