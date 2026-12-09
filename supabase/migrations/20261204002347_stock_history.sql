-- Historial de stock de un producto en una sucursal: qué pasó, cuánto quedó después y quién lo hizo.
-- Dueño y encargado (los que manejan el catálogo). Definer por el nombre de quien lo hizo.
create function public.list_stock_movements(_branch uuid, _product uuid, _limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  _org uuid;
  _current int;
begin
  select org_id into _org from public.branches where id = _branch;
  if _org is null or not public.can_access_branch(_branch)
     or not public.has_role(_org, array['owner', 'manager']::public.member_role[]) then
    raise exception 'No tenés permiso para ver el stock' using errcode = '42501';
  end if;
  select coalesce((select qty from public.stock_levels where branch_id = _branch and product_id = _product), 0) into _current;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id, 'created_at', m.created_at, 'qty_delta', m.qty_delta, 'reason', m.reason, 'note', m.note,
      'by', private.user_name(m.created_by),
      -- Lo que quedó justo después: el stock de hoy menos lo que se movió después.
      'qty_after', _current - m.later,
      'ticket_no', (select v.ticket_no from public.sales s join public.visits v on v.id = s.visit_id where s.id = m.ref_id)
    ) order by m.created_at desc, m.id desc)
    from (
      select x.*, coalesce(sum(x.qty_delta) over (order by x.created_at desc, x.id desc
                                                  rows between unbounded preceding and 1 preceding), 0) as later
      from public.stock_movements x
      where x.branch_id = _branch and x.product_id = _product and x.org_id = _org
      order by x.created_at desc, x.id desc
      limit least(greatest(coalesce(_limit, 50), 1), 200)
    ) m
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.list_stock_movements(uuid, uuid, int) from public, anon;
grant execute on function public.list_stock_movements(uuid, uuid, int) to authenticated;
