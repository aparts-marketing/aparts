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
set constraints all immediate;
reset role;
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$ begin
  perform public.create_cloud_product(gen_random_uuid(),gen_random_uuid(),now(),'Fan','counted',3,1,null);
  raise exception 'staff set threshold';
exception when insufficient_privilege then null; end $$;
reset role;
update public.profiles set active=false where id=auth.uid();
set local role authenticated;
do $$ begin
  perform public.create_cloud_product(gen_random_uuid(),gen_random_uuid(),now(),'Fan','counted',3,null,null);
  raise exception 'inactive account accepted';
exception when insufficient_privilege then null; end $$;
rollback;
