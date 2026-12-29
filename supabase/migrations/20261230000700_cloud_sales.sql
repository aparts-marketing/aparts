-- Phase 33. Only owner RPCs may write. Money is integer paise.
begin;
create sequence if not exists aparts_private.invoice_seq;
alter table public.sale_lines add column if not exists line_total bigint check(line_total>=0);
alter table public.returns add column if not exists credit_applied bigint not null default 0;

create or replace function aparts_private.sale_stock(cmd uuid,seq integer,product uuid,
  change_qty integer,kind_name text,ref text,observed text,allow_negative boolean)
returns void language plpgsql set search_path='' as $$
declare s public.inventory%rowtype;
begin
  perform 1 from public.products where id=product and not archived for update;
  if not found then raise exception using errcode='PT409',message='Product unavailable'; end if;
  select * into strict s from public.inventory where product_id=product for update;
  if s.mode='counted' then
    if s.qty is null then raise exception using errcode='PT409',message='Set current stock first'; end if;
    if change_qty<0 and s.qty+change_qty<0 and not coalesce(allow_negative,false)
      then raise exception using errcode='PT409',message='Confirm negative stock'; end if;
    observed:=null;
  else
    observed:=coalesce(observed,s.level);
    if observed is null then raise exception using errcode='PT409',message='Select a stock status'; end if;
    change_qty:=null;
  end if;
  update public.inventory set qty=qty+change_qty,level=observed,version=version+1 where id=s.id;
  insert into public.movements(product_id,command_id,sequence,kind,delta,new_level,reason,source_ref)
    values(product,cmd,seq,kind_name,change_qty,observed,kind_name,ref);
end $$;
revoke all on function aparts_private.sale_stock(uuid,integer,uuid,integer,text,text,text,boolean) from public,anon,authenticated;

