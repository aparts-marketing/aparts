-- Only on an empty local PostgreSQL fixture with stub auth.users and storage tables.
begin;
insert into auth.users values('00000000-0000-4000-8000-000000000001');
insert into public.profiles(id,role,active,display_name)
values('00000000-0000-4000-8000-000000000001','owner',true,'Test');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare d uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); photo uuid:=gen_random_uuid();
  prod uuid; bill uuid; args jsonb; line uuid; ret uuid; revised uuid;
begin
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    values('aparts-products',auth.uid()::text||'/'||photo::text,auth.uid()::text,'{"size":150,"mimetype":"image/jpeg"}');
  prod:=(public.create_cloud_product(photo,d,now(),'Fan','counted',10,1,null)->>'id')::uuid;
  reset role;
  insert into public.costs(product_id,avg_unit,quality) values(prod,10000,'known');
  set local role authenticated;
  args:=jsonb_build_object('channel','retail','method','upi','discount',3000,'paid',10000,'net',18000,
    'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',2,'rate',12000,'discount',3000)));
  begin
    perform public.post_cloud_sale(c,d,'sale',args);
    raise exception 'anonymous credit accepted';
  exception when invalid_parameter_value then null;end;
  args:=args||'{"name":"Shop","phone":"9876543210","location":"Kochi","channel":"wholesale"}';
  begin
    perform public.post_cloud_sale(c,d,'sale',args);
    raise exception 'below cost accepted';
  exception when sqlstate 'PT409' then null;end;
  args:=args||'{"acceptCost":true}';
  bill:=public.post_cloud_sale(c,d,'sale',args);
  if bill<>public.post_cloud_sale(c,d,'sale',args) or not exists(select from public.inventory where product_id=prod and qty=8)
    or not exists(select from public.sale_lines where warning_accepted and net=18000)
    or (select sum(delta) from public.ledger)<>8000 then raise exception 'bad sale'; end if;
  select id into strict line from public.sale_lines where sale_id=bill;
  args:=jsonb_build_object('sale',bill,'line',line,'qty',1,'balance',8000,'returned',0,'condition','damaged','reason','Fault','method','cash');
  c:=gen_random_uuid();
  ret:=public.post_cloud_sale(c,d,'return',args);
  if ret<>public.post_cloud_sale(c,d,'return',args) or (select sum(delta) from public.ledger)<>0
    or not exists(select from public.payments where return_id=ret and amount=1000)
    or not exists(select from public.damage_cases where qty=1) or (select qty from public.inventory)<>8 then raise exception 'bad refund';end if;
  begin
    perform public.post_cloud_sale(gen_random_uuid(),d,'return',args);
    raise exception 'stale return';
  exception when sqlstate 'PT409' then null;end;
  args:=args||jsonb_build_object('returned',1,'balance',0,'condition','good','replacement',prod,'rate',11000);
  ret:=public.post_cloud_sale(gen_random_uuid(),d,'return',args);
  if not exists(select from public.returns r join public.payments p on p.sale_id=r.replacement_id where r.id=ret and p.amount=2000)
    or (select qty from public.inventory)<>8 then raise exception 'bad exchange';end if;
  begin
    perform public.post_cloud_sale(gen_random_uuid(),d,'cancel',args);
    raise exception 'cancel after return';
  exception when sqlstate 'PT409' then null;end;
  args:=jsonb_build_object('channel','retail','method','cash','discount',0,'paid',10000,'net',10000,'round',true,
    'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',1,'rate',10025,'discount',0)));
  bill:=public.post_cloud_sale(gen_random_uuid(),d,'sale',args);
  args:=args||jsonb_build_object('sale',bill,'reason','Correct');
  revised:=public.post_cloud_sale(gen_random_uuid(),d,'revise',args);
  if (select qty from public.inventory)<>7 or not exists(select from public.sales where id=revised and revises_id=bill and rounding=-25)
    then raise exception 'bad correction';end if;
  perform public.post_cloud_sale(gen_random_uuid(),d,'cancel',jsonb_build_object('sale',revised,'reason','Cancelled'));
  if (select qty from public.inventory)<>8 then raise exception 'bad reversal';end if;
  perform public.post_cloud_sale(gen_random_uuid(),d,'manual',jsonb_build_object('product',prod,'qty',1,'condition','good','amount',100,
    'method','cash','reason','Missing receipt'));
  if (select qty from public.inventory)<>9 then raise exception 'bad manual return';end if;
  args:=jsonb_build_object('channel','retail','method','cash','discount',0,'paid',100000,'net',100000,
    'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',10,'rate',10000,'discount',0)));
  begin
    perform public.post_cloud_sale(gen_random_uuid(),d,'sale',args);
    raise exception 'negative stock not confirmed';
  exception when sqlstate 'PT409' then null;end;
  c:=gen_random_uuid();
  bill:=public.post_cloud_sale(c,d,'sale',args||'{"acceptNegative":true}');
  if (select qty from public.inventory)<>-1 or exists(select from public.sale_lines where sale_id=bill and warning_accepted)
    then raise exception 'negative stock or false cost warning';end if;
  begin
    perform public.post_cloud_sale(c,d,'sale',args);
    raise exception 'changed command accepted';
  exception when invalid_parameter_value then null;end;
end $$;
set constraints all immediate;
reset role;
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$ begin
  if exists(select from public.sales) or exists(select from public.sale_lines) then raise exception 'staff read sale';end if;
  perform public.post_cloud_sale(gen_random_uuid(),gen_random_uuid(),'sale','{}');
  raise exception 'staff posted sale';
exception when insufficient_privilege then null;end $$;
rollback;
