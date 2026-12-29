-- Only on an empty local PostgreSQL fixture with stub auth.users and storage tables.
begin;
insert into auth.users values('00000000-0000-4000-8000-000000000001');
insert into public.profiles(id,role,active,display_name)
values('00000000-0000-4000-8000-000000000001','owner',true,'Test');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare d uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); photo uuid:=gen_random_uuid();
  prod uuid; bill uuid; args jsonb; line uuid; customer uuid; first_id uuid; second_id uuid; opening uuid; info jsonb;
begin
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    values('aparts-products',auth.uid()::text||'/'||photo::text,auth.uid()::text,'{"size":150,"mimetype":"image/jpeg"}');
  prod:=(public.create_cloud_product(photo,d,now(),'Fan','counted',10,1,null)->>'id')::uuid;
  customer:=public.post_cloud_customer(c,d,'create','{"name":"Shop","phone":"9876543210","location":"Kochi"}');
  if customer<>public.post_cloud_customer(c,d,'create','{"name":"Shop","phone":"9876543210","location":"Kochi"}')
    then raise exception 'duplicate customer';end if;
  args:=jsonb_build_object('account',customer,'version',1,'amount',50000,'date',current_date-2);
  perform public.post_cloud_customer(gen_random_uuid(),d,'opening',args);
  begin
    perform public.post_cloud_customer(gen_random_uuid(),d,'opening',args||'{"version":2}');
    raise exception 'duplicate opening';
  exception when unique_violation then null;end;
  perform public.post_cloud_customer(gen_random_uuid(),d,'history',args||'{"version":2,"ref":"old"}');
  select id into strict opening from public.ledger where account_id=customer;
  args:=jsonb_build_object('channel','retail','method','cash','discount',0,'paid',10000,'net',110000,'customer',customer,
    'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',1,'rate',110000,'discount',0)));
  bill:=public.post_cloud_sale(gen_random_uuid(),d,'sale',args);
  select id into strict first_id from public.ledger where source_ref=bill::text;
  perform public.post_cloud_sale(gen_random_uuid(),d,'sale',args||jsonb_build_object('net',210000,
    'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',1,'rate',210000,'discount',0))));
  select id into strict second_id from public.ledger where delta=200000;
  -- Simulate separate posting times inside this single rollback transaction.
  reset role;
  update public.ledger set created_at=now()-interval '1 minute' where id=first_id;
  set local role authenticated;
  info:=public.cloud_customer_book(customer);
  if jsonb_array_length(info->'history')<>1 or info#>>'{entries,2,running}'<>'350000'
    or public.cloud_customer_book()#>>'{0,balance}'<>'350000' then raise exception 'opening or POS counted twice';end if;
  c:=gen_random_uuid();
  args:=jsonb_build_object('account',customer,'version',3,'balance',350000,'amount',120000,'method','upi','upi_ref','UTR01','splits',
    jsonb_build_array(jsonb_build_object('id',opening,'amount',50000),jsonb_build_object('id',first_id,'amount',70000)));
  begin
    perform public.post_cloud_customer(gen_random_uuid(),d,'collect',args||'{"splits":[]}');
    raise exception 'wrong allocation accepted';
  exception when sqlstate 'PT409' then null;end;
  perform public.post_cloud_customer(c,d,'collect',args);
  perform public.post_cloud_customer(c,d,'collect',args);
  if jsonb_array_length(public.cloud_customer_book(null,0,true))<>1 or
     public.cloud_customer_book()#>>'{0,balance}'<>'230000' or
     not exists(select from public.allocations where debt_id=first_id and amount=70000) or
     exists(select from public.allocations where debt_id=second_id)
    then raise exception 'bad oldest-first allocation';end if;
  begin
    perform public.post_cloud_customer(gen_random_uuid(),d,'collect',args);
    raise exception 'stale command accepted';
  exception when sqlstate 'PT409' then null;end;
  args:=args||jsonb_build_object('version',4,'balance',230000,'target',second_id,'amount',200000,
    'splits',jsonb_build_array(jsonb_build_object('id',second_id,'amount',200000)));
  begin
    perform public.post_cloud_customer(gen_random_uuid(),d,'collect',args||'{"amount":200001,"upi_ref":"UTR03"}');
    raise exception 'excess targeted payment';
  exception when invalid_parameter_value then null;end;
  begin
    perform public.post_cloud_customer(gen_random_uuid(),d,'collect',args);
    raise exception 'duplicate UPI reference accepted';
  exception when unique_violation then null;end;
  perform public.post_cloud_customer(gen_random_uuid(),d,'archive',args);
  perform public.post_cloud_customer(gen_random_uuid(),d,'collect',args||'{"version":5,"upi_ref":"UTR02"}');
  if public.cloud_customer_book()#>>'{0,balance}'<>'30000' then raise exception 'bad targeted allocation';end if;
  begin
    perform public.post_cloud_sale(gen_random_uuid(),d,'cancel',jsonb_build_object('sale',bill,'reason','Wrong'));
    raise exception 'correction after payment';
  exception when sqlstate 'PT409' then null;end;
  if public.cloud_customer_book(customer)->>'archived'<>'true' then raise exception 'collection restored contact';end if;
  select id into strict line from public.sale_lines where sale_id=bill;
  perform public.post_cloud_sale(gen_random_uuid(),d,'return',jsonb_build_object('sale',bill,'line',line,'qty',1,
    'balance',30000,'returned',0,'condition','good','reason','Wrong','method','cash'));
  if public.cloud_customer_book()#>>'{0,balance}'<>'0' or not exists(select from public.payments where direction='out' and amount=80000)
    then raise exception 'bad post-collection return';end if;
  perform public.post_cloud_customer(gen_random_uuid(),d,'restore',args||'{"version":6}');
  perform public.post_cloud_customer(gen_random_uuid(),d,'edit',args||'{"version":7,"name":"Updated","location":"Kochi","phone":"9876543210"}');
  if public.cloud_customer_book(customer)->>'name'<>'Updated' then raise exception 'edit failed';end if;
end $$;
do $$
declare today date:=(now() at time zone 'Asia/Kolkata')::date;
  report jsonb:=public.cloud_report(today-1,today);
begin
  if report#>>'{sales,net}'<>'210000' or report#>>'{payments,collections}'<>'320000'
    or report#>>'{payments,checkout}'<>'20000' or report#>>'{payments,refunds}'<>'80000'
    or report#>>'{balances,customer}'<>'0' or report#>>'{payments,cash}'<>'-60000'
    or report#>>'{payments,upi}'<>'320000' then raise exception 'receipt report %',report; end if;
  if jsonb_array_length(public.cloud_events(today,today,false,'customer'))<>2
    or public.cloud_events(today,today,true)::text like '%9876543210%' then raise exception 'activity disclosure or receipt count'; end if;
end $$;
set constraints all immediate;
reset role;
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$ begin
  begin
    perform public.cloud_customer_book();
    raise exception 'staff read customers';
  exception when insufficient_privilege then null;end;
  perform public.post_cloud_customer(gen_random_uuid(),gen_random_uuid(),'collect','{}');
  raise exception 'staff payment';
exception when insufficient_privilege then null;end $$;
rollback;
