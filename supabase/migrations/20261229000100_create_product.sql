-- Apply after Phase 29. Requires Supabase Storage.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('aparts-products','aparts-products',false,2097152,array['image/jpeg','image/webp','image/png'])
on conflict (id) do nothing;
do $$ begin
  if exists(select from storage.buckets where id='aparts-products' and public) then
    raise exception 'Product storage must be private';
  end if;
end $$;

drop policy if exists aparts_product_upload on storage.objects;
create policy aparts_product_upload on storage.objects for insert to authenticated
with check (bucket_id='aparts-products' and aparts_private.active_role() in ('owner','admin')
  and split_part(name,'/',1)=auth.uid()::text and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}$');

drop policy if exists aparts_product_read on storage.objects;
create policy aparts_product_read on storage.objects for select to authenticated
using (bucket_id='aparts-products' and aparts_private.active_role() in ('owner','admin')
  and exists(select from public.photos p where p.object_key=storage.objects.name and p.verified_at is not null));

create sequence if not exists aparts_private.product_sku start 1001;
create or replace function public.create_cloud_product(
  p_command uuid, p_device uuid, p_time timestamptz, p_name text,
  p_mode text, p_qty integer, p_limit integer, p_level text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  photo_key text := actor::text || '/' || p_command::text;
  title text := btrim(regexp_replace(p_name,'[[:space:]]+',' ','g'));
  normalized text := lower(normalize(title,NFKC));
  fingerprint text := jsonb_build_array(title,p_mode,p_qty,p_limit,p_level)::text;
  previous public.commands%rowtype;
  prod uuid := gen_random_uuid();
  code text;
  response jsonb;
begin
  perform 1 from public.profiles where id=actor and active and (role='owner' or (role='admin' and p_limit is null)) for share;
  if not found then raise insufficient_privilege; end if;
  if p_command is null or p_device is null or p_time is null or title is null
    or length(title) not between 1 and 160 or p_mode is null or p_mode not in ('counted','manual')
    or (p_mode='counted' and (p_level is not null or coalesce(p_qty,0)<0 or coalesce(p_limit,0)<0))
    or (p_mode='manual' and (p_qty is not null or p_limit is not null or p_level is null
      or p_level not in ('Very Low','Low','Medium','High','Out of Stock')))
  then raise invalid_parameter_value; end if;

  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser')
    on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into previous from public.commands where id=p_command;
  if found then
    if previous.actor_id<>actor or previous.device_id<>p_device or previous.operation<>'product.create'
      or previous.payload_fingerprint<>fingerprint then raise invalid_parameter_value; end if;
    return previous.result;
  end if;

  perform 1 from storage.objects where bucket_id='aparts-products' and name=photo_key
    and owner_id=actor::text and metadata->>'mimetype' in ('image/jpeg','image/webp','image/png')
    and (metadata->>'size')::bigint between 1 and 2097152 for share;
  if not found then raise check_violation using message='Photo unavailable'; end if;

  loop
    code := 'AP-' || nextval('aparts_private.product_sku');
    exit when not exists(select from public.products where sku=code);
  end loop;
  insert into public.products(id,sku,name,name_key) values(prod,code,title,normalized);
  insert into public.photos(product_id,object_key,position,verified_at) values(prod,photo_key,0,now());
  response := jsonb_build_object('id',prod,'sku',code);
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'product.create',fingerprint,p_time,response);
  insert into public.inventory(product_id,mode,qty,low_limit,level)
    values(prod,p_mode,p_qty,p_limit,p_level);
  if p_qty is not null or p_level is not null then
    insert into public.movements(product_id,command_id,sequence,kind,delta,new_level,reason,source_ref)
      values(prod,p_command,0,'opening',p_qty,p_level,'Opening stock',code);
  end if;
  insert into public.audit_log(actor_id,command_id,entity,entity_id,after_data,reason)
    values(actor,p_command,'product',prod,response || jsonb_build_object('name',title,'mode',p_mode,
      'qty',p_qty,'low_limit',p_limit,'level',p_level),'Product created');
  return response;
end $$;
-- SECURITY DEFINER bypasses RLS, not ordinary PostgreSQL table privileges.
grant select on public.profiles, public.devices, public.products,
  public.photos, public.commands, storage.objects to postgres;
grant insert, update on public.devices to postgres;
grant insert on public.products, public.photos, public.commands,
  public.inventory, public.movements, public.audit_log to postgres;
grant usage, select on sequence aparts_private.product_sku to postgres;
revoke all on function public.create_cloud_product(uuid,uuid,timestamptz,text,text,integer,integer,text)
  from public,anon,authenticated;
grant execute on function public.create_cloud_product(uuid,uuid,timestamptz,text,text,integer,integer,text)
  to authenticated;
commit;
