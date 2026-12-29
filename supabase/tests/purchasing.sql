-- Only on an empty local PostgreSQL fixture with stub auth.users and storage tables.
begin;
insert into auth.users values('00000000-0000-4000-8000-000000000001');
insert into public.profiles(id,role,active,display_name)
values('00000000-0000-4000-8000-000000000001','owner',true,'Test');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  d uuid:=gen_random_uuid();
  c uuid:=gen_random_uuid();
  photo uuid:=gen_random_uuid();
  manual uuid;
  product uuid;
  supplier uuid;
  carrier uuid;
  bill uuid;
  line uuid;
  debt uuid;
  args jsonb;
begin
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    select 'aparts-products',auth.uid()::text||'/'||i::text,auth.uid()::text,'{"size":150,"mimetype":"image/jpeg"}'
    from unnest(array[c,photo]) i;
  product:=(public.create_cloud_product(c,d,now(),'Fan','counted',0,1,null)->>'id')::uuid;
  manual:=(public.create_cloud_product(photo,d,now(),'Filter','manual',null,null,'Low')->>'id')::uuid;
  supplier:=public.post_cloud_purchase(gen_random_uuid(),d,'supplier','{"name":"Parts","phone":"1234567890","location":"Kochi"}');
  carrier:=public.post_cloud_purchase(gen_random_uuid(),d,'carrier','{"name":"Bus","phone":"1234567890","location":"Kochi"}');
  args:=jsonb_build_object('supplier',supplier,'ref','AB-01','date',current_date,'freight',1001,'payee',carrier,
    'lines',jsonb_build_array(jsonb_build_object('product',product,'qty',10,'cost',6500),
    jsonb_build_object('product',manual,'qty',1,'cost',6500)));
  c:=gen_random_uuid();
  bill:=public.post_cloud_purchase(c,d,'bill',args);
  if bill<>public.post_cloud_purchase(c,d,'bill',args) or
    (select sum(freight_share) from public.purchase_lines)<>1001 or
    (select sum(delta) from public.ledger where account_id=supplier)<>71500 or
    (select sum(delta) from public.ledger where account_id=carrier)<>1001 or
    (select qty from public.inventory where product_id=product)<>0 then raise exception 'bad bill';end if;
  begin
    perform public.post_cloud_purchase(gen_random_uuid(),d,'bill',args);
    raise exception 'duplicate accepted';
  exception when unique_violation then null;end;
  select id into strict line from public.purchase_lines where product_id=product;
  c:=gen_random_uuid();
  args:=jsonb_build_object('line',line,'qty',6,'received',0,'version',1);
  perform public.post_cloud_purchase(c,d,'receive',args);
  perform public.post_cloud_purchase(c,d,'receive',args);
  if not exists(select from public.inventory where product_id=product and qty=6)
    or not exists(select from public.purchases where status='partial')
    or not exists(select from public.costs where product_id=product and avg_unit=6591) then raise exception 'partial receipt';end if;
  begin
    perform public.post_cloud_purchase(gen_random_uuid(),d,'receive',args);
    raise exception 'stale receipt accepted';
  exception when sqlstate 'PT409' then null;end;
  begin
    perform public.post_cloud_purchase(gen_random_uuid(),d,'receive',args||'{"received":6,"version":2}');
    raise exception 'excess receipt accepted';
  exception when check_violation then null;end;
  perform public.post_cloud_purchase(gen_random_uuid(),d,'receive',args||'{"received":6,"version":2,"qty":4}');
  select id into strict line from public.purchase_lines where product_id=manual;
  perform public.post_cloud_purchase(gen_random_uuid(),d,'receive',
    jsonb_build_object('line',line,'qty',1,'received',0,'version',1,'level','High'));
  if not exists(select from public.inventory where product_id=manual and qty is null and level='High')
    or not exists(select from public.purchases where status='received') then raise exception 'manual receipt';end if;
  select id into strict debt from public.ledger where account_id=carrier;
  args:=jsonb_build_object('debt',debt,'method','upi','amount',501,'balance',1001);
  perform public.post_cloud_purchase(gen_random_uuid(),d,'pay',args);
  begin
    perform public.post_cloud_purchase(gen_random_uuid(),d,'pay',args);
    raise exception 'stale balance accepted';
  exception when sqlstate 'PT409' then null;end;
  args:=args||'{"balance":500}';
  begin
    perform public.post_cloud_purchase(gen_random_uuid(),d,'pay',args);
    raise exception 'overpayment accepted';
  exception when invalid_parameter_value then null;end;
  perform public.post_cloud_purchase(gen_random_uuid(),d,'pay',args||'{"amount":500}');
  if (select sum(delta) from public.ledger where account_id=carrier)<>0 then raise exception 'carrier due';end if;
  bill:=public.post_cloud_purchase(gen_random_uuid(),d,'bill',jsonb_build_object('supplier',supplier,'ref','B','date',current_date,
    'freight',100,'lines',jsonb_build_array(jsonb_build_object('product',product,'qty',10,'cost',7000))));
  select id into strict line from public.purchase_lines where purchase_id=bill;
  perform public.post_cloud_purchase(gen_random_uuid(),d,'receive',jsonb_build_object('line',line,'qty',10,'received',0,'version',3));
  if not exists(select from public.costs where product_id=product and avg_unit=6800.5)
    or (select sum(delta) from public.ledger where account_id=supplier)<>141600 then raise exception 'average or supplier freight';end if;
end $$;
do $$
declare today date:=(now() at time zone 'Asia/Kolkata')::date;
  report jsonb:=public.cloud_report(today-1,today);
begin
  if report#>>'{purchases,goods}'<>'141500' or report#>>'{purchases,freight}'<>'1101'
    or report#>>'{purchases,received}'<>'21' or report#>>'{payments,carrier}'<>'1001'
    or report#>>'{payments,supplier}'<>'0' or report#>>'{balances,supplier}'<>'141600'
    or report#>>'{balances,carrier}'<>'0' then raise exception 'purchase report %',report; end if;
end $$;
set constraints all immediate;
reset role;
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$ begin
  if exists(select from public.purchases) or exists(select from public.ledger) or exists(select from public.purchase_lines)
    or exists(select from public.accounts) or exists(select from public.costs) then raise exception 'staff access';end if;
  perform public.post_cloud_purchase(gen_random_uuid(),gen_random_uuid(),'bill','{}');
  raise exception 'staff posted bill';
exception when insufficient_privilege then null;end $$;
rollback;
