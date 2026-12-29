-- Phase 34. POS payments have already been deducted from the sale debt.
begin;
alter table public.payments add column if not exists upi_ref text;
create unique index if not exists customer_upi_reference on public.payments(upi_ref) where direction='in' and upi_ref is not null;
alter table public.accounts add column if not exists contact_version integer not null default 1;
create unique index if not exists customer_opening_once on public.ledger(account_id) where kind='customer_opening';
create index if not exists customer_ledger_order on public.ledger(account_id,effective_date,created_at,id);

-- Reference documents before the cut-off never create sales, debt or stock.
create table if not exists public.customer_history (
  id uuid primary key references public.commands(id),
  account_id uuid not null references public.accounts(id),
  bill_date date not null,
  bill_ref text not null,
  amount bigint not null check(amount>0),
  unique(account_id,bill_date,bill_ref)
);
alter table public.customer_history enable row level security;
revoke all on public.customer_history from public,anon,authenticated;

create or replace function public.cloud_customer_book(p_account uuid default null,p_offset integer default 0,
  p_collections boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if aparts_private.active_role() is distinct from 'owner' then raise insufficient_privilege; end if;
  if p_collections then
    select coalesce(jsonb_agg(t),'[]') into result from (
      select l.id,l.account_id,p.name,p.phone,l.created_at,l.effective_date,-l.delta as amount,m.method,m.upi_ref,
        (select jsonb_agg(jsonb_build_object('label',coalesce(s.number,'Opening balance'),'amount',x.amount)
          order by d.effective_date,d.created_at,d.id) from public.allocations x join public.ledger d on d.id=x.debt_id
          left join public.sales s on s.id::text=d.source_ref and d.kind='sale' where x.credit_id=l.id) as splits
      from public.ledger l join public.accounts a on a.id=l.account_id join public.parties p on p.id=a.party_id
        join public.payments m on m.command_id=l.command_id and m.account_id=l.account_id
      where a.kind='customer' and l.kind='customer_receipt'
      order by l.created_at desc,l.id desc limit 100 offset greatest(p_offset,0)
    ) t;
    return result;
  end if;
  if p_account is null then
    select coalesce(jsonb_agg(t),'[]') into result from (
      select a.id,p.name,p.location,p.phone,p.archived,
        (select coalesce(sum(delta),0) from public.ledger where account_id=a.id) as balance
      from public.accounts a join public.parties p on p.id=a.party_id where a.kind='customer'
      order by a.id limit 100 offset greatest(p_offset,0)
    ) t;
    return result;
  end if;
  select jsonb_build_object('id',a.id,'name',p.name,'phone',p.phone,'location',p.location,'notes',p.notes,
    'archived',p.archived,'version',a.contact_version,'today',(now() at time zone 'Asia/Kolkata')::date,
    'entries',coalesce((select jsonb_agg(t order by t.effective_date,t.created_at,t.id) from (
      select l.id,l.effective_date,l.created_at,l.kind,l.delta,l.source_ref,s.number,m.method,m.upi_ref,
        sum(l.delta) over(order by l.effective_date,l.created_at,l.id) as running,
        case when l.delta>0 then l.delta-(select coalesce(sum(amount),0) from public.allocations where debt_id=l.id) else 0 end as remaining,
        (select jsonb_agg(jsonb_build_object('label',coalesce(b.number,'Opening balance'),'amount',x.amount)
          order by d.effective_date,d.created_at,d.id) from public.allocations x join public.ledger d on d.id=x.debt_id
          left join public.sales b on b.id::text=d.source_ref and d.kind='sale' where x.credit_id=l.id) as splits
      from public.ledger l
      left join public.sales s on s.id::text=l.source_ref and l.kind in ('sale','sale_reversal')
      left join public.payments m on m.command_id=l.command_id and l.kind='customer_receipt'
      where l.account_id=a.id
    ) t),'[]'),
    'invoices',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'number',s.number,'date',(s.sold_at at time zone 'Asia/Kolkata')::date,
      'status',s.status,'net',s.net,'paid',s.snapshot->'paid') order by s.sold_at desc,s.id)
      from public.sales s where s.customer_id=a.id),'[]'),
    'history',coalesce((select jsonb_agg(h order by h.bill_date desc,h.id) from public.customer_history h where h.account_id=a.id),'[]'))
    into result from public.accounts a join public.parties p on p.id=a.party_id where a.id=p_account and a.kind='customer';
  if not found then raise invalid_parameter_value; end if;
  return result;
