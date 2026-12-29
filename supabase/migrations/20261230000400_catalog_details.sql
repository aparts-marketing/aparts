-- Phase 31.4. Apply after cloud_catalog and the deferred photo check.
begin;
create or replace function aparts_private.catalog_key(title text)
returns text language sql immutable strict set search_path='' as $$
  select btrim(regexp_replace(
    regexp_replace(lower(normalize(title,NFKC)), '(?<=[0-9])\s+(?=(mm|cm|kg|ml|l|v|w|inch)\M)', '', 'g'),
    '([[:space:]_-]|[.](?![0-9]))+', ' ', 'g'))
$$;
create or replace function aparts_private.check_catalog_name()
returns trigger language plpgsql set search_path='' as $$
declare k text := aparts_private.catalog_key(new.name);
begin
  if tg_op='UPDATE' and old.name=new.name then return new; end if;
  if k='' then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(k,314));
  if exists(select from public.products p where p.id<>new.id and aparts_private.catalog_key(p.name)=k)
    then raise unique_violation using message='Duplicate product name'; end if;
  return new;
end $$;
revoke all on function aparts_private.catalog_key(text), aparts_private.check_catalog_name() from public,anon,authenticated;
drop trigger if exists catalog_name_check on public.products;
create trigger catalog_name_check before insert or update of name on public.products
  for each row execute function aparts_private.check_catalog_name();

