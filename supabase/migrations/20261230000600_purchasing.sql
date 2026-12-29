-- Owner-only online purchases. Monetary inputs are integer paise.
begin;
alter table public.parties add column if not exists notes text;
create or replace function public.post_cloud_purchase(
  p_command uuid,p_device uuid,p_action text,p_values jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  prior public.commands%rowtype;
  fingerprint text:=p_values::text;
  key_id uuid:=gen_random_uuid();
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  party uuid;
  title text;
  phone_no text;
  place text;
  supplier uuid;
  payee uuid;
  ref text;
  issued date;
  item record;
  total bigint:=0;
  running bigint:=0;
  shipping bigint;
  allocated bigint:=0;
  portion bigint;
  units integer;
  line public.purchase_lines%rowtype;
  stock public.inventory%rowtype;
  old_cost public.costs%rowtype;
  landed numeric;
  average numeric;
  observed text;
  debt public.ledger%rowtype;
  paid bigint;
  balance bigint;
  credit uuid;
begin
  perform 1 from public.profiles where id=actor and active and role='owner' for share;
  if not found then raise insufficient_privilege; end if;
  if p_action is null or p_action not in ('supplier','carrier','bill','receive','pay')
    or jsonb_typeof(p_values) is distinct from 'object' or p_command is null or p_device is null
    then raise invalid_parameter_value; end if;
  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into prior from public.commands where id=p_command;
  if found then
    if prior.actor_id<>actor or prior.device_id<>p_device or prior.operation<>'purchase.'||p_action
      or prior.payload_fingerprint<>fingerprint then raise invalid_parameter_value; end if;
    return (prior.result->>'id')::uuid;
  end if;
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'purchase.'||p_action,fingerprint,now(),jsonb_build_object('id',key_id));

  if p_action in ('supplier','carrier') then
    title:=btrim(regexp_replace(p_values->>'name','[[:space:]]+',' ','g'));
    phone_no:=regexp_replace(p_values->>'phone','[ ()-]','','g');
    place:=btrim(regexp_replace(p_values->>'location','[[:space:]]+',' ','g'));
    if coalesce(length(title),0) not between 1 and 120 or coalesce(length(place),0) not between 1 and 160
      or coalesce(phone_no,'') !~ '^[+]?[0-9]{7,15}$' or length(p_values->>'notes')>500
      then raise invalid_parameter_value; end if;
    perform pg_advisory_xact_lock(hashtextextended(phone_no,32));
    if exists(select from public.accounts a join public.parties p on p.id=a.party_id
      where a.kind=p_action and p.phone=phone_no and lower(p.name)=lower(title)) then raise unique_violation; end if;
    insert into public.parties(name,phone,location,notes) values(title,phone_no,place,p_values->>'notes') returning id into party;
    insert into public.accounts(id,party_id,kind) values(key_id,party,p_action);
  elsif p_action='bill' then
    supplier:=(p_values->>'supplier')::uuid;
    ref:=upper(btrim(regexp_replace(p_values->>'ref','[[:space:]]+',' ','g')));
    issued:=(p_values->>'date')::date;
    shipping:=coalesce((p_values->>'freight')::bigint,0);
    payee:=coalesce((p_values->>'payee')::uuid,supplier);
    if coalesce(length(ref),0) not between 1 and 80 or issued is null or not isfinite(issued) or issued>today
      or shipping not between 0 and 1000000000000 or jsonb_typeof(p_values->'lines') is distinct from 'array'
      or jsonb_array_length(p_values->'lines') not between 1 and 100 then raise invalid_parameter_value; end if;
    perform 1 from public.accounts a join public.parties p on a.party_id=p.id
      where a.id=supplier and a.kind='supplier' and not p.archived for share;
    if not found then raise invalid_parameter_value; end if;
    if shipping>0 and payee<>supplier then
      perform 1 from public.accounts a join public.parties p on a.party_id=p.id
        where a.id=payee and a.kind='carrier' and not p.archived for share;
      if not found then raise invalid_parameter_value; end if;
    end if;
    if (select count(distinct product) from jsonb_to_recordset(p_values->'lines') as x(product uuid))
       <>jsonb_array_length(p_values->'lines') then raise invalid_parameter_value; end if;
    for item in select * from jsonb_to_recordset(p_values->'lines') as x(product uuid,qty int,cost bigint) order by product loop
      perform 1 from public.products where id=item.product and not archived for share;
      if not found or item.qty is null or item.qty not between 1 and 1000000 or item.cost is null
        or item.cost not between 0 and 1000000000000 then raise invalid_parameter_value; end if;
      total:=total+item.qty*item.cost;
      if total>1000000000000 then raise invalid_parameter_value; end if;
    end loop;
    if total=0 and shipping>0 then raise invalid_parameter_value; end if;
    insert into public.purchases(id,supplier_id,bill_ref,bill_date,items_total,status)
      values(key_id,supplier,ref,issued,total,'pending');
    for item in select * from jsonb_to_recordset(p_values->'lines') as x(product uuid,qty int,cost bigint) order by product loop
      running:=running+item.qty*item.cost;
      -- Cumulative rounding assigns every paise once.
      portion:=case when total=0 then 0 else round(shipping::numeric*running/total)-allocated end;
      allocated:=allocated+portion;
      insert into public.purchase_lines(purchase_id,product_id,billed_qty,unit_cost,freight_share)
        values(key_id,item.product,item.qty,item.cost,portion);
    end loop;
    if shipping>0 then
      insert into public.freight(purchase_id,payee_id,amount) values(key_id,payee,shipping);
      if payee<>supplier then
        insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
          values(payee,issued,'freight',shipping,key_id::text,p_command);
      else total:=total+shipping; end if;
    end if;
    if total>0 then
      insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
        values(supplier,issued,'purchase',total,key_id::text,p_command);
    end if;
  elsif p_action='receive' then
    select * into strict line from public.purchase_lines where id=(p_values->>'line')::uuid;
    perform 1 from public.purchases where id=line.purchase_id for update;
    units:=(p_values->>'qty')::integer;
    if units is null or units<1 then raise invalid_parameter_value; end if;
    if (select coalesce(sum(qty),0) from public.receipts where line_id=line.id)
      is distinct from (p_values->>'received')::integer then raise exception using errcode='PT409',message='Refresh bill'; end if;
    perform 1 from public.products where id=line.product_id and not archived for update;
    if not found then raise invalid_parameter_value; end if;
    select * into strict stock from public.inventory where product_id=line.product_id for update;
    if stock.version is distinct from (p_values->>'version')::integer then
      raise exception using errcode='PT409',message='Refresh stock'; end if;
    if stock.mode='counted' and stock.qty is null then raise invalid_parameter_value; end if;
    if stock.mode='manual' then
      observed:=p_values->>'level';
      if observed is null then raise invalid_parameter_value; end if;
    end if;
    insert into public.receipts(id,line_id,qty,received_at,command_id) values(key_id,line.id,units,now(),p_command);
    update public.inventory set qty=qty+units,level=observed,version=version+1 where id=stock.id;
    insert into public.movements(product_id,command_id,sequence,kind,delta,new_level,reason,source_ref)
      values(line.product_id,p_command,0,'purchase_receipt',case when stock.mode='counted' then units end,
        observed,'Goods received',key_id::text);
    select * into old_cost from public.costs where product_id=line.product_id for update;
    landed:=line.unit_cost+line.freight_share::numeric/line.billed_qty;
    average:=case when stock.mode='manual' or stock.qty=0 then landed
      when stock.qty>0 and old_cost.quality='known' then (stock.qty*old_cost.avg_unit+units*landed)/(stock.qty+units) end;
    insert into public.costs(product_id,last_unit,avg_unit,quality)
      values(line.product_id,line.unit_cost,average,case when stock.mode='manual' then 'estimated'
        when average is null then 'unknown' else 'known' end)
      on conflict(product_id) do update set last_unit=excluded.last_unit,avg_unit=excluded.avg_unit,quality=excluded.quality;
    insert into public.price_history(product_id,kind,old_value,new_value,actor_id,purchase_id)
      values(line.product_id,'purchase',old_cost.last_unit,line.unit_cost,actor,line.purchase_id);
    update public.purchases set status=case when exists(select from public.purchase_lines l
      where l.purchase_id=line.purchase_id and l.billed_qty>(select coalesce(sum(qty),0) from public.receipts where line_id=l.id))
      then 'partial' else 'received' end where id=line.purchase_id;
  else
    select * into strict debt from public.ledger where id=(p_values->>'debt')::uuid
      and kind in ('purchase','freight') and delta>0 for update;
    paid:=(p_values->>'amount')::bigint;
    balance:=debt.delta-(select coalesce(sum(amount),0) from public.allocations where debt_id=debt.id);
    if balance is distinct from (p_values->>'balance')::bigint then
      raise exception using errcode='PT409',message='Refresh balance'; end if;
    if paid is null or paid<=0 or paid>balance
      then raise invalid_parameter_value; end if;
    insert into public.payments(id,account_id,direction,method,amount,paid_at,command_id)
      values(key_id,debt.account_id,'out',p_values->>'method',paid,now(),p_command);
    insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
      values(debt.account_id,today,'payment',-paid,key_id::text,p_command) returning id into credit;
    insert into public.allocations(credit_id,debt_id,amount,command_id) values(credit,debt.id,paid,p_command);
  end if;
  insert into public.audit_log(actor_id,command_id,entity,entity_id,after_data,reason)
    values(actor,p_command,'purchase.'||p_action,key_id,p_values,'Owner purchase entry');
  return key_id;
end $$;
revoke all on function public.post_cloud_purchase(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.post_cloud_purchase(uuid,uuid,text,jsonb) to authenticated;
commit;