end $$;

create or replace function public.post_cloud_customer(p_command uuid,p_device uuid,p_action text,p_values jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  prior public.commands%rowtype;
  account uuid:=(p_values->>'account')::uuid;
  contact public.parties%rowtype;
  version_no int;
  title text;
  phone_no text;
  place text;
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  dated date;
  ref text;
  amount_in bigint;
  target uuid;
  debt record;
  credit uuid;
  receipt uuid;
  balance bigint;
  left_to_apply bigint;
  portion bigint;
  splits jsonb:='[]';
begin
  perform 1 from public.profiles where id=actor and active and role='owner' for share;
  if not found then raise insufficient_privilege; end if;
  if p_command is null or p_device is null or p_action is null or jsonb_typeof(p_values) is distinct from 'object'
    or p_action not in ('create','edit','archive','restore','opening','history','collect') then raise invalid_parameter_value; end if;
  insert into public.devices(id,actor_id,label) values(p_device,actor,'Web browser') on conflict(id) do nothing;
  update public.devices set last_seen=now() where id=p_device and actor_id=actor and revoked_at is null;
  if not found then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_command::text,0));
  select * into prior from public.commands where id=p_command;
  if found then
    if prior.actor_id<>actor or prior.device_id<>p_device or prior.operation<>'customer.'||p_action
      or prior.payload_fingerprint<>p_values::text then raise invalid_parameter_value; end if;
    return (prior.result->>'id')::uuid;
  end if;

  if p_action='create' then
    account:=gen_random_uuid();
  else
    select contact_version into version_no from public.accounts where id=account and kind='customer' for no key update;
    if not found then raise invalid_parameter_value; end if;
    select p.* into strict contact from public.parties p join public.accounts a on a.party_id=p.id
      where a.id=account for update of p;
    if (p_action<>'collect' and contact.archived<>(p_action='restore')) or version_no is distinct from (p_values->>'version')::int
      then raise exception using errcode='PT409',message='Refresh customer'; end if;
    if p_action in ('edit','archive','restore') and exists(select from public.accounts where party_id=contact.id and id<>account)
      then raise exception using errcode='PT409',message='Shared contact requires review'; end if;
    -- Serialize with sales returns and corrections before computing open debt.
    perform id from public.ledger where account_id=account and delta>0 order by id for update;
    select coalesce(sum(delta),0) into balance from public.ledger where account_id=account;
  end if;
  insert into public.commands(id,actor_id,device_id,operation,payload_fingerprint,device_time,result)
    values(p_command,actor,p_device,'customer.'||p_action,p_values::text,now(),jsonb_build_object('id',account));

  if p_action in ('create','edit') then
    title:=btrim(regexp_replace(p_values->>'name','[[:space:]]+',' ','g'));
    place:=btrim(regexp_replace(p_values->>'location','[[:space:]]+',' ','g'));
    phone_no:=regexp_replace(p_values->>'phone','[ ()-]','','g');
    if coalesce(length(title),0) not between 1 and 120 or coalesce(length(place),0) not between 1 and 160
      or coalesce(phone_no,'') !~ '^[+]?[0-9]{7,15}$' or length(p_values->>'notes')>500 then raise invalid_parameter_value; end if;
    perform pg_advisory_xact_lock(hashtextextended(phone_no,33));
    if exists(select from public.accounts a join public.parties p on p.id=a.party_id where a.kind='customer'
      and p.phone=phone_no and a.id<>account) then raise unique_violation; end if;
    if p_action='create' then
      insert into public.parties(name,phone,location,notes) values(title,phone_no,place,p_values->>'notes') returning id into contact.id;
      insert into public.accounts(id,party_id,kind) values(account,contact.id,'customer');
    else
      update public.parties set name=title,phone=phone_no,location=place,notes=p_values->>'notes' where id=contact.id;
    end if;
  elsif p_action in ('archive','restore') then
    update public.parties set archived=(p_action='archive') where id=contact.id;
  else
    amount_in:=(p_values->>'amount')::bigint;
    if amount_in is null or amount_in not between 1 and 1000000000000 then raise invalid_parameter_value; end if;
    if p_action in ('opening','history') then
      dated:=(p_values->>'date')::date;
      if dated is null or not isfinite(dated) or dated>today then raise invalid_parameter_value; end if;
      if p_action='opening' then
        if exists(select from public.sales where customer_id=account and (sold_at at time zone 'Asia/Kolkata')::date<=dated)
          then raise exception using errcode='PT409',message='Choose a date before the first cloud invoice'; end if;
        insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
          values(account,dated,'customer_opening',amount_in,account::text,p_command);
      else
        ref:=upper(btrim(p_values->>'ref'));
        if coalesce(length(ref),0) not between 1 and 80 or not exists(select from public.ledger
          where account_id=account and kind='customer_opening' and effective_date>=dated) then raise invalid_parameter_value; end if;
        insert into public.customer_history(id,account_id,bill_date,bill_ref,amount) values(p_command,account,dated,ref,amount_in);
      end if;
    else
      target:=(p_values->>'target')::uuid;
      if balance is distinct from (p_values->>'balance')::bigint then raise exception using errcode='PT409',message='Refresh balance'; end if;
      if amount_in>balance or coalesce(p_values->>'method','') not in ('cash','upi') then raise invalid_parameter_value; end if;
      ref:=nullif(upper(btrim(p_values->>'upi_ref')),'');
      if ref is not null and (p_values->>'method'<>'upi' or length(ref)>80) then raise invalid_parameter_value; end if;
      insert into public.payments(account_id,direction,method,amount,paid_at,command_id,upi_ref)
        values(account,'in',p_values->>'method',amount_in,now(),p_command,ref) returning id into receipt;
      insert into public.ledger(account_id,effective_date,kind,delta,source_ref,command_id)
        values(account,today,'customer_receipt',-amount_in,receipt::text,p_command) returning id into credit;
      left_to_apply:=amount_in;
      for debt in select l.id,l.delta-(select coalesce(sum(amount),0) from public.allocations where debt_id=l.id) as remaining
        from public.ledger l where l.account_id=account and l.delta>0 and l.kind in ('customer_opening','sale')
        and (target is null or l.id=target) order by l.effective_date,l.created_at,l.id loop
        portion:=least(left_to_apply,debt.remaining);
        if portion>0 then
          insert into public.allocations(credit_id,debt_id,amount,command_id) values(credit,debt.id,portion,p_command);
          splits:=splits||jsonb_build_array(jsonb_build_object('id',debt.id,'amount',portion));
          left_to_apply:=left_to_apply-portion;
        end if;
        exit when left_to_apply=0;
      end loop;
      if left_to_apply<>0 then raise invalid_parameter_value; end if;
      if splits is distinct from p_values->'splits' then raise exception using errcode='PT409',message='Review updated allocation'; end if;
    end if;
  end if;
  if p_action<>'create' then update public.accounts set contact_version=contact_version+1 where id=account; end if;
  insert into public.audit_log(actor_id,command_id,entity,entity_id,after_data,reason)
    values(actor,p_command,'customer.'||p_action,account,p_values,'Customer account');
  return account;
end $$;
revoke all on function public.cloud_customer_book(uuid,integer,boolean), public.post_cloud_customer(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.cloud_customer_book(uuid,integer,boolean), public.post_cloud_customer(uuid,uuid,text,jsonb) to authenticated;
commit;
