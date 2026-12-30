-- Only on an empty local PostgreSQL fixture with stub auth.users and storage tables.
begin;
insert into auth.users values('00000000-0000-4000-8000-000000000001');
insert into public.profiles(id,role,active,display_name)
values('00000000-0000-4000-8000-000000000001','owner',true,'Test');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  device uuid:=gen_random_uuid();
  op uuid:=gen_random_uuid();
  second_op uuid:=gen_random_uuid();
  third_op uuid:=gen_random_uuid();
  saved jsonb;
begin
  begin
    perform public.create_cloud_product(op,device,now(),'Fan','counted',3,1,null);
    raise exception 'missing photo accepted';
  exception when check_violation then null; end;
  insert into storage.objects(bucket_id,name,owner_id,metadata)
  select 'aparts-products',auth.uid()::text||'/'||i::text,auth.uid()::text,'{"size":150,"mimetype":"image/jpeg"}'
    from unnest(array[op,second_op,third_op]) i;
  saved:=public.create_cloud_product(op,device,now(),'Fan','counted',3,1,null);
  if saved<>public.create_cloud_product(op,device,now(),'Fan','counted',3,1,null)
     or (select count(*) from public.movements)<>1 then raise exception 'bad replay'; end if;
  begin
    perform public.create_cloud_product(op,device,now(),'Fan','counted',4,1,null);
    raise exception 'changed replay';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.create_cloud_product(second_op,device,now(),' FAN ','counted',2,null,null);
    raise exception 'duplicate';
  exception when unique_violation then null; end;
  perform public.create_cloud_product(second_op,device,now(),'Motor','counted',null,null,null);
  perform public.create_cloud_product(third_op,device,now(),'Filter','manual',null,null,'Low');
  if (select count(*) from public.movements)<>2 or (select count(*) from public.commands)<>3
    or (select count(*) from public.audit_log)<>3 or (select count(*) from storage.objects)<>3
    then raise exception 'incorrect totals'; end if;
end $$;
do $$
declare
  prod uuid:=(select id from public.products where name='Motor');
  op uuid:=gen_random_uuid();
  device uuid:=gen_random_uuid();
  args jsonb:='{"qty":5,"threshold":2,"reason":"First count"}';
begin
  perform public.change_cloud_product(op,device,now(),prod,1,1,'stock',args);
  perform public.change_cloud_product(op,device,now(),prod,1,1,'stock',args);
  if (select count(*) from public.movements where product_id=prod)<>1
    or (select qty from public.inventory where product_id=prod)<>5 then raise exception 'bad count'; end if;
  begin
    perform public.change_cloud_product(gen_random_uuid(),device,now(),prod,1,1,'stock',args);
    raise exception 'stale count accepted';
  exception when sqlstate 'PT409' then null; end;
  perform public.change_cloud_product(gen_random_uuid(),device,now(),prod,1,2,'edit',
    '{"name":"Motor 2","retail":12345,"wholesale":0,"category":null,"newCategory":"Fans"}');
  if (select count(*) from public.price_history where product_id=prod)<>2
    or not exists(select from public.products p join public.categories c on c.id=p.category_id
      where p.id=prod and c.name='Fans' and p.retail=12345 and p.wholesale=0) then raise exception 'bad edit'; end if;
  perform public.change_cloud_product(gen_random_uuid(),device,now(),prod,2,2,'archive','{}');
  if not (select archived from public.products where id=prod) then raise exception 'archive failed'; end if;
  perform public.change_cloud_product(gen_random_uuid(),device,now(),prod,3,2,'restore','{}');
  perform public.change_cloud_product(gen_random_uuid(),device,now(),(select id from public.products where name='Filter'),
    1,1,'stock','{"level":"High","reason":"Checked shelf"}');
end $$;
do $$
declare
  device uuid:=gen_random_uuid();
  cmd uuid:=gen_random_uuid();
  second_photo uuid:=gen_random_uuid();
  item uuid;
  cat uuid;
  fid uuid;
  data jsonb;
begin
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    select 'aparts-products',auth.uid()::text||'/'||i::text,auth.uid()::text,'{"size":250,"mimetype":"image/jpeg"}'
    from unnest(array[cmd,second_photo]) i;
  data:=jsonb_build_object('name','Seal 5 L','mode','counted','qty',4,'threshold',3,'retail',2000,'wholesale',0,'purchase',1250,
    'photos',jsonb_build_array(auth.uid()::text||'/'||cmd::text,auth.uid()::text||'/'||second_photo::text),
    'newCategory','Gaskets','fields','{}'::jsonb,'addFields','[{"label":"Brand","kind":"text","value":"Example"}]'::jsonb);
  item:=(public.save_cloud_catalog(cmd,device,now(),null,null,null,data)->>'id')::uuid;
  perform public.save_cloud_catalog(cmd,device,now(),null,null,null,data);
  select category_id into cat from public.products where id=item;
  select id into fid from public.field_defs where category_id=cat;
  if not exists(select from inventory where product_id=item and low_limit=3) then raise exception 'threshold not saved';end if;
  if cat is null or fid is null or (select count(*) from public.photos where product_id=item)<>2
    or not exists(select from public.costs where product_id=item and last_unit=1250)
    or (select count(*) from public.cloud_stock_history(item))<>1 then raise exception 'incomplete product'; end if;
  data:=data||jsonb_build_object('addFields','[]'::jsonb,'fields',jsonb_build_object(fid,'Updated'),
    'category',cat,'newCategory','','purchase',0,'photos',jsonb_build_array(auth.uid()::text||'/'||second_photo::text));
  perform public.save_cloud_catalog(gen_random_uuid(),device,now(),item,1,1,data);
  if not exists(select from public.field_values where product_id=item and value='"Updated"')
    or not exists(select from public.photos where product_id=item and position=0 and object_key=auth.uid()::text||'/'||second_photo::text)
    or not exists(select from public.costs where product_id=item and last_unit=0) then raise exception 'bad edit';end if;
  begin
    perform public.save_cloud_catalog(gen_random_uuid(),device,now(),item,2,1,data||'{"photos":["bad"]}'::jsonb);
    raise exception 'bad photo accepted';
  exception when check_violation then null;end;
  begin
    perform public.change_cloud_product(gen_random_uuid(),device,now(),(select id from public.products where name='Fan'),1,1,
      'edit','{"name":"seal-5L","category":null,"retail":1,"wholesale":0}');
    raise exception 'duplicate accepted';
  exception when unique_violation then null;end;
