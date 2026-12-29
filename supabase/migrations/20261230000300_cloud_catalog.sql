-- Run after Phase 31.2 and the deferred photo check.
begin;
create or replace function public.change_cloud_product(
  p_command uuid, p_device uuid, p_time timestamptz, p_product uuid,
  p_version integer, p_stock_version integer, p_action text, p_values jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  staff_role text;
  item public.products%rowtype;
  stock public.inventory%rowtype;
  previous public.commands%rowtype;
  fingerprint text := jsonb_build_array(p_product,p_version,p_stock_version,p_action,p_values)::text;
  answer jsonb;
  before_state jsonb;
  after_state jsonb;
  reason text := nullif(btrim(p_values->>'reason'),'');
  title text := btrim(regexp_replace(p_values->>'name','[[:space:]]+',' ','g'));
  category uuid;
  category_name text;
  retail_price bigint;
  wholesale_price bigint;
  threshold integer;
  quantity integer;
  status_level text;
begin
  select role into staff_role from public.profiles where id=actor and active for share;
  if not found or (p_action in ('archive','restore') and staff_role <> 'owner')
    then raise insufficient_privilege; end if;
  if p_action is null or p_action not in ('edit','stock','archive','restore')
    or jsonb_typeof(p_values) is distinct from 'object' or p_command is null or p_device is null
    or p_time is null then raise invalid_parameter_value; end if;
  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into previous from public.commands where id=p_command;
  if found then
    if previous.actor_id<>actor or previous.device_id<>p_device or previous.operation<>'product.'||p_action
      or previous.payload_fingerprint<>fingerprint then raise invalid_parameter_value; end if;
    return previous.result;
  end if;

  select * into item from public.products where id=p_product for update;
  if not found or item.version is distinct from p_version or item.archived <> (p_action='restore')
    then raise exception using errcode='PT409',message='Refresh product'; end if;
  select * into stock from public.inventory where product_id=p_product for update;
  if not found or stock.version is distinct from p_stock_version
    then raise exception using errcode='PT409',message='Refresh inventory'; end if;
  before_state := jsonb_build_object('product',to_jsonb(item),'stock',to_jsonb(stock));
  answer := jsonb_build_object('sku',item.sku,'id',item.id,'action',p_action);
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'product.'||p_action,fingerprint,p_time,answer);

  if p_action='edit' then
    if not (p_values ?& array['name','category','retail','wholesale']) or title is null or length(title) not between 1 and 160
      then raise invalid_parameter_value; end if;
    retail_price := (p_values->>'retail')::bigint;
    wholesale_price := (p_values->>'wholesale')::bigint;
    if retail_price not between 0 and 9007199254740991 or wholesale_price not between 0 and 9007199254740991
      then raise invalid_parameter_value; end if;
    category := (p_values->>'category')::uuid;
    category_name := nullif(btrim(regexp_replace(p_values->>'newCategory','[[:space:]]+',' ','g')),'');
    if category_name is not null then
      if category is not null or length(category_name)>80 then raise invalid_parameter_value; end if;
      insert into public.categories(name) values(category_name) returning id into category;
    elsif category is not null then
      perform 1 from public.categories where id=category and not archived for share;
      if not found then raise invalid_parameter_value; end if;
    end if;
    if retail_price is distinct from item.retail then
      insert into public.price_history(product_id,kind,old_value,new_value,actor_id)
        values(item.id,'retail',item.retail,retail_price,actor);
    end if;
    if wholesale_price is distinct from item.wholesale then
      insert into public.price_history(product_id,kind,old_value,new_value,actor_id)
        values(item.id,'wholesale',item.wholesale,wholesale_price,actor);
    end if;
    update public.products set name=title,name_key=lower(normalize(title,NFKC)),category_id=category,
      retail=retail_price, wholesale=wholesale_price,version=version+1 where id=item.id returning * into item;
  elsif p_action='stock' then
    if reason is null or length(reason)>240 then raise invalid_parameter_value; end if;
    if p_values ? 'threshold' and staff_role <> 'owner' then raise insufficient_privilege; end if;
    threshold := stock.low_limit;
    if stock.mode='counted' then
      quantity := (p_values->>'qty')::integer;
      if p_values ? 'threshold' then threshold := (p_values->>'threshold')::integer; end if;
      if quantity is null or quantity<0 or threshold<0 or p_values ? 'level' then raise invalid_parameter_value; end if;
    else
      status_level := p_values->>'level';
      if status_level is null or p_values ?| array['qty','threshold'] then raise invalid_parameter_value; end if;
    end if;
    if quantity is distinct from stock.qty or status_level is distinct from stock.level then
      insert into public.movements(product_id,command_id,sequence,kind,delta,new_level,reason,source_ref)
        values(item.id,p_command,0,case when stock.qty is null and stock.level is null then 'opening' else 'adjustment' end,
          quantity-coalesce(stock.qty,0),status_level,reason,item.sku);
    elsif threshold is not distinct from stock.low_limit then raise invalid_parameter_value;
    end if;
    update public.inventory set qty=quantity,level=status_level,low_limit=threshold,version=version+1
      where id=stock.id returning * into stock;
  else
    update public.products set archived=(p_action='archive'),version=version+1 where id=item.id returning * into item;
  end if;
  after_state := jsonb_build_object('product',to_jsonb(item),'stock',to_jsonb(stock));
  insert into public.audit_log(actor_id,command_id,entity,entity_id,before_data,after_data,reason)
    values(actor,p_command,'product',item.id,before_state,after_state,coalesce(reason,p_action));
  return answer;
end $$;
revoke all on function public.change_cloud_product(uuid,uuid,timestamptz,uuid,integer,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.change_cloud_product(uuid,uuid,timestamptz,uuid,integer,integer,text,jsonb) to authenticated;
commit;
