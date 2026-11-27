-- Prueba mínima: pgTAP disponible. Los tests de RLS por tabla llegan con cada migración.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
select ok(true, 'pgTAP funciona');
select * from finish();
rollback;