-- Reuse the existing role, device, version, SKU, stock and audit rules in one transaction.
create or replace function public.save_cloud_catalog(
  p_command uuid, p_device uuid, p_time timestamptz, p_product uuid,
  p_version integer, p_stock_version integer, p_values jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  staff_role text;
  prior public.commands%rowtype;
  signature text := jsonb_build_array(p_product,p_version,p_stock_version,p_values)::text;
  result_data jsonb;
  product_key uuid;
  photo_keys text[];
  path text;
  cat uuid;
  new_cat text := nullif(btrim(p_values->>'newCategory'),'');
  retail_price bigint := (p_values->>'retail')::bigint;
  wholesale_price bigint := (p_values->>'wholesale')::bigint;
  purchase_price bigint := (p_values->>'purchase')::bigint;
  old_price numeric;
  field_entry record;
  definition public.field_defs%rowtype;
  extra jsonb;
  new_label text;
  old_photos text[];
  old_fields jsonb;
begin
  select role into staff_role from public.profiles where id=actor and active for share;
  if not found or (p_values ? 'purchase' and staff_role<>'owner') then raise insufficient_privilege; end if;
  if p_command is null or p_device is null or p_time is null or jsonb_typeof(p_values) is distinct from 'object'
    or jsonb_typeof(p_values->'photos') is distinct from 'array'
    or jsonb_typeof(p_values->'fields') is distinct from 'object'
    or jsonb_typeof(p_values->'addFields') is distinct from 'array'
    or purchase_price not between 0 and 99999999999
    or retail_price not between 0 and 99999999999 or wholesale_price not between 0 and 99999999999
    then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into prior from public.commands where id=p_command;
  if found then
    if prior.actor_id<>actor or prior.device_id<>p_device or prior.operation<>'catalog.save'
      or prior.payload_fingerprint<>signature or not exists(select from public.devices where id=p_device and actor_id=actor and revoked_at is null)
      then raise invalid_parameter_value; end if;
    return prior.result;
  end if;
  photo_keys := array(select jsonb_array_elements_text(p_values->'photos'));
  if cardinality(photo_keys) < 1 or cardinality(photo_keys)<>(select count(distinct k) from unnest(photo_keys) k)
    then raise invalid_parameter_value; end if;
  if p_product is null then
    if photo_keys[1]<>actor::text||'/'||p_command::text then raise invalid_parameter_value; end if;
    result_data:=public.create_cloud_product(p_command,p_device,p_time,p_values->>'name',p_values->>'mode',
      (p_values->>'qty')::integer,(p_values->>'threshold')::integer,p_values->>'level');
    product_key:=(result_data->>'id')::uuid;
    cat:=(p_values->>'category')::uuid;
    if new_cat is not null then
      if cat is not null or length(new_cat)>80 then raise invalid_parameter_value; end if;
      insert into public.categories(name) values(new_cat) returning id into cat;
    elsif cat is not null then
      perform 1 from public.categories where id=cat and not archived for share;
      if not found then raise invalid_parameter_value; end if;
    end if;
    update public.products set category_id=cat,retail=retail_price,wholesale=wholesale_price where id=product_key;
    insert into public.price_history(product_id,kind,new_value,actor_id)
      select product_key,kind,price,actor from (values ('retail',retail_price),('wholesale',wholesale_price)) prices(kind,price)
      where price is not null;
  else
    product_key:=p_product;
    result_data:=public.change_cloud_product(p_command,p_device,p_time,p_product,p_version,p_stock_version,'edit',p_values);
    select category_id into cat from public.products where id=product_key;
  end if;

  select array_agg(object_key order by position) into old_photos from public.photos where product_id=product_key;
  if old_photos is distinct from photo_keys then
    foreach path in array photo_keys loop
      if path=any(old_photos) then continue; end if;
      perform 1 from storage.objects where bucket_id='aparts-products' and name=path
        and split_part(path,'/',1)=actor::text and owner_id=actor::text
        and metadata->>'mimetype' in ('image/jpeg','image/webp','image/png')
        and (metadata->>'size')::bigint between 1 and 2097152 for share;
      if not found then raise check_violation using message='Photo unavailable'; end if;
    end loop;
    delete from public.photos where product_id=product_key and not (object_key=any(photo_keys));
    update public.photos set position=position+1+(select max(position) from public.photos where product_id=product_key)
      where product_id=product_key;
    for i in 1..cardinality(photo_keys) loop
      update public.photos set position=i-1 where product_id=product_key and object_key=photo_keys[i];
      if not found then
        insert into public.photos(product_id,object_key,position,verified_at) values(product_key,photo_keys[i],i-1,now());
      end if;
    end loop;
  end if;

  if p_values ? 'purchase' then
    select last_unit into old_price from public.costs where product_id=product_key for update;
    if old_price is distinct from purchase_price then
      insert into public.costs(product_id,last_unit,quality) values(product_key,purchase_price,'unknown')
        on conflict(product_id) do update set last_unit=excluded.last_unit;
      insert into public.price_history(product_id,kind,old_value,new_value,actor_id)
        values(product_key,'purchase',old_price,purchase_price,actor);
    end if;
  end if;

  select jsonb_object_agg(field_id,value) into old_fields from public.field_values where product_id=product_key;
  for field_entry in select * from jsonb_each(p_values->'fields') loop
    select * into definition from public.field_defs where id=field_entry.key::uuid and category_id=cat and not archived for share;
    if not found then raise invalid_parameter_value; end if;
    if field_entry.value='null'::jsonb then
      delete from public.field_values where product_id=product_key and field_id=definition.id;
    else
      if (definition.kind='dropdown' and not definition.options @> jsonb_build_array(field_entry.value))
        or (definition.kind='multiselect' and not definition.options @> field_entry.value)
        or (definition.kind='number' and (field_entry.value::text)::numeric<>trunc((field_entry.value::text)::numeric))
        then raise invalid_parameter_value; end if;
      insert into public.field_values(product_id,field_id,value) values(product_key,definition.id,field_entry.value)
        on conflict(product_id,field_id) do update set value=excluded.value;
    end if;
  end loop;
  for extra in select jsonb_array_elements(p_values->'addFields') loop
    new_label:=btrim(extra->>'label');
    if cat is null or new_label is null or length(new_label) not between 1 and 64
      or extra->>'kind' is null or extra->>'kind' not in ('text','decimal','boolean')
      then raise invalid_parameter_value; end if;
    perform 1 from public.categories where id=cat for update;
    if exists(select from public.field_defs where category_id=cat and lower(label)=lower(new_label))
      then raise unique_violation using message='Duplicate field'; end if;
    insert into public.field_defs(category_id,label,kind) values(cat,new_label,extra->>'kind') returning * into definition;
    if extra->'value'<>'null'::jsonb then
      insert into public.field_values(product_id,field_id,value) values(product_key,definition.id,extra->'value');
    end if;
  end loop;
  update public.commands set operation='catalog.save',payload_fingerprint=signature where id=p_command;
  insert into public.audit_log(actor_id,command_id,entity,entity_id,before_data,after_data,reason)
    values(actor,p_command,'catalog',product_key,jsonb_build_object('photos',old_photos,'fields',old_fields),
      jsonb_build_object('photos',photo_keys,'category',cat,'fields',(select jsonb_object_agg(field_id,value)
      from public.field_values where product_id=product_key)),'Catalog details');
  return result_data;
end $$;
revoke all on function public.save_cloud_catalog(uuid,uuid,timestamptz,uuid,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.save_cloud_catalog(uuid,uuid,timestamptz,uuid,integer,integer,jsonb) to authenticated;

-- Expose only quantities and status, never financial records or free-text notes.
create or replace function public.cloud_stock_history(p_product uuid,p_offset integer default 0)
returns table(id uuid,created_at timestamptz,kind text,delta integer,new_level text)
language sql stable security definer set search_path='' as $$
  select m.id,m.created_at,m.kind,m.delta,m.new_level from public.movements m
  where m.product_id=p_product and aparts_private.active_role() in ('owner','admin')
  order by m.created_at desc,m.id desc limit 25 offset greatest(p_offset,0)
$$;
revoke all on function public.cloud_stock_history(uuid,integer) from public,anon,authenticated;
grant execute on function public.cloud_stock_history(uuid,integer) to authenticated;
commit;
