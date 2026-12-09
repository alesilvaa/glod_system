-- Historial de stock: movimientos con lo que quedó después, quién lo hizo y permisos.
begin;
select plan(8);

select tests.create_user('sth-owner@test.local') as owner \gset
select tests.create_user('sth-reception@test.local') as reception \gset
select tests.create_user('sth-otro@test.local') as otro \gset
select tests.create_org('sth-negocio', :'owner', 'active', 'pro') as org \gset
update public.subscriptions set current_period_end = now() + interval '20 days' where org_id = :'org';
select tests.branch_of(:'org') as branch \gset
select tests.add_member(:'org', :'reception', 'reception');
insert into public.products (org_id, name, price_gs) values (:'org', 'Pomada', 45000) returning id as pomada \gset

select tests.authenticate_as(:'owner');
select is(public.list_stock_movements(:'branch', :'pomada'), '[]'::jsonb, 'Sin movimientos: lista vacía');
select public.adjust_stock(:'branch', :'pomada', 'purchase', 10, 'Proveedor X');
select public.adjust_stock(:'branch', :'pomada', 'adjust', 7);
select public.open_cash(:'branch', 0);
select public.complete_sale(:'branch', gen_random_uuid(), jsonb_build_array(jsonb_build_object('type', 'product', 'id', :'pomada', 'qty', 2)),
  '[{"method":"cash","amount":90000}]'::jsonb);
select public.list_stock_movements(:'branch', :'pomada') as h \gset
select is(jsonb_array_length(:'h'::jsonb), 3, 'Tres movimientos: ingreso, corrección y venta');
select results_eq(
  format($$ select (e ->> 'reason'), (e ->> 'qty_delta')::int, (e ->> 'qty_after')::int from jsonb_array_elements(%L::jsonb) e $$, :'h'),
  $$ values ('sale', -2, 5), ('adjust', -3, 7), ('purchase', 10, 10) $$,
  'Del más nuevo al más viejo, con lo que quedó después de cada uno');
select is(:'h'::jsonb -> 2 ->> 'note', 'Proveedor X', 'Guarda la nota');
select is(:'h'::jsonb -> 2 ->> 'by', 'sth-owner', 'Y quién lo hizo');

select tests.authenticate_as(:'reception');
select throws_ok(format($$ select public.list_stock_movements(%L, %L) $$, :'branch', :'pomada'), '42501', null, 'El cajero no ve el historial de stock');
select tests.authenticate_as(:'otro');
select throws_ok(format($$ select public.list_stock_movements(%L, %L) $$, :'branch', :'pomada'), '42501', null, 'Otro negocio tampoco');
select tests.as_anon();
select throws_ok(format($$ select public.list_stock_movements(%L, %L) $$, :'branch', :'pomada'), '42501', null, 'Ni sin sesión');

select * from finish();
rollback;
