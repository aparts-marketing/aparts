-- Phase 31.5. Apply after catalog_details.
begin;
create index if not exists damage_actions_case_idx on public.damage_actions(case_id);

create or replace function public.post_cloud_stock(
  p_command uuid, p_device uuid, p_time timestamptz, p_product uuid,
  p_version integer, p_action text, p_values jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  staff_role text;
  item public.products%rowtype;
  stock public.inventory%rowtype;
  previous public.commands%rowtype;
  fingerprint text := jsonb_build_array(p_product,p_version,p_action,p_values)::text;
  note text := nullif(btrim(regexp_replace(p_values->>'reason','[[:space:]]+',' ','g')),'');
  units integer := (p_values->>'qty')::integer;
  damage_id uuid := (p_values->>'case_id')::uuid;
  pending integer;
  new_qty integer;
  status_level text;
  answer jsonb;
begin
  select role into staff_role from public.profiles where id=actor and active for share;
  if not found or (p_action='send_back' and staff_role <> 'owner') then raise insufficient_privilege; end if;
  if p_command is null or p_device is null or p_time is null or p_action is null
    or p_action not in ('add','remove','count','status','reconcile','damage','repair','scrap','send_back')
    or note is null or length(note)>240 or jsonb_typeof(p_values->'reason') <> 'string'
    then raise invalid_parameter_value; end if;
  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into previous from public.commands where id=p_command;
  if found then
    if previous.actor_id<>actor or previous.device_id<>p_device or previous.operation<>'stock.'||p_action
      or previous.payload_fingerprint<>fingerprint then raise invalid_parameter_value; end if;
    return previous.result;
  end if;

  select * into item from public.products where id=p_product and not archived for update;
  if not found then raise exception using errcode='PT409',message='Refresh product'; end if;
  select * into stock from public.inventory where product_id=p_product for update;
  if not found or stock.version is distinct from p_version
    then raise exception using errcode='PT409',message='Refresh inventory'; end if;

  new_qty := stock.qty;
  status_level := stock.level;
  if p_action in ('add','remove','damage','repair','scrap','send_back') and (units is null or units<=0)
    then raise invalid_parameter_value; end if;
  if stock.mode='manual' then
    if p_action in ('add','remove','count') then raise invalid_parameter_value; end if;
    if p_action not in ('scrap','send_back') then
      status_level := p_values->>'level';
      if status_level is null or status_level not in ('Very Low','Low','Medium','High','Out of Stock')
        then raise invalid_parameter_value; end if;
    end if;
  elsif p_action not in ('scrap','send_back') then
    new_qty := case
      when p_action in ('count','reconcile') then units
      when p_action in ('add','repair') then stock.qty+units
      when p_action in ('remove','damage') then stock.qty-units end;
    if new_qty is null or (new_qty<0 and p_action not in ('repair','add'))
      then raise invalid_parameter_value; end if;
  end if;
  if p_action in ('status','count','reconcile') and new_qty is not distinct from stock.qty
    and status_level is not distinct from stock.level then raise invalid_parameter_value; end if;

  if p_action='damage' then
    insert into public.damage_cases(product_id,qty,reason,state) values(p_product,units,note,'quarantined')
      returning id into damage_id;
  elsif p_action in ('repair','scrap','send_back') then
    if p_action='repair' and p_values->'inspected' is distinct from 'true'::jsonb
      then raise invalid_parameter_value; end if;
    select qty into pending from public.damage_cases where id=damage_id and product_id=p_product for update;
    if not found then raise invalid_parameter_value; end if;
    pending := pending - (select coalesce(sum(qty),0) from public.damage_actions where case_id=damage_id);
    if units>pending then raise invalid_parameter_value; end if;
  elsif damage_id is not null then raise invalid_parameter_value;
  end if;

  answer := jsonb_build_object('id',item.id,'case_id',damage_id,'action',p_action,'qty',new_qty,'level',status_level);
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'stock.'||p_action,fingerprint,p_time,answer);
  if pending is not null then
    insert into public.damage_actions(case_id,action,qty,command_id) values(damage_id,p_action,units,p_command);
    update public.damage_cases set state=case when units=pending then 'resolved' else 'partial' end where id=damage_id;
  end if;
  update public.inventory set qty=new_qty,level=status_level,version=version+1 where product_id=p_product;
  insert into public.movements(product_id,command_id,sequence,kind,delta,new_level,reason,source_ref)
    values(p_product,p_command,0,p_action,
      case when status_level is null then coalesce(new_qty,0)-coalesce(stock.qty,0) end,
      status_level,note,coalesce(damage_id::text,item.sku));
  insert into public.audit_log(actor_id,command_id,entity,entity_id,before_data,after_data,reason)
    values(actor,p_command,'inventory',stock.id,to_jsonb(stock),
      answer||jsonb_build_object('input',p_values,'version',stock.version+1),note);
  return answer;
end $$;

create or replace function public.cloud_stock_feed(p_damage boolean,p_offset integer default 0)
returns table(id uuid,created_at timestamptz,product_id uuid,sku text,name text,kind text,
  qty integer,remaining integer,delta integer,new_level text,reason text,actor text)
language sql stable security definer set search_path='' as $$
  with access as (select aparts_private.active_role() as staff)
  select d.id,d.created_at,p.id,p.sku,p.name,d.state,d.qty,
    d.qty-(select coalesce(sum(a.qty),0)::integer from public.damage_actions a where a.case_id=d.id),
    null::integer,null::text,d.reason,null::text
  from public.damage_cases d join public.products p on p.id=d.product_id, access
  where p_damage and staff in ('owner','admin')
  union all
  select m.id,m.created_at,p.id,p.sku,p.name,m.kind,
    coalesce(a.qty,d.qty),null::integer,m.delta,m.new_level,
    case when staff='owner' or c.operation like 'stock.%' then m.reason end,u.display_name
  from public.movements m join public.products p on p.id=m.product_id
  join public.commands c on c.id=m.command_id join public.profiles u on u.id=c.actor_id
  left join public.damage_actions a on a.command_id=m.command_id
  left join public.damage_cases d on m.kind='damage' and d.id::text=m.source_ref, access
  where not p_damage and staff in ('owner','admin')
  order by 2 desc,1 desc limit 100 offset greatest(p_offset,0)
$$;
revoke all on function public.post_cloud_stock(uuid,uuid,timestamptz,uuid,integer,text,jsonb),
 public.cloud_stock_feed(boolean,integer) from public,anon,authenticated;
grant execute on function public.post_cloud_stock(uuid,uuid,timestamptz,uuid,integer,text,jsonb),
 public.cloud_stock_feed(boolean,integer) to authenticated;
commit;
