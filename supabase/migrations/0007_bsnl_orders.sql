-- NetDesk: jobs brought in from the BSNL ZSmart portal (List Monitor).
-- Run once, after 0006_customer_area_optional.sql.
--
-- Office staff click "Refresh from BSNL" on the Jobs page. The NetDesk BSNL
-- browser extension reads the pending orders from the ZSmart tab the staff
-- member is logged in to, and the app sends them to import_bsnl_orders().

alter table jobs
  add column bsnl_order_no text unique,          -- Request No., e.g. BFCNC211226010064
  add column bsnl_task text,                     -- Task type, e.g. Outdoor New connection
  add column bsnl_status text,                   -- NEW (Prepare), PROCESSING (In Progress) or CLOSED
  add column bsnl_ordered_at timestamptz,        -- Order create date in ZSmart
  add column bsnl_deadline timestamptz,          -- ZSmart deadline
  add column bsnl_name text,                     -- Customer details as BSNL has them on the order
  add column bsnl_contact text,
  add column bsnl_address text,
  add column bsnl_synced_at timestamptz,         -- Last refresh that saw the order pending
  add column bsnl_closed_at timestamptz;         -- First refresh that no longer saw it pending

-- Imports BSNL orders. p_orders is a JSON array of objects with:
--   order_no, landline, name, mobile, address, exchange_code, task,
--   bsnl_status, ordered_at, deadline, lat, lng
-- New orders become jobs (new connections → installations, everything else →
-- complaints), unassigned, with today's visit date. A BSNL job's number is the
-- BSNL Request No.; only jobs created in NetDesk use the CMP-/INS-/ENQ- series. Orders already imported
-- are updated. A landline that isn't a customer yet becomes a new customer
-- from the BSNL details; existing customers are never changed.
-- With p_complete (the refresh read every pending order), imported orders
-- that are no longer pending in BSNL are marked CLOSED. NetDesk job status is
-- left to office staff.
create or replace function import_bsnl_orders(p_orders jsonb, p_complete boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o jsonb;
  v_no text;
  v_job jobs;
  v_customer customers;
  v_landline text;
  v_mobile text;
  v_area uuid;
  v_lat double precision;
  v_lng double precision;
  v_type job_type;
  v_job_no text;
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

    begin
      select * into v_job from jobs where bsnl_order_no = v_no for update;
      if found then
        update jobs set
          bsnl_status = coalesce(nullif(o->>'bsnl_status', ''), bsnl_status),
          bsnl_deadline = coalesce((o->>'deadline')::timestamptz, bsnl_deadline),
          bsnl_name = coalesce(nullif(trim(o->>'name'), ''), bsnl_name),
          bsnl_contact = coalesce(nullif(trim(o->>'mobile'), ''), bsnl_contact),
          bsnl_address = coalesce(nullif(trim(o->>'address'), ''), bsnl_address),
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
        -- ZSmart sends 0 when it has no location; keep only points around Kerala.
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

      v_type := case when coalesce(o->>'task', '') ~* 'new connection' then 'installation' else 'complaint' end;
      v_job_no := v_no;

      insert into jobs (
        job_no, type, status, customer_id, plan_id, description, created_by, visit_date,
        bsnl_order_no, bsnl_task, bsnl_status, bsnl_ordered_at, bsnl_deadline,
        bsnl_name, bsnl_contact, bsnl_address, bsnl_synced_at
      ) values (
        v_job_no, v_type, 'open', v_customer.id,
        case when v_type = 'installation' then v_customer.plan_id end,
        coalesce(nullif(trim(o->>'task'), ''), 'BSNL order'), auth.uid(), ist_today(),
        v_no, nullif(trim(o->>'task'), ''), nullif(o->>'bsnl_status', ''),
        (o->>'ordered_at')::timestamptz, (o->>'deadline')::timestamptz,
        nullif(trim(o->>'name'), ''), nullif(trim(o->>'mobile'), ''), nullif(trim(o->>'address'), ''), now()
      ) returning * into v_job;
      v_created := v_created || jsonb_build_object('id', v_job.id, 'job_no', v_job.job_no, 'order_no', v_no);
    exception when others then
      v_skipped := v_skipped || jsonb_build_object('order_no', v_no, 'reason', sqlerrm);
    end;
  end loop;

  if p_complete then
    update jobs set bsnl_status = 'CLOSED', bsnl_closed_at = now()
    where bsnl_order_no is not null and bsnl_status is distinct from 'CLOSED' and not (bsnl_order_no = any (v_seen));
    get diagnostics v_closed = row_count;
  end if;

  return jsonb_build_object(
    'created', v_created, 'updated', v_updated, 'closed', v_closed,
    'customers', v_customers, 'skipped', v_skipped
  );
end $$;

revoke execute on function import_bsnl_orders(jsonb, boolean) from public, anon;
grant execute on function import_bsnl_orders(jsonb, boolean) to authenticated, service_role;
