-- NetDesk: BSNL fault orders (ZSmart system OSS_OFM) come in as complaints.
-- Run once, after 0008_provision_admin_devices.sql.

alter table jobs add column if not exists bsnl_fault_type text;   -- e.g. No internet, Completely Out of Order

-- p_orders: JSON array of objects with
--   order_no, kind (provision | fault), landline, name, mobile, address, exchange_code,
--   task, summary, fault_type, cfs, task_order_no, workorder_no, priority,
--   bsnl_status, ordered_at, deadline, lat, lng
-- Sorting: fault → complaint; provision new connection → installation (also shown
-- under Provision); every other provision order → provision.
-- p_kinds: the ZSmart lists that were read in full (with p_complete), so only
-- their missing orders are marked closed.
-- Fault orders: the fault type (e.g. "No internet") is kept on the job, and
-- becomes the complaint type when Settings has a complaint type of that name.
create or replace function import_bsnl_orders(p_orders jsonb, p_complete boolean default false, p_kinds text[] default '{provision}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o jsonb;
  v_no text;
  v_kind text;
  v_job jobs;
  v_customer customers;
  v_landline text;
  v_mobile text;
  v_area uuid;
  v_lat double precision;
  v_lng double precision;
  v_type job_type;
  v_issue uuid;
  v_seen text[] := '{}';
  v_created jsonb := '[]';
  v_updated int := 0;
  v_closed int := 0;
  v_customers int := 0;
  v_skipped jsonb := '[]';
begin
  if not is_office() then raise exception 'Only office staff can import BSNL orders.'; end if;
  if jsonb_typeof(p_orders) is distinct from 'array' then raise exception 'No BSNL orders to import.'; end if;

  for o in select * from jsonb_array_elements(p_orders) loop
    v_no := nullif(trim(o->>'order_no'), '');
    continue when v_no is null;
    v_seen := v_seen || v_no;
    v_kind := case when o->>'kind' = 'fault' then 'fault' else 'provision' end;

    begin
      select * into v_job from jobs where bsnl_order_no = v_no for update;
      if found then
        update jobs set
          bsnl_status = coalesce(nullif(o->>'bsnl_status', ''), bsnl_status),
          bsnl_deadline = coalesce((o->>'deadline')::timestamptz, bsnl_deadline),
          bsnl_name = coalesce(nullif(trim(o->>'name'), ''), bsnl_name),
          bsnl_contact = coalesce(nullif(trim(o->>'mobile'), ''), bsnl_contact),
          bsnl_address = coalesce(nullif(trim(o->>'address'), ''), bsnl_address),
          bsnl_cfs = coalesce(nullif(trim(o->>'cfs'), ''), bsnl_cfs),
          bsnl_task_order_no = coalesce(nullif(trim(o->>'task_order_no'), ''), bsnl_task_order_no),
          bsnl_workorder_no = coalesce(nullif(trim(o->>'workorder_no'), ''), bsnl_workorder_no),
          bsnl_priority = coalesce(nullif(trim(o->>'priority'), ''), bsnl_priority),
          bsnl_fault_type = coalesce(nullif(trim(o->>'fault_type'), ''), bsnl_fault_type),
          bsnl_synced_at = now(),
          bsnl_closed_at = null
        where id = v_job.id;
        v_updated := v_updated + 1;
        continue;
      end if;

      v_landline := regexp_replace(coalesce(o->>'landline', ''), '\D', '', 'g');
      v_customer := null;
      if v_landline <> '' then
        select * into v_customer from customers where landline_id = v_landline;
      end if;

      if v_customer.id is null then
        v_mobile := right(regexp_replace(coalesce(o->>'mobile', ''), '\D', '', 'g'), 10);
        if length(v_mobile) <> 10 then
          v_skipped := v_skipped || jsonb_build_object('order_no', v_no, 'reason', 'No mobile number in BSNL.');
          continue;
        end if;
        select id into v_area from areas where exchange_code = upper(trim(coalesce(o->>'exchange_code', '')));
        v_lat := nullif(o->>'lat', '')::double precision;
        v_lng := nullif(o->>'lng', '')::double precision;
        if v_lat is null or v_lng is null or v_lat not between 7 and 14 or v_lng not between 73 and 78 then
          v_lat := null; v_lng := null;
        end if;
        insert into customers (landline_id, name, phone, address, area_id, lat, lng)
        values (nullif(v_landline, ''), nullif(trim(o->>'name'), ''), v_mobile,
                nullif(trim(o->>'address'), ''), v_area, v_lat, v_lng)
        returning * into v_customer;
        v_customers := v_customers + 1;
      end if;

      v_type := case
        when v_kind = 'fault' then 'complaint'
        when coalesce(o->>'task', '') ~* 'new connection' then 'installation'
        else 'provision'
      end;

      v_issue := null;
      if v_type = 'complaint' and nullif(trim(o->>'fault_type'), '') is not null then
        select id into v_issue from issue_types where lower(name) = lower(trim(o->>'fault_type')) limit 1;
      end if;

      insert into jobs (
        job_no, type, status, customer_id, plan_id, issue_type_id, bsnl_fault_type, description, created_by, visit_date,
        bsnl_order_no, bsnl_kind, bsnl_task, bsnl_status, bsnl_ordered_at, bsnl_deadline,
        bsnl_name, bsnl_contact, bsnl_address, bsnl_cfs, bsnl_task_order_no, bsnl_workorder_no,
        bsnl_priority, bsnl_synced_at
      ) values (
        v_no, v_type, 'open', v_customer.id,
        case when v_type = 'installation' then v_customer.plan_id end,
        v_issue, nullif(trim(o->>'fault_type'), ''),
        coalesce(nullif(trim(o->>'summary'), ''), nullif(trim(o->>'task'), ''), 'BSNL order'),
        auth.uid(), ist_today(),
        v_no, v_kind, nullif(trim(o->>'task'), ''), nullif(o->>'bsnl_status', ''),
        (o->>'ordered_at')::timestamptz, (o->>'deadline')::timestamptz,
        nullif(trim(o->>'name'), ''), nullif(trim(o->>'mobile'), ''), nullif(trim(o->>'address'), ''),
        nullif(trim(o->>'cfs'), ''), nullif(trim(o->>'task_order_no'), ''), nullif(trim(o->>'workorder_no'), ''),
        nullif(trim(o->>'priority'), ''), now()
      ) returning * into v_job;
      v_created := v_created || jsonb_build_object('id', v_job.id, 'job_no', v_job.job_no, 'order_no', v_no);
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('order_no', v_no, 'reason', sqlerrm);
    end;
  end loop;

  -- Only orders from the lists that were read can be marked closed.
  if p_complete then
    update jobs set bsnl_status = 'CLOSED', bsnl_closed_at = now()
    where bsnl_order_no is not null and bsnl_status is distinct from 'CLOSED'
      and coalesce(bsnl_kind, 'provision') = any (p_kinds)
      and not (bsnl_order_no = any (v_seen));
    get diagnostics v_closed = row_count;
  end if;

  return jsonb_build_object(
    'created', v_created, 'updated', v_updated, 'closed', v_closed,
    'customers', v_customers, 'skipped', v_skipped
  );
end $$;

