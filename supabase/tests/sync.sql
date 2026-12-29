-- Only on an empty local PostgreSQL fixture with stub auth.users and storage tables.
begin;
insert into auth.users values('00000000-0000-4000-8000-000000000001');
insert into public.profiles(id,role,active,display_name)
values('00000000-0000-4000-8000-000000000001','owner',true,'Test');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare d uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); photo uuid:=gen_random_uuid();
  prod uuid; bill uuid; args jsonb; ret uuid;
begin
  insert into storage.objects(bucket_id,name,owner_id,metadata)
    values('aparts-products',auth.uid()::text||'/'||photo::text,auth.uid()::text,'{"size":150,"mimetype":"image/jpeg"}');
  args:=jsonb_build_object('values',jsonb_build_object('name','Fan','mode','counted','qty',10,'threshold',1,
    'retail',1000,'wholesale',950,'category',null,'newCategory','','fields','{}'::jsonb,'addFields','[]'::jsonb,
    'photos',jsonb_build_array(auth.uid()::text||'/'||photo::text)));
  prod:=(public.sync_cloud_command(auth.uid(),'owner',d,photo,now(),'catalog',args)->>'id')::uuid;
  if prod is null then raise exception 'Creation failed'; end if;
  args:=jsonb_build_object('offline',true,'values',jsonb_build_object('channel','retail','method','cash','discount',0,'paid',11000,'net',11000,'lines',jsonb_build_array(jsonb_build_object('product_id',prod,'qty',11,'rate',1000,'discount',0))));
  bill:=(public.sync_cloud_command(auth.uid(),'owner',d,c,now(),'sale',args)->>'id')::uuid;
  if bill is null or (public.sync_cloud_command(auth.uid(),'owner',d,c,now(),'sale',args)->>'id')::uuid is distinct from bill
     or (select count(*) from public.payments where sale_id=bill)<>1
     or (select count(*) from public.movements where command_id=c)<>1
     or (select qty from public.inventory where product_id=prod) is distinct from -1 then raise exception 'Replay failure'; end if;
  begin
    perform public.sync_cloud_command(auth.uid(),'owner',d,c,now(),'sale',args||'{"offline":false}');
    raise exception 'Changed input accepted';
  exception when invalid_parameter_value then null; end;
  ret:=gen_random_uuid();
  if (public.sync_cloud_command(auth.uid(),'owner',d,ret,now(),'stock',
      jsonb_build_object('product',prod,'action','count','stockVersion',1,'values',jsonb_build_object('reason','Test','qty',4)))->>'conflict') is distinct from 'Refresh inventory'
    then raise exception 'Stale count accepted'; end if;
  if not exists(select from public.conflicts where operation_id=ret and state='open')
    then raise exception 'Missing conflict'; end if;
  perform public.sync_cloud_command(auth.uid(),'owner',d,ret,now(),'stock',
      jsonb_build_object('product',prod,'action','count','stockVersion',2,'values',jsonb_build_object('reason','Test','qty',4)));
  if not exists(select from public.conflicts where operation_id=ret and state='resolved')
    then raise exception 'Conflict not resolved'; end if;
  begin
    perform public.verify_sync_device(auth.uid(),'admin',d);
    raise exception 'Wrong role accepted';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.devices set revoked_at=now() where id=d;
  set local role authenticated;
  begin
    perform public.sync_cloud_command(auth.uid(),'owner',d,c,now(),'sale',args);
    raise exception 'Revoked device accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
