-- Indicadores del menú: cuántos esperan, cuántos falta cobrar y si la caja está abierta.
-- security invoker: cada número respeta la RLS de quien pregunta (la caja solo la ve quien maneja plata).
create function public.get_nav_counts(_branch uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'waiting', (select count(*) from public.visits
                where branch_id = _branch and service_date = public.branch_service_date(_branch) and status = 'waiting'),
    'to_charge', (select count(*) from public.visits
                  where branch_id = _branch and service_date = public.branch_service_date(_branch) and status = 'pending_payment'),
    'cash_open', exists (select 1 from public.cash_sessions where branch_id = _branch and status = 'open'));
$$;
revoke all on function public.get_nav_counts(uuid) from public, anon;
grant execute on function public.get_nav_counts(uuid) to authenticated;