end $$;
do $$
declare
  device uuid:=gen_random_uuid();
  cmd uuid:=gen_random_uuid();
  prod uuid:=(select id from public.products where name='Fan');
  args jsonb:='{"qty":3,"reason":"Water"}';
  damage uuid;
begin
  damage:=(public.post_cloud_stock(cmd,device,now(),prod,1,'damage',args)->>'case_id')::uuid;
  perform public.post_cloud_stock(cmd,device,now(),prod,1,'damage',args);
  if not exists(select from public.cloud_stock_feed(true) where id=damage and remaining=3)
    or not exists(select from public.inventory where product_id=prod and qty=0 and version=2)
    then raise exception 'bad quarantine'; end if;
  args:=jsonb_build_object('qty',1,'case_id',damage,'reason','Checked');
  begin
    perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,2,'repair',args);
    raise exception 'missing inspection accepted';
  exception when invalid_parameter_value then null; end;
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,2,'repair',args||'{"inspected":true}');
  begin
    perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,2,'scrap',args);
    raise exception 'stale version accepted';
  exception when sqlstate 'PT409' then null; end;
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,3,'scrap',args);
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,4,'send_back',args);
  begin
    perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,5,'scrap',args);
    raise exception 'excess scrap accepted';
  exception when invalid_parameter_value then null; end;
  if not exists(select from public.inventory where product_id=prod and qty=1 and version=5)
    or not exists(select from public.cloud_stock_feed(true) where id=damage and remaining=0)
    or not exists(select from public.cloud_stock_feed(false) where product_id=prod and kind='send_back' and delta=0)
    then raise exception 'incorrect damage resolution'; end if;
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,5,'reconcile','{"qty":0,"reason":"Count"}');
  begin
    perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,6,'remove','{"qty":1,"reason":"Missing"}');
    raise exception 'overdraw accepted';
  exception when invalid_parameter_value then null; end;
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,6,'add','{"qty":3,"reason":"Found"}');
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,7,'remove','{"qty":2,"reason":"Missing"}');
  if not exists(select from public.inventory where product_id=prod and qty=1 and version=8)
    then raise exception 'incorrect adjustment'; end if;
  prod:=(select id from public.products where name='Filter');
  perform public.post_cloud_stock(gen_random_uuid(),device,now(),prod,2,'damage','{"qty":2,"level":"Low","reason":"Wet"}');
  if not exists(select from public.inventory where product_id=prod and qty is null and level='Low')
    then raise exception 'manual quantity inferred'; end if;
end $$;
set constraints all immediate;
reset role;
update public.inventory set qty=-2 where product_id=(select id from public.products where name='Fan');
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$
declare prod uuid:=(select id from public.products where name='Fan');
begin
  perform public.post_cloud_stock(gen_random_uuid(),gen_random_uuid(),now(),prod,8,'reconcile',
    '{"qty":0,"reason":"Count verified"}');
  if not exists(select from public.cloud_stock_feed(false) where product_id=prod and kind='reconcile' and delta=2)
    then raise exception 'negative correction mismatch'; end if;
end $$;
set local role authenticated;
do $$ begin
  perform public.post_cloud_stock(gen_random_uuid(),gen_random_uuid(),now(),
    (select id from public.products where name='Filter'),3,'send_back',
    jsonb_build_object('qty',1,'reason','Dispatch','case_id',(select id from public.cloud_stock_feed(true) where remaining=2)));
  raise exception 'staff dispatched goods';
exception when insufficient_privilege then null; end $$;
do $$ begin
  if exists(select from public.costs) then raise exception 'staff read purchase price';end if;
  perform public.save_cloud_catalog(gen_random_uuid(),gen_random_uuid(),now(),null,null,null,'{"purchase":1}');
  raise exception 'staff updated cost';
exception when insufficient_privilege then null;end $$;
do $$ begin
  perform public.change_cloud_product(gen_random_uuid(),gen_random_uuid(),now(),
    (select id from public.products where name='Fan'),1,1,'archive','{}');
  raise exception 'staff archived product';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.create_cloud_product(gen_random_uuid(),gen_random_uuid(),now(),'Fan','counted',3,1,null);
  raise exception 'staff set threshold';
exception when insufficient_privilege then null; end $$;
reset role;
update public.profiles set active=false where id=auth.uid();
set local role authenticated;
do $$ begin
  if exists(select from public.cloud_stock_feed(false)) then raise exception 'inactive movement access'; end if;
  perform public.create_cloud_product(gen_random_uuid(),gen_random_uuid(),now(),'Fan','counted',3,null,null);
  raise exception 'inactive account accepted';
exception when insufficient_privilege then null; end $$;
rollback;
