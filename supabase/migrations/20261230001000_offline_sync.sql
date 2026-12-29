-- Phase 36. Reuse posting RPCs so online and offline records share a single command ledger.
begin;
alter table public.commands add column if not exists sync_input text, add column if not exists sync_result jsonb;
create or replace function public.verify_sync_device(p_actor uuid,p_role text,p_device uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_actor or p_device is null then raise insufficient_privilege; end if;
  perform 1 from public.profiles where id=p_actor and active and role=p_role for share;
  if not found then raise insufficient_privilege; end if;
  insert into public.devices(id,actor_id,label) values(p_device,p_actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=p_actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  return true;
end $$;

create or replace function public.sync_cloud_command(p_actor uuid,p_role text,p_device uuid,
  p_command uuid,p_time timestamptz,p_kind text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  prior public.commands%rowtype;
  args jsonb:=p_input->'values';
  product uuid:=(p_input->>'product')::uuid;
  ver int:=(p_input->>'version')::int;
  stock_ver int:=(p_input->>'stockVersion')::int;
  action_name text:=p_input->>'action';
  line record;
  receipt uuid;
  answer jsonb;
  current_stock public.inventory%rowtype;
  signature text:=jsonb_build_array(p_kind,p_time at time zone 'UTC',p_input)::text;
begin
  perform public.verify_sync_device(p_actor,p_role,p_device);
  if p_time is null or not isfinite(p_time) or p_command is null or jsonb_typeof(args) is distinct from 'object'
    then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into prior from public.commands where id=p_command;
  if found then
    if prior.actor_id<>p_actor or prior.device_id<>p_device or prior.sync_input is distinct from signature
      then raise invalid_parameter_value; end if;
    return prior.sync_result;
  end if;
  begin
  if p_kind='sale' then
    if p_role<>'owner' or args->>'name' is not null then raise insufficient_privilege; end if;
    for line in select * from jsonb_to_recordset(args->'lines') as x(product_id uuid,level text,stock_version int)
        order by product_id loop
      perform 1 from public.products where id=line.product_id and not archived for update;
      if not found then raise exception using errcode='PT409',message='Product unavailable'; end if;
      select * into strict current_stock from public.inventory where product_id=line.product_id for update;
      if current_stock.mode='manual' and line.level is not null and current_stock.version is distinct from line.stock_version
        then raise exception using errcode='PT409',message='Stock status changed'; end if;
    end loop;
    -- A completed offline sale is a delta, even if a second till has sold the last piece.
    if p_input->'offline'='true'::jsonb then args:=args||'{"acceptNegative":true}'; end if;
    receipt:=public.post_cloud_sale(p_command,p_device,'sale',args);
    select jsonb_build_object('id',id,'number',number) into answer from public.sales where id=receipt;
  elsif p_kind='catalog' then
    answer:=public.save_cloud_catalog(p_command,p_device,p_time,product,ver,stock_ver,args);
  elsif p_kind='count' and product is not null then
    answer:=public.change_cloud_product(p_command,p_device,p_time,product,ver,stock_ver,'stock',args);
  elsif p_kind='stock' and action_name in ('count','add','remove','status','reconcile') then
    answer:=public.post_cloud_stock(p_command,p_device,p_time,product,stock_ver,action_name,args);
  else raise invalid_parameter_value;
  end if;
  exception when sqlstate 'PT409' or unique_violation then
    -- Roll back the business write while retaining a separate review record.
    insert into public.conflicts(operation_id,actor_id,cause,details,state)
      values(p_command,p_actor,sqlstate,jsonb_build_object('kind',p_kind,'device',p_device),'open')
      on conflict(operation_id,cause) do nothing;
    return jsonb_build_object('conflict',case when sqlstate='23505' then 'Duplicate name' else sqlerrm end);
  end;
  update public.conflicts set state='resolved',resolved_by=p_actor,resolution='Reviewed and posted'
    where operation_id=p_command and actor_id=p_actor and state='open';
  update public.commands set device_time=p_time,sync_input=signature,sync_result=answer where id=p_command;
  return answer;
end $$;
revoke all on function public.verify_sync_device(uuid,text,uuid), public.sync_cloud_command(uuid,text,uuid,uuid,timestamptz,text,jsonb) from public,anon,authenticated;
grant execute on function public.verify_sync_device(uuid,text,uuid), public.sync_cloud_command(uuid,text,uuid,uuid,timestamptz,text,jsonb) to authenticated;
commit;
