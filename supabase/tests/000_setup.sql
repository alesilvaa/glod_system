-- Helpers de test (schema `tests`). Este archivo corre primero y NO hace rollback,
-- así los demás archivos pueden usarlos. Solo existe en la base local de tests.
create extension if not exists pgtap with schema extensions;
create schema if not exists tests;

create or replace function tests.create_user(_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare _id uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', _id, 'authenticated', 'authenticated', _email, '', now(), now());
  return _id;
end;
$$;

-- Crea un negocio completo como superusuario (sin pasar por RLS).
create or replace function tests.create_org(
  _slug text, _owner uuid,
  _status public.subscription_status default 'trialing', _plan text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare _org uuid;
begin
  insert into public.organizations (name, slug) values (initcap(replace(_slug, '-', ' ')), _slug) returning id into _org;
  insert into public.subscriptions (org_id, plan_code, status, trial_ends_at)
  values (_org, _plan, _status, case when _status = 'trialing' then now() + interval '10 days' end);
  insert into public.org_settings (org_id) values (_org);
  insert into public.memberships (org_id, user_id, role) values (_org, _owner, 'owner');
  insert into public.branches (org_id, name) values (_org, 'Casa Central');
  return _org;
end;
$$;

create or replace function tests.add_member(_org uuid, _user uuid, _role public.member_role, _branches uuid[] default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.memberships (org_id, user_id, role, branch_ids) values (_org, _user, _role, _branches);
$$;

create or replace function tests.branch_of(_org uuid) returns uuid
language sql security definer set search_path = '' as $$
  select id from public.branches where org_id = _org order by created_at limit 1;
$$;

-- Actuar como un usuario autenticado (RLS aplica) o como anónimo.
create or replace function tests.authenticate_as(_user uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

create or replace function tests.as_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end;
$$;

create or replace function tests.as_superuser() returns void
language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

grant usage on schema tests to anon, authenticated, service_role;
grant execute on all functions in schema tests to anon, authenticated, service_role;

begin;
select plan(1);
select ok(true, 'pgTAP y helpers de test listos');
select * from finish();
rollback;
