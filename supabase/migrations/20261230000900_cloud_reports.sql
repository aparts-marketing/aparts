-- Phase 35. No business writes. All date boundaries use shop time.
begin;
create index if not exists commands_report_order on public.commands(created_at desc,id desc);
create index if not exists audit_by_command on public.audit_log(command_id);
create index if not exists payments_by_time on public.payments(paid_at);
create index if not exists sales_by_time on public.sales(sold_at);
create index if not exists returns_by_time on public.returns(created_at);

create or replace function public.cloud_report(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  staff text:=aparts_private.active_role();
  first_at timestamptz:=p_start::timestamp at time zone 'Asia/Kolkata';
  until_at timestamptz:=(p_end+1)::timestamp at time zone 'Asia/Kolkata';
  stock jsonb;
  trading jsonb;
  flows jsonb;
  buying jsonb;
  balances jsonb;
begin
  if staff is null or staff not in ('owner','admin') then raise insufficient_privilege; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_start>p_end then raise invalid_parameter_value; end if;

  select jsonb_build_object('products',count(*),
    'low',count(*) filter(where i.qty between 0 and coalesce(i.low_limit,0) or i.level in ('Low','Very Low','Out of Stock')),
    'negative',count(*) filter(where i.qty<0),
    'unknown',count(*) filter(where i.qty is null and i.level is null),
    'damaged',(select coalesce(sum(qty),0) from public.damage_cases)-(select coalesce(sum(qty),0) from public.damage_actions))
    into stock from public.products p left join public.inventory i on i.product_id=p.id where not p.archived;
  if staff='admin' then return jsonb_build_object('stock',stock); end if;

  -- Each original sale, reversal and return belongs to its own posting day.
  -- An exchange also posts a replacement invoice. Count that sale only once.
  with events as (
    select s.id,s.sold_at as ts,'bill' as kind,s.net as amount from public.sales s
      where s.sold_at>=first_at and s.sold_at<until_at
    union all
    select s.id,a.created_at,'reversal',-s.net from public.audit_log a
      join public.sales s on s.id=(a.after_data->>'sale')::uuid
      where a.entity in ('sale.cancel','sale.revise') and a.created_at>=first_at and a.created_at<until_at
    union all
    select r.id,r.created_at,'return',-r.amount from public.returns r
      where r.created_at>=first_at and r.created_at<until_at
  ), costs as (
    select l.cost_snapshot,l.quality,l.qty*case when e.kind='bill' then 1 else -1 end as units
      from events e join public.sale_lines l on l.sale_id=e.id where e.kind<>'return'
    union all
    select l.cost_snapshot,l.quality,-r.qty from events e join public.return_lines r on r.return_id=e.id
      left join public.sale_lines l on l.id=r.sale_line_id where e.kind='return'
  ), daily as (
    select (ts at time zone 'Asia/Kolkata')::date as day,sum(amount) as net from events group by 1
  )
  select jsonb_build_object('bills',count(*) filter(where kind='bill'),
    'gross',coalesce(sum(amount) filter(where kind='bill'),0),
    'reversals',-coalesce(sum(amount) filter(where kind='reversal'),0),
    'returns',-coalesce(sum(amount) filter(where kind='return'),0),
    'net',coalesce(sum(amount),0),
    'profit',case when not exists(select from costs where cost_snapshot is null or quality='unknown')
      then coalesce(sum(amount),0)-coalesce((select round(sum(cost_snapshot*units)) from costs),0) end,
    'estimated',exists(select from costs where quality='estimated'),
    'daily',coalesce((select jsonb_agg(d order by d.day desc) from daily d),'[]'))
    into trading from events;

  select jsonb_build_object(
    'checkout',coalesce(sum(m.amount) filter(where m.direction='in' and m.sale_id is not null),0),
    'collections',coalesce(sum(m.amount) filter(where c.operation='customer.collect'),0),
    'refunds',coalesce(sum(m.amount) filter(where m.direction='out' and m.return_id is not null),0),
    'reversed',coalesce(sum(m.amount) filter(where m.direction='out' and m.sale_id is not null),0),
    'supplier',coalesce(sum(m.amount) filter(where a.kind='supplier' and m.direction='out'),0),
    'carrier',coalesce(sum(m.amount) filter(where a.kind='carrier' and m.direction='out'),0),
    'cash',coalesce(sum(case when m.direction='in' then m.amount else -m.amount end) filter(where m.method='cash'),0),
    'upi',coalesce(sum(case when m.direction='in' then m.amount else -m.amount end) filter(where m.method='upi'),0))
    into flows from public.payments m join public.commands c on c.id=m.command_id
    left join public.accounts a on a.id=m.account_id where m.paid_at>=first_at and m.paid_at<until_at;

  select jsonb_build_object('bills',count(*),'goods',coalesce(sum(p.items_total),0),
    'freight',coalesce(sum((select sum(amount) from public.freight where purchase_id=p.id)),0),
    'received',(select coalesce(sum(qty),0) from public.receipts where received_at>=first_at and received_at<until_at))
    into buying from public.purchases p where p.bill_date between p_start and p_end;
  select jsonb_build_object('customer',coalesce(sum(l.delta) filter(where a.kind='customer'),0),
    'supplier',coalesce(sum(l.delta) filter(where a.kind='supplier'),0),
    'carrier',coalesce(sum(l.delta) filter(where a.kind='carrier'),0))
    into balances from public.ledger l join public.accounts a on a.id=l.account_id;
  return jsonb_build_object('stock',stock,'sales',trading,'payments',flows,'purchases',buying,'balances',balances);
end $$;

-- Return only allow-listed fields. Never expose command payloads, notes or contact details.
create or replace function public.cloud_events(p_start date,p_end date,p_activity boolean,
  p_group text default '',p_before timestamptz default null,p_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare response jsonb;
begin
  if aparts_private.active_role() is distinct from 'owner' then raise insufficient_privilege; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_start>p_end or p_activity is null or (p_before is null)<>(p_id is null) then raise invalid_parameter_value; end if;
  with page as (
    select c.id,c.created_at,c.actor_id,c.operation,c.result->>'id' as ref
    from public.commands c
    where c.created_at>=p_start::timestamp at time zone 'Asia/Kolkata'
      and c.created_at<(p_end+1)::timestamp at time zone 'Asia/Kolkata'
      and (p_before is null or (c.created_at,c.id)<(p_before,p_id))
      and (p_group='' or split_part(c.operation,'.',1)=p_group)
      and (case when p_activity then exists(select from public.audit_log where command_id=c.id)
        else c.operation in ('sale.sale','sale.cancel','sale.revise','sale.return','sale.manual',
          'customer.collect','purchase.bill','purchase.pay') end)
    order by c.created_at desc,c.id desc limit 31
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'at',c.created_at,'actor',u.display_name,
    'operation',c.operation,'ref',c.ref,'invoice',s.number,'sale_id',s.id,
    'bill',b.bill_ref,'purchase_id',b.id,'sku',p.sku,'party',a.kind,
    'value',case when not p_activity then coalesce(r.amount,s.net,b.items_total+
      coalesce((select sum(amount) from public.freight where purchase_id=b.id),0),m.amount) end,
    'exchange',r.replacement_id is not null,
    'payments',case when not p_activity then (select jsonb_agg(jsonb_build_object('method',x.method,
      'direction',x.direction,'amount',x.amount) order by x.direction desc,x.id)
      from public.payments x where x.command_id=c.id) end)
    order by c.created_at desc,c.id desc),'[]') into response
  from page c join public.profiles u on u.id=c.actor_id
  left join public.returns r on r.command_id=c.id
  left join public.sales s on s.id::text=case when c.operation in ('sale.sale','sale.cancel','sale.revise') then c.ref else r.sale_id::text end
  left join public.receipts rec on rec.id::text=c.ref and c.operation='purchase.receive'
  left join public.purchase_lines pl on pl.id=rec.line_id
  left join public.purchases b on b.id::text=case when c.operation='purchase.bill' then c.ref else pl.purchase_id::text end
  left join public.products p on p.id::text=c.ref and split_part(c.operation,'.',1) in ('product','stock','catalog')
  left join lateral (select amount,account_id from public.payments where command_id=c.id
    order by direction,id limit 1) m on true
  left join public.accounts a on a.id=m.account_id;
  return response;
end $$;
revoke all on function public.cloud_report(date,date),public.cloud_events(date,date,boolean,text,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.cloud_report(date,date),public.cloud_events(date,date,boolean,text,timestamptz,uuid) to authenticated;
commit;