create or replace function public.post_cloud_sale(p_command uuid,p_device uuid,p_action text,p_values jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  previous public.commands%rowtype;
  result_id uuid:=gen_random_uuid();
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  original public.sales%rowtype;
  debt public.ledger%rowtype;
  credit uuid;
  balance bigint:=0;
  customer uuid;
  contact public.parties%rowtype;
  phone_no text;
  channel_name text;
  invoice text;
  item record;
  product public.products%rowtype;
  cost public.costs%rowtype;
  total bigint:=0;
  running bigint:=0;
  assigned bigint:=0;
  rounded bigint:=0;
  portion bigint;
  line_net bigint;
  bill_net bigint;
  discount_amount bigint;
  paid bigint;
  warning boolean;
  seq integer:=0;
  reason_text text:=nullif(btrim(regexp_replace(p_values->>'reason','[[:space:]]+',' ','g')),'');
  line public.sale_lines%rowtype;
  units integer;
  returned bigint;
  refund bigint;
  replacement uuid;
  exchange_value bigint:=0;
  difference bigint:=0;
  applied bigint:=0;
  valuation bigint;
  condition_name text;
  method_name text:=p_values->>'method';
begin
  perform 1 from public.profiles where id=actor and active and role='owner' for share;
  if not found then raise insufficient_privilege; end if;
  if p_command is null or p_device is null or p_action is null or p_action not in ('sale','cancel','revise','return','manual')
    or jsonb_typeof(p_values) is distinct from 'object' then raise invalid_parameter_value; end if;
  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into previous from public.commands where id=p_command;
  if found then
    if previous.actor_id<>actor or previous.device_id<>p_device or previous.operation<>'sale.'||p_action
      or previous.payload_fingerprint<>p_values::text then raise invalid_parameter_value; end if;
    return (previous.result->>'id')::uuid;
  end if;
  if p_action<>'sale' and (reason_text is null or length(reason_text)>240) then raise invalid_parameter_value; end if;
  if p_action in ('cancel','revise','return') then
    select * into original from public.sales where id=(p_values->>'sale')::uuid for update;
    if not found or original.status<>'posted' then raise exception using errcode='PT409',message='Invoice unavailable'; end if;
    if p_action='cancel' then result_id:=original.id; end if;
    select * into debt from public.ledger where source_ref=original.id::text and kind='sale' for update;
    if found then
      balance:=debt.delta-(select coalesce(sum(amount),0) from public.allocations where debt_id=debt.id);
    end if;
  end if;
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'sale.'||p_action,p_values::text,now(),jsonb_build_object('id',result_id));

  if p_action in ('cancel','revise') then
    if exists(select from public.returns where sale_id=original.id or replacement_id=original.id) or
       exists(select from public.payments where sale_id=original.id and command_id<>original.command_id)
       or balance<>coalesce(debt.delta,0) then raise exception using errcode='PT409',message='Later activity blocks corrections'; end if;
    for line in select * from public.sale_lines where sale_id=original.id order by product_id loop
      seq:=seq+1;
      perform aparts_private.sale_stock(p_command,seq,line.product_id,line.qty,'sale_reversal',original.id::text,null,false);
    end loop;
    insert into public.payments(account_id,sale_id,direction,method,amount,paid_at,command_id)
      select account_id,sale_id,'out',method,amount,now(),p_command from public.payments
      where sale_id=original.id and command_id=original.command_id and direction='in';
    if balance>0 then
      insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id,reverses_id)
        values(original.customer_id,today,'sale_reversal',-balance,original.id::text,p_command,debt.id) returning id into credit;
      insert into public.allocations(credit_id,debt_id,amount,command_id) values(credit,debt.id,balance,p_command);
    end if;
    update public.sales set status=case when p_action='cancel' then 'cancelled' else 'revised' end where id=original.id;
  end if;

  if p_action in ('sale','revise') then
    channel_name:=p_values->>'channel';
    discount_amount:=(p_values->>'discount')::bigint;
    paid:=(p_values->>'paid')::bigint;
    if jsonb_typeof(p_values->'lines') is distinct from 'array' or jsonb_array_length(p_values->'lines') not between 1 and 100
      or discount_amount is null or paid is null or channel_name is null or channel_name not in ('retail','wholesale')
      or method_name is null or method_name not in ('cash','upi') then raise invalid_parameter_value; end if;
    if (select count(distinct product_id) from jsonb_to_recordset(p_values->'lines') as x(product_id uuid))
      <>jsonb_array_length(p_values->'lines') then raise invalid_parameter_value; end if;
    for item in select * from jsonb_to_recordset(p_values->'lines') as x(product_id uuid,qty int,rate bigint,discount bigint) loop
      if item.qty is null or item.qty not between 1 and 1000000 or item.rate is null or item.rate not between 0 and 1000000000000
        or item.discount is null or item.discount not between 0 and item.qty*item.rate then raise invalid_parameter_value; end if;
      total:=total+item.qty*item.rate-item.discount;
      if total>1000000000000 then raise invalid_parameter_value; end if;
    end loop;
    if discount_amount not between 0 and total then raise invalid_parameter_value; end if;
    bill_net:=total-discount_amount;
    if p_values->'round'='true'::jsonb then bill_net:=round(bill_net::numeric/100)*100; end if;
    if paid not between 0 and bill_net or bill_net is distinct from (p_values->>'net')::bigint then raise invalid_parameter_value; end if;
    customer:=(p_values->>'customer')::uuid;
    if customer is null and p_values->>'name' is not null then
      phone_no:=regexp_replace(p_values->>'phone','[ ()-]','','g');
      if coalesce(phone_no,'') !~ '^[+]?[0-9]{7,15}$' or coalesce(length(btrim(p_values->>'name')),0) not between 1 and 120
        or coalesce(length(btrim(p_values->>'location')),0) not between 1 and 160 then raise invalid_parameter_value; end if;
      perform pg_advisory_xact_lock(hashtextextended(phone_no,33));
      if exists(select from public.accounts a join public.parties p on p.id=a.party_id where a.kind='customer' and p.phone=phone_no)
        then raise exception using errcode='PT409',message='Select existing customer'; end if;
      insert into public.parties(name,phone,location) values(btrim(p_values->>'name'),phone_no,btrim(p_values->>'location')) returning * into contact;
      insert into public.accounts(party_id,kind) values(contact.id,'customer') returning id into customer;
    elsif customer is not null then
      select p.* into contact from public.accounts a join public.parties p on p.id=a.party_id
        where a.id=customer and a.kind='customer' and not p.archived for share;
      if not found then raise invalid_parameter_value; end if;
    elsif paid<bill_net or channel_name='wholesale' then raise invalid_parameter_value;
    end if;
    invoice:='INV-'||nextval('aparts_private.invoice_seq');
    insert into public.sales(id,number,customer_id,channel,status,sold_at,discount,rounding,net,snapshot,revises_id,command_id)
      values(result_id,invoice,customer,channel_name,'posted',now(),discount_amount,bill_net-total+discount_amount,bill_net,
        jsonb_build_object('name',contact.name,'phone',contact.phone,'location',contact.location,'paid',paid,'method',method_name),
        original.id,p_command);
    for item in select * from jsonb_to_recordset(p_values->'lines') as x(product_id uuid,qty int,rate bigint,discount bigint,level text) loop
      select * into strict product from public.products where id=item.product_id and not archived for update;
      select * into cost from public.costs where product_id=item.product_id for share;
      running:=running+item.qty*item.rate-item.discount;
      portion:=case when total=0 then 0 else round(discount_amount::numeric*running/total)-assigned end;
      assigned:=assigned+portion;
      line_net:=item.qty*item.rate-item.discount-portion;
      valuation:=case when total=discount_amount then 0 else round(bill_net::numeric*(running-assigned)/(total-discount_amount))-rounded end;
      rounded:=rounded+valuation;
      warning:=coalesce(cost.quality in ('known','estimated') and line_net<cost.avg_unit*item.qty,false);
      if warning and p_values->'acceptCost' is distinct from 'true'::jsonb
        then raise exception using errcode='PT409',message='Below cost'; end if;
      insert into public.sale_lines(sale_id,product_id,item_name,qty,rate,item_discount,bill_share,net,cost_snapshot,quality,warning_accepted,line_total)
        values(result_id,item.product_id,product.name,item.qty,item.rate,item.discount,portion,line_net,cost.avg_unit,coalesce(cost.quality,'unknown'),warning,valuation);
      seq:=seq+1;
      perform aparts_private.sale_stock(p_command,seq,item.product_id,-item.qty,'sale',result_id::text,item.level,p_values->'acceptNegative'='true'::jsonb);
    end loop;
    if paid>0 then
      insert into public.payments(account_id,sale_id,direction,method,amount,paid_at,command_id)
        values(customer,result_id,'in',method_name,paid,now(),p_command);
    end if;
    -- Only the outstanding portion opens a debt. The POS receipt stays on the invoice.
    if paid<bill_net then
      insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
        values(customer,today,'sale',bill_net-paid,result_id::text,p_command);
    end if;
  elsif p_action in ('return','manual') then
    units:=(p_values->>'qty')::int;
    condition_name:=p_values->>'condition';
    if units is null or units<=0 or condition_name is null or condition_name not in ('good','damaged')
      or method_name is null or method_name not in ('cash','upi') then raise invalid_parameter_value; end if;
    if p_action='return' then
      select * into strict line from public.sale_lines where id=(p_values->>'line')::uuid and sale_id=original.id;
      select coalesce(sum(qty),0) into returned from public.return_lines where sale_line_id=line.id;
      if units>line.qty-returned or returned is distinct from (p_values->>'returned')::int
        or balance is distinct from (p_values->>'balance')::bigint then
        raise exception using errcode='PT409',message='Refresh invoice'; end if;
      valuation:=round(line.line_total::numeric*(returned+units)/line.qty)-round(line.line_total::numeric*returned/line.qty);
      applied:=least(balance,valuation);
      customer:=original.customer_id;
    else
      line.product_id:=(p_values->>'product')::uuid;
      valuation:=(p_values->>'amount')::bigint;
      if valuation is null or valuation not between 0 and 1000000000000 then raise invalid_parameter_value; end if;
    end if;
    if p_action='return' and p_values->>'replacement' is not null then
      select * into strict product from public.products where id=(p_values->>'replacement')::uuid and not archived for update;
      exchange_value:=(p_values->>'rate')::bigint;
      if exchange_value is null or exchange_value not between 0 and 1000000000000 then raise invalid_parameter_value; end if;
      select * into cost from public.costs where product_id=product.id for share;
      warning:=coalesce(cost.quality in ('known','estimated') and exchange_value<cost.avg_unit,false);
      if warning and p_values->'acceptCost' is distinct from 'true'::jsonb
        then raise exception using errcode='PT409',message='Below cost'; end if;
      exchange_value:=exchange_value*units;
      if exchange_value>1000000000000 then raise invalid_parameter_value; end if;
      applied:=least(balance,greatest(valuation-exchange_value,0));
      difference:=greatest(exchange_value-valuation,0);
      replacement:=gen_random_uuid();
      insert into public.sales(id,number,customer_id,channel,status,sold_at,discount,rounding,net,snapshot,command_id)
        values(replacement,'INV-'||nextval('aparts_private.invoice_seq'),customer,original.channel,'posted',now(),0,0,exchange_value,
          original.snapshot||jsonb_build_object('paid',exchange_value,'method',method_name,'exchange',exchange_value-difference,
            'original',original.number),p_command);
      insert into public.sale_lines(sale_id,product_id,item_name,qty,rate,item_discount,bill_share,net,cost_snapshot,quality,warning_accepted,line_total)
        values(replacement,product.id,product.name,units,exchange_value/units,0,0,exchange_value,cost.avg_unit,
          coalesce(cost.quality,'unknown'),warning,exchange_value);
      if difference>0 then
        insert into public.payments(account_id,sale_id,direction,method,amount,paid_at,command_id)
          values(customer,replacement,'in',method_name,difference,now(),p_command);
      end if;
    end if;
    refund:=greatest(valuation-applied-exchange_value,0);
    insert into public.returns(id,sale_id,account_id,reason,resolution,amount,command_id,manual_review,credit_applied,replacement_id)
      values(result_id,original.id,customer,reason_text,case when replacement is not null then 'exchange' when applied=0 then 'refund' when refund=0 then 'credit' else 'mixed' end,
        valuation,p_command,p_action='manual',applied,replacement);
    insert into public.return_lines(return_id,sale_line_id,product_id,qty,net,condition)
      values(result_id,line.id,line.product_id,units,valuation,condition_name);
    if condition_name='good' then
      perform aparts_private.sale_stock(p_command,1,line.product_id,units,'sale_return',result_id::text,p_values->>'level',false);
    else
      insert into public.damage_cases(product_id,return_line_id,qty,reason,state)
        select product_id,id,qty,reason_text,'quarantined' from public.return_lines where return_id=result_id;
    end if;
    if replacement is not null then
      perform aparts_private.sale_stock(p_command,2,product.id,-units,'exchange',replacement::text,p_values->>'replacementLevel',false);
    end if;
    if applied>0 then
      insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
        values(customer,today,'sale_return',-applied,result_id::text,p_command) returning id into credit;
      insert into public.allocations(credit_id,debt_id,amount,command_id) values(credit,debt.id,applied,p_command);
    end if;
    if refund>0 then
      insert into public.payments(account_id,return_id,direction,method,amount,paid_at,command_id)
        values(customer,result_id,'out',method_name,refund,now(),p_command);
    end if;
  end if;
  insert into public.audit_log(actor_id,command_id,entity,entity_id,after_data,reason)
    values(actor,p_command,'sale.'||p_action,result_id,p_values,coalesce(reason_text,'Posted sale'));
  return result_id;
end $$;
revoke all on function public.post_cloud_sale(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.post_cloud_sale(uuid,uuid,text,jsonb) to authenticated;
commit;
