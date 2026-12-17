-- NetDesk database: tables, security rules and server-side functions.
--
-- Run once in a new Supabase project: Dashboard → SQL Editor → New query,
-- paste this whole file, Run. Then run seed.sql.
--
-- How it's organised:
--   * Reading uses row level security (RLS): each role sees only what it should.
--   * Changing jobs, visits and attendance goes through the functions at the
--     end of this file (called with supabase.rpc). They check the rules, so a
--     rule can't be skipped by calling the database directly.
--   * Settings and customers are written directly, guarded by RLS and triggers.
--   * Dates ("today", attendance days) use India time (Asia/Kolkata).
--   * One device per user: each sign-in claims the account (claim_session);
--     an older device's session gets no data and the app signs it out.
--
-- Error messages raised here are shown to users as they are, so keep them short.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type staff_role as enum ('admin', 'office_staff', 'field_staff');
create type job_type as enum ('complaint', 'installation', 'enquiry');
create type job_status as enum ('open', 'assigned', 'in_progress', 'revisit', 'completed', 'cancelled');
create type item_unit as enum ('nos', 'm');
create type enquiry_note_kind as enum ('created', 'follow_up', 'closed', 'converted');
create type visit_outcome as enum ('completed', 'revisit');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A BSNL exchange area. Field staff start and end their day within range of it.
create table areas (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  exchange_lat double precision,
  exchange_lng double precision,
  range_km numeric(4, 1) not null default 5 check (range_km between 1 and 50),
  created_at timestamptz not null default now(),
  check ((exchange_lat is null) = (exchange_lng is null))
);
create unique index areas_name_key on areas (lower(trim(name)));

-- One row per sign-in account. id is the Supabase Auth user id.
create table staff (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  phone text not null unique check (phone ~ '^[0-9]{10}$'),
  email text unique,
  role staff_role not null,
  area_id uuid references areas (id) on delete restrict,
  is_active boolean not null default true,
  -- The latest signed-in session. Older sessions on other devices are cut off.
  active_session_id uuid,
  created_at timestamptz not null default now(),
  check (role <> 'field_staff' or area_id is not null)
);

create table plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index plans_name_key on plans (lower(trim(name)));

create table items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  unit item_unit not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index items_name_key on items (lower(trim(name)));

create table issue_types (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index issue_types_name_key on issue_types (lower(trim(name)));

create table customers (
  id uuid primary key default gen_random_uuid(),
  landline_id text unique,
  name text not null check (length(trim(name)) > 0),
  phone text check (phone ~ '^[0-9]{10}$'),
  address text not null check (length(trim(address)) > 0),
  area_id uuid not null references areas (id) on delete restrict,
  lat double precision,
  lng double precision,
  plan_id uuid references plans (id) on delete restrict,
  optical_power numeric(5, 1),
  optical_power_at timestamptz,
  created_by uuid references staff (id) on delete set null,
  created_at timestamptz not null default now(),
  check (landline_id is not null or phone is not null),
  check ((lat is null) = (lng is null))
);
create index customers_area_idx on customers (area_id);

-- Last number used per job type: CMP-1001, INS-1001, ENQ-1001…
create table job_counters (
  type job_type primary key,
  prefix text not null,
  last_no integer not null
);
insert into job_counters (type, prefix, last_no) values
  ('complaint', 'CMP', 1000),
  ('installation', 'INS', 1000),
  ('enquiry', 'ENQ', 1000);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  job_no text not null unique,
  type job_type not null,
  status job_status not null,
  customer_id uuid not null references customers (id) on delete restrict,
  issue_type_id uuid references issue_types (id) on delete restrict,
  plan_id uuid references plans (id) on delete restrict,
  description text not null default '',
  created_by uuid references staff (id) on delete set null,
  assigned_to uuid references staff (id) on delete set null,
  visit_date date,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  optical_power numeric(5, 1),
  items_edited_by uuid references staff (id) on delete set null,
  items_edited_at timestamptz,
  follow_up_date date,
  converted_to uuid references jobs (id) on delete set null,
  converted_from uuid references jobs (id) on delete set null
);
create index jobs_customer_idx on jobs (customer_id);
create index jobs_assigned_idx on jobs (assigned_to) where assigned_to is not null;
create index jobs_status_idx on jobs (type, status);

create table enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs (id) on delete cascade,
  kind enquiry_note_kind not null,
  note text not null,
  next_date date,
  by uuid references staff (id) on delete set null,
  at timestamptz not null default now()
);
create index enquiry_notes_job_idx on enquiry_notes (job_id);

-- One site visit: from Mark onsite to Finish work.
create table work_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs (id) on delete cascade,
  staff_id uuid not null references staff (id) on delete restrict,
  start_time timestamptz not null default now(),
  start_lat double precision not null,
  start_lng double precision not null,
  start_accuracy double precision not null,
  end_time timestamptz,
  end_lat double precision,
  end_lng double precision,
  end_accuracy double precision,
  outcome visit_outcome,
  note text
);
create index work_logs_job_idx on work_logs (job_id);
create index work_logs_staff_idx on work_logs (staff_id, start_time);
-- Only one visit in progress per job.
create unique index work_logs_one_open on work_logs (job_id) where end_time is null;

-- Total quantity of an item used on a job, across all its visits.
create table job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs (id) on delete cascade,
  item_id uuid not null references items (id) on delete restrict,
  quantity numeric(8, 1) not null check (quantity > 0),
  unique (job_id, item_id)
);

-- One working day per staff member. Office staff have no location.
create table attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff (id) on delete cascade,
  date date not null,
  online_at timestamptz not null default now(),
  online_lat double precision,
  online_lng double precision,
  online_accuracy double precision,
  offline_at timestamptz,
  offline_lat double precision,
  offline_lng double precision,
  offline_accuracy double precision,
  offline_by uuid references staff (id) on delete set null,
  -- When an admin entered the end time (offline_at is the time they chose).
  offline_set_at timestamptz,
  unique (staff_id, date)
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Today in India.
create function ist_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- The session id of the signed-in user's current sign-in.
create function my_session_id() returns uuid
language sql stable as $$ select nullif(auth.jwt() ->> 'session_id', '')::uuid $$;

-- The signed-in user's role, or null if they're not active staff or this is
-- an older session (they've since signed in on another device).
create function my_role() returns staff_role
language sql stable security definer set search_path = public as $$
  select role from staff
  where id = auth.uid() and is_active and active_session_id = my_session_id()
$$;

create function is_admin() returns boolean
language sql stable as $$ select coalesce(my_role() = 'admin', false) $$;

create function is_office() returns boolean
language sql stable as $$ select coalesce(my_role() in ('admin', 'office_staff'), false) $$;

create function is_staff() returns boolean
language sql stable as $$ select my_role() is not null $$;

-- Customers with a job assigned to the signed-in field staff member.
create function my_customer_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct customer_id from jobs where assigned_to = auth.uid()
$$;

-- Can the signed-in user see this job? Office and admin: all. Field staff:
-- their own jobs, and completed field jobs of their customers (history).
create function can_see_job(p_job_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when is_office() then exists (select 1 from jobs where id = p_job_id)
    when my_role() = 'field_staff' then exists (
      select 1 from jobs j where j.id = p_job_id and (
        j.assigned_to = auth.uid()
        or (j.type <> 'enquiry' and j.status = 'completed'
            and j.customer_id in (select my_customer_ids()))
      ))
    else false
  end
$$;

-- Distance in metres between two points.
create function distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- Is a GPS reading inside the staff member's area? The reading's accuracy
-- (up to 200 m) counts in their favour. Field staff aren't told the distance.
create function check_in_area(p_staff_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision)
returns void language plpgsql stable security definer set search_path = public as $$
declare a areas;
begin
  if p_lat is null or p_lng is null then raise exception 'Your location isn''t clear. Move to an open spot and try again.'; end if;
  select ar.* into a from staff s join areas ar on ar.id = s.area_id where s.id = p_staff_id;
  if a.id is null then raise exception 'You don''t have an area yet. Ask your admin.'; end if;
  if a.exchange_lat is null then raise exception 'The % exchange location isn''t set. Ask your admin.', a.name; end if;
  if coalesce(p_accuracy, 0) > 1000 then raise exception 'Your location isn''t clear. Move to an open spot and try again.'; end if;
  if distance_m(a.exchange_lat, a.exchange_lng, p_lat, p_lng) - least(coalesce(p_accuracy, 0), 200) > a.range_km * 1000 then
    raise exception 'You''re outside your area. Move into your area and try again.';
  end if;
end $$;

-- Adds quantities to a job's item totals. p_items: [{"item_id": "...", "quantity": 2}, ...]
create function add_job_items(p_job_id uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select (e->>'item_id')::uuid as item_id, (e->>'quantity')::numeric as quantity
           from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) e loop
    if r.quantity is null or r.quantity < 0 then raise exception 'Check the quantities.'; end if;
    if r.quantity = 0 then continue; end if;
    insert into job_items (job_id, item_id, quantity) values (p_job_id, r.item_id, r.quantity)
    on conflict (job_id, item_id) do update set quantity = job_items.quantity + excluded.quantity;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers (rules on direct writes)
-- ---------------------------------------------------------------------------

-- Customers: landline ID can't be changed once set; friendly duplicate message.
create function customers_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.landline_id := nullif(regexp_replace(coalesce(new.landline_id, ''), '\s', '', 'g'), '');
  new.phone := nullif(regexp_replace(coalesce(new.phone, ''), '\D', '', 'g'), '');
  new.name := trim(new.name);
  new.address := trim(new.address);
  if new.name = '' then raise exception 'Enter the customer''s name.'; end if;
  if new.landline_id is null and new.phone is null then raise exception 'Enter a landline ID or a mobile number.'; end if;
  if new.phone is not null and new.phone !~ '^[0-9]{10}$' then raise exception 'Enter a 10-digit mobile number.'; end if;
  if new.address = '' then raise exception 'Enter the address.'; end if;
  if tg_op = 'UPDATE' and old.landline_id is not null and new.landline_id is distinct from old.landline_id then
    raise exception 'The landline ID can''t be changed.';
  end if;
  if new.landline_id is not null and exists (
    select 1 from customers where landline_id = new.landline_id and id <> new.id
  ) then raise exception 'Another customer already has this landline ID.'; end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  return new;
end $$;
create trigger customers_check before insert or update on customers
  for each row execute function customers_check();

-- Settings: friendly duplicate messages and the item unit rule.
create function settings_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare label text;
begin
  new.name := trim(new.name);
  label := case tg_table_name when 'areas' then 'area' when 'plans' then 'plan'
                              when 'items' then 'item' else 'complaint type' end;
  if new.name = '' then raise exception 'Enter the % name.', label; end if;
  if tg_table_name = 'areas' and exists (select 1 from areas where lower(name) = lower(new.name) and id <> new.id)
     or tg_table_name = 'plans' and exists (select 1 from plans where lower(name) = lower(new.name) and id <> new.id)
     or tg_table_name = 'items' and exists (select 1 from items where lower(name) = lower(new.name) and id <> new.id)
     or tg_table_name = 'issue_types' and exists (select 1 from issue_types where lower(name) = lower(new.name) and id <> new.id)
  then raise exception 'This % already exists.', label; end if;
  return new;
end $$;
create trigger areas_check before insert or update on areas for each row execute function settings_check();
create trigger plans_check before insert or update on plans for each row execute function settings_check();
create trigger items_check before insert or update on items for each row execute function settings_check();
create trigger issue_types_check before insert or update on issue_types for each row execute function settings_check();

create function items_unit_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.unit <> old.unit and exists (select 1 from job_items where item_id = new.id) then
    raise exception 'This item is already used on jobs, so its unit can''t be changed. Add a new item instead.';
  end if;
  return new;
end $$;
create trigger items_unit_check before update on items for each row execute function items_unit_check();

create function areas_delete_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from customers where area_id = old.id) or exists (select 1 from staff where area_id = old.id) then
    raise exception 'Customers or staff are linked to this area, so it can''t be deleted. Rename it instead.';
  end if;
  return old;
end $$;
create trigger areas_delete_check before delete on areas for each row execute function areas_delete_check();

create function customers_delete_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from jobs where customer_id = old.id) then
    raise exception 'Customers with jobs can''t be deleted.';
  end if;
  return old;
end $$;
create trigger customers_delete_check before delete on customers for each row execute function customers_delete_check();

-- ---------------------------------------------------------------------------
-- Row level security (reading, and direct writes)
-- ---------------------------------------------------------------------------

alter table areas enable row level security;
alter table staff enable row level security;
alter table plans enable row level security;
alter table items enable row level security;
alter table issue_types enable row level security;
alter table customers enable row level security;
alter table job_counters enable row level security;
alter table jobs enable row level security;
alter table enquiry_notes enable row level security;
alter table work_logs enable row level security;
alter table job_items enable row level security;
alter table attendance enable row level security;

-- Settings: every active staff member reads them; admins change them.
create policy "staff read areas" on areas for select to authenticated using (is_staff());
create policy "admin writes areas" on areas for all to authenticated using (is_admin()) with check (is_admin());
create policy "staff read plans" on plans for select to authenticated using (is_staff());
create policy "admin writes plans" on plans for all to authenticated using (is_admin()) with check (is_admin());
create policy "staff read items" on items for select to authenticated using (is_staff());
create policy "admin writes items" on items for all to authenticated using (is_admin()) with check (is_admin());
create policy "staff read issue types" on issue_types for select to authenticated using (is_staff());
create policy "admin writes issue types" on issue_types for all to authenticated using (is_admin()) with check (is_admin());

-- Staff: everyone active can read names and roles (for "assigned to", history).
-- A user can always read their own row, so a deactivated user's app can tell
-- them so. Changes go through the server (service role) only.
create policy "staff read staff" on staff for select to authenticated using (is_staff() or id = auth.uid());

-- Customers: office and admin read and write all. Field staff read customers
-- of their own jobs; their location and optical power updates use functions.
create policy "office reads customers" on customers for select to authenticated
  using (is_office() or id in (select my_customer_ids()));
create policy "office adds customers" on customers for insert to authenticated with check (is_office());
create policy "office edits customers" on customers for update to authenticated using (is_office()) with check (is_office());
create policy "office deletes customers" on customers for delete to authenticated using (is_office());

-- Jobs and their parts: read only here; all changes use the functions below.
create policy "read visible jobs" on jobs for select to authenticated using (can_see_job(id));
create policy "read visible notes" on enquiry_notes for select to authenticated using (is_office());
create policy "read visible visits" on work_logs for select to authenticated using (can_see_job(job_id));
create policy "read visible items" on job_items for select to authenticated using (can_see_job(job_id));

-- Attendance: your own days; admins see everyone's.
create policy "read own attendance" on attendance for select to authenticated
  using (staff_id = auth.uid() or is_admin());

-- ---------------------------------------------------------------------------
-- Functions: sign-in
-- ---------------------------------------------------------------------------

-- Called by the app right after signing in: this device becomes the only one.
-- Returns 'ok', or 'inactive' / 'not_staff' (the app then signs out).
create function claim_session() returns text
language plpgsql security definer set search_path = public as $$
declare s staff;
begin
  select * into s from staff where id = auth.uid();
  if s.id is null then return 'not_staff'; end if;
  if not s.is_active then return 'inactive'; end if;
  if my_session_id() is null then raise exception 'Sign in again.'; end if;
  update staff set active_session_id = my_session_id() where id = s.id;
  return 'ok';
end $$;

-- Is this device still the signed-in one? 'ok', 'replaced' (signed in on
-- another device), 'inactive' (deactivated) or 'not_staff'.
create function session_status() returns text
language sql stable security definer set search_path = public as $$
  select case
    when s.id is null then 'not_staff'
    when not s.is_active then 'inactive'
    when s.active_session_id is distinct from my_session_id() then 'replaced'
    else 'ok'
  end
  from (select 1) one left join staff s on s.id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Functions: attendance
-- ---------------------------------------------------------------------------

-- Start the working day. Field staff: within their area's range, location
-- saved. Office staff: no location. Once a day.
create function start_day(p_lat double precision default null, p_lng double precision default null, p_accuracy double precision default null)
returns attendance language plpgsql security definer set search_path = public as $$
declare r staff_role := my_role(); a attendance;
begin
  if r is null or r = 'admin' then raise exception 'Attendance isn''t needed for your account.'; end if;
  select * into a from attendance where staff_id = auth.uid() and date = ist_today();
  if a.id is not null then
    if a.offline_at is null then raise exception 'Your day has already started.'; end if;
    raise exception 'Your day has ended. Start again tomorrow.';
  end if;
  if r = 'field_staff' then
    perform check_in_area(auth.uid(), p_lat, p_lng, p_accuracy);
    insert into attendance (staff_id, date, online_lat, online_lng, online_accuracy)
    values (auth.uid(), ist_today(), p_lat, p_lng, p_accuracy) returning * into a;
  else
    insert into attendance (staff_id, date) values (auth.uid(), ist_today()) returning * into a;
  end if;
  return a;
end $$;

-- End the working day. Field staff: within range and not onsite.
create function end_day(p_lat double precision default null, p_lng double precision default null, p_accuracy double precision default null)
returns attendance language plpgsql security definer set search_path = public as $$
declare r staff_role := my_role(); a attendance; busy text;
begin
  if r is null or r = 'admin' then raise exception 'Attendance isn''t needed for your account.'; end if;
  select * into a from attendance where staff_id = auth.uid() and date = ist_today() and offline_at is null;
  if a.id is null then raise exception 'Your day hasn''t started.'; end if;
  if r = 'field_staff' then
    select j.job_no into busy from work_logs w join jobs j on j.id = w.job_id
    where w.staff_id = auth.uid() and w.end_time is null limit 1;
    if busy is not null then raise exception 'Finish work on % first.', busy; end if;
    perform check_in_area(auth.uid(), p_lat, p_lng, p_accuracy);
    update attendance set offline_at = now(), offline_lat = p_lat, offline_lng = p_lng,
      offline_accuracy = p_accuracy, offline_by = auth.uid()
    where id = a.id returning * into a;
  else
    update attendance set offline_at = now(), offline_by = auth.uid() where id = a.id returning * into a;
  end if;
  return a;
end $$;

-- Admin ends a day someone forgot to end, at the time they really stopped
-- (same day). Keeps who set it and when.
create function admin_end_day(p_attendance_id uuid, p_ended_at timestamptz)
returns attendance language plpgsql security definer set search_path = public as $$
declare a attendance; busy text; last_work timestamptz;
begin
  if not is_admin() then raise exception 'Only admins can do this.'; end if;
  select * into a from attendance where id = p_attendance_id;
  if a.id is null then raise exception 'Attendance not found.'; end if;
  if a.offline_at is not null then raise exception 'This day has already ended.'; end if;
  if a.date = ist_today() then
    select j.job_no into busy from work_logs w join jobs j on j.id = w.job_id
    where w.staff_id = a.staff_id and w.end_time is null limit 1;
    if busy is not null then raise exception 'They''re onsite on %. Try again after the visit.', busy; end if;
  end if;
  if p_ended_at is null then raise exception 'Enter the time they stopped.'; end if;
  if (p_ended_at at time zone 'Asia/Kolkata')::date <> a.date then raise exception 'The time must be on the same day.'; end if;
  if p_ended_at > now() then raise exception 'That time hasn''t come yet.'; end if;
  if p_ended_at <= a.online_at then raise exception 'That''s before they started the day.'; end if;
  select max(coalesce(end_time, start_time)) into last_work from work_logs
  where staff_id = a.staff_id and start_time >= a.online_at;
  if last_work is not null and p_ended_at < date_trunc('minute', last_work) then
    raise exception 'That''s before their last job finished.';
  end if;
  update attendance set offline_at = p_ended_at, offline_lat = null, offline_lng = null, offline_accuracy = null,
    offline_by = auth.uid(), offline_set_at = now()
  where id = a.id returning * into a;
  return a;
end $$;

-- Field staff for the office staff picker: open job count and whether
-- they've started their day today (office staff can't read attendance).
create function field_staff_options()
returns table (id uuid, full_name text, area_id uuid, open_jobs integer, working_now boolean, working boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.full_name, s.area_id,
    (select count(*)::int from jobs j where j.assigned_to = s.id and j.status in ('assigned', 'in_progress', 'revisit')),
    exists (select 1 from work_logs w where w.staff_id = s.id and w.end_time is null),
    exists (select 1 from attendance a where a.staff_id = s.id and a.date = ist_today() and a.offline_at is null)
  from staff s
  where is_office() and s.role = 'field_staff' and s.is_active
  order by s.full_name
$$;

-- ---------------------------------------------------------------------------
-- Functions: field staff
-- ---------------------------------------------------------------------------

-- Mark onsite: starts a visit with the location. Day must be started.
create function start_work(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision)
returns work_logs language plpgsql security definer set search_path = public as $$
declare j jobs; w work_logs;
begin
  if my_role() is distinct from 'field_staff' then raise exception 'Only field staff can do this.'; end if;
  if not exists (select 1 from attendance where staff_id = auth.uid() and date = ist_today() and offline_at is null) then
    raise exception 'Start your day first.';
  end if;
  select * into j from jobs where id = p_job_id and assigned_to = auth.uid() for update;
  if j.id is null then raise exception 'Job not found.'; end if;
  if j.status not in ('assigned', 'revisit') then raise exception 'This job can''t be started.'; end if;
  if p_lat is null or p_lng is null then raise exception 'Your location isn''t clear. Move to an open spot and try again.'; end if;
  insert into work_logs (job_id, staff_id, start_lat, start_lng, start_accuracy)
  values (p_job_id, auth.uid(), p_lat, p_lng, coalesce(p_accuracy, 0)) returning * into w;
  update jobs set status = 'in_progress' where id = p_job_id;
  return w;
end $$;

-- Finish work: ends the visit, adds items, completes the job or makes it a revisit.
-- p_items: [{"item_id": "...", "quantity": 2}, ...]
create function finish_work(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision,
  p_outcome visit_outcome, p_note text, p_items jsonb, p_no_items boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs; w work_logs; any_items boolean;
begin
  if my_role() is distinct from 'field_staff' then raise exception 'Only field staff can do this.'; end if;
  select * into j from jobs where id = p_job_id and assigned_to = auth.uid() for update;
  select * into w from work_logs where job_id = p_job_id and staff_id = auth.uid() and end_time is null;
  if j.id is null or w.id is null then raise exception 'No visit in progress for this job.'; end if;
  any_items := exists (select 1 from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) e where (e->>'quantity')::numeric > 0);
  if p_outcome = 'completed' and not any_items and not p_no_items then
    raise exception 'Add the items used, or tick “No items used”.';
  end if;
  if p_outcome = 'revisit' and coalesce(trim(p_note), '') = '' then raise exception 'Add what''s left to do.'; end if;
  update work_logs set end_time = now(), end_lat = p_lat, end_lng = p_lng, end_accuracy = p_accuracy,
    outcome = p_outcome, note = nullif(trim(p_note), '')
  where id = w.id;
  perform add_job_items(p_job_id, p_items);
  if p_outcome = 'completed' then
    update jobs set status = 'completed', closed_at = now() where id = p_job_id;
  else
    update jobs set status = 'revisit' where id = p_job_id;
  end if;
end $$;

-- Field staff save the customer's location from an open job.
create function update_customer_location(p_job_id uuid, p_lat double precision, p_lng double precision)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  select * into j from jobs where id = p_job_id and assigned_to = auth.uid();
  if my_role() is distinct from 'field_staff' or j.id is null then raise exception 'Job not found.'; end if;
  if j.status not in ('assigned', 'in_progress', 'revisit') then raise exception 'This job is closed.'; end if;
  update customers set lat = p_lat, lng = p_lng where id = j.customer_id;
end $$;

-- Optical power: entered as a positive number, stored as negative dBm.
-- Also becomes the customer's latest reading. Returns the stored value.
create function update_optical_power(p_job_id uuid, p_value numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare j jobs; v numeric;
begin
  select * into j from jobs where id = p_job_id and assigned_to = auth.uid();
  if my_role() is distinct from 'field_staff' or j.id is null then raise exception 'Job not found.'; end if;
  if j.status not in ('assigned', 'in_progress', 'revisit') then raise exception 'This job is closed.'; end if;
  if p_value is null or p_value = 0 then raise exception 'Enter the optical power, e.g. 18.5.'; end if;
  v := round(-abs(p_value), 1);
  if v < -50 then raise exception 'Check the optical power. It looks too low.'; end if;
  update jobs set optical_power = v where id = p_job_id;
  update customers set optical_power = v, optical_power_at = now() where id = j.customer_id;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- Functions: office staff and admins
-- ---------------------------------------------------------------------------

-- Creates a complaint, installation or enquiry with the next number.
-- An enquiry without a follow-up date is closed straight away.
-- With p_from_enquiry_id (installations only), the enquiry becomes Converted.
create function create_job(
  p_type job_type, p_customer_id uuid, p_description text,
  p_issue_type_id uuid default null, p_plan_id uuid default null,
  p_assigned_to uuid default null, p_visit_date date default null,
  p_follow_up_date date default null, p_from_enquiry_id uuid default null)
returns jobs language plpgsql security definer set search_path = public as $$
declare j jobs; e jobs; no text; d text := trim(coalesce(p_description, ''));
begin
  if not is_office() then raise exception 'Only office staff can create jobs.'; end if;
  if not exists (select 1 from customers where id = p_customer_id) then raise exception 'Choose the customer.'; end if;
  if d = '' and p_type = 'enquiry' then raise exception 'Add what the customer asked.'; end if;
  if d = '' and p_type = 'complaint' then raise exception 'Add a short description.'; end if;
  if p_type = 'complaint' and p_issue_type_id is null then raise exception 'Choose the complaint type.'; end if;
  if p_type = 'installation' and p_plan_id is null then raise exception 'Choose the plan.'; end if;
  if p_type <> 'enquiry' and p_visit_date is null then raise exception 'Choose the visit date.'; end if;
  if p_assigned_to is not null and not exists (
    select 1 from staff where id = p_assigned_to and role = 'field_staff' and is_active
  ) then raise exception 'Choose an active field staff member.'; end if;
  if p_from_enquiry_id is not null then
    if p_type <> 'installation' then raise exception 'Enquiries can only be converted to installations.'; end if;
    select * into e from jobs where id = p_from_enquiry_id for update;
    if e.id is null or e.type <> 'enquiry' or e.status <> 'open' then raise exception 'This enquiry is already closed.'; end if;
  end if;

  update job_counters set last_no = last_no + 1 where type = p_type returning prefix || '-' || last_no into no;

  insert into jobs (job_no, type, status, customer_id, issue_type_id, plan_id, description, created_by,
    assigned_to, visit_date, follow_up_date, closed_at, converted_from)
  values (
    no, p_type,
    case when p_type = 'enquiry' then (case when p_follow_up_date is null then 'completed' else 'open' end)::job_status
         when p_assigned_to is not null then 'assigned' else 'open' end,
    p_customer_id,
    case when p_type = 'complaint' then p_issue_type_id end,
    case when p_type = 'installation' then p_plan_id end,
    d, auth.uid(),
    case when p_type <> 'enquiry' then p_assigned_to end,
    case when p_type <> 'enquiry' then p_visit_date end,
    case when p_type = 'enquiry' then p_follow_up_date end,
    case when p_type = 'enquiry' and p_follow_up_date is null then now() end,
    e.id
  ) returning * into j;

  if p_type = 'enquiry' then
    insert into enquiry_notes (job_id, kind, note, by) values (j.id, 'created', d, auth.uid());
    if p_follow_up_date is null then
      insert into enquiry_notes (job_id, kind, note, by) values (j.id, 'closed', 'Answered on the call.', auth.uid());
    end if;
  end if;
  if p_type = 'installation' then
    update customers set plan_id = p_plan_id where id = p_customer_id;
  end if;
  if e.id is not null then
    update jobs set status = 'completed', closed_at = now(), follow_up_date = null, converted_to = j.id where id = e.id;
    insert into enquiry_notes (job_id, kind, note, by) values (e.id, 'converted', 'Converted to ' || j.job_no || '.', auth.uid());
  end if;
  return j;
end $$;

-- Assign or reassign a field job that isn't onsite or closed. A revisit stays a revisit.
create function assign_job(p_job_id uuid, p_staff_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can assign jobs.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null or j.type = 'enquiry' then raise exception 'Job not found.'; end if;
  if j.status not in ('open', 'assigned', 'revisit') then raise exception 'Work has started or the job is closed.'; end if;
  if not exists (select 1 from staff where id = p_staff_id and role = 'field_staff' and is_active) then
    raise exception 'Choose an active field staff member.';
  end if;
  update jobs set assigned_to = p_staff_id, status = case when status = 'open' then 'assigned'::job_status else status end
  where id = p_job_id;
end $$;

create function update_visit_date(p_job_id uuid, p_date date)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can change the visit date.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null or j.type = 'enquiry' then raise exception 'Job not found.'; end if;
  if j.status not in ('open', 'assigned', 'revisit') then raise exception 'Work has started or the job is closed.'; end if;
  if p_date is null then raise exception 'Choose the visit date.'; end if;
  update jobs set visit_date = p_date where id = p_job_id;
end $$;

create function add_follow_up(p_job_id uuid, p_note text, p_next_date date)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can do this.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null or j.type <> 'enquiry' then raise exception 'Enquiry not found.'; end if;
  if j.status <> 'open' then raise exception 'This enquiry is closed.'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Add a note.'; end if;
  if p_next_date is null then raise exception 'Choose the next follow-up date.'; end if;
  update jobs set follow_up_date = p_next_date where id = p_job_id;
  insert into enquiry_notes (job_id, kind, note, next_date, by) values (p_job_id, 'follow_up', trim(p_note), p_next_date, auth.uid());
end $$;

create function close_enquiry(p_job_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can do this.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null or j.type <> 'enquiry' then raise exception 'Enquiry not found.'; end if;
  if j.status <> 'open' then raise exception 'This enquiry is closed.'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Add a note.'; end if;
  update jobs set status = 'completed', closed_at = now(), follow_up_date = null where id = p_job_id;
  insert into enquiry_notes (job_id, kind, note, by) values (p_job_id, 'closed', trim(p_note), auth.uid());
end $$;

-- Office staff and admins correct a closed job's item totals.
-- p_items: [{"item_id": "...", "quantity": 2}, ...] — the new totals.
create function correct_job_items(p_job_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can do this.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null or j.type = 'enquiry' then raise exception 'Job not found.'; end if;
  if j.status <> 'completed' then raise exception 'Items can be corrected after the job is completed.'; end if;
  delete from job_items where job_id = p_job_id;
  perform add_job_items(p_job_id, p_items);
  update jobs set items_edited_by = auth.uid(), items_edited_at = now() where id = p_job_id;
end $$;

create function cancel_job(p_job_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare j jobs;
begin
  if not is_office() then raise exception 'Only office staff can cancel jobs.'; end if;
  select * into j from jobs where id = p_job_id for update;
  if j.id is null then raise exception 'Job not found.'; end if;
  if j.status = 'in_progress' then raise exception 'Work is in progress. Ask the field staff to finish the visit first.'; end if;
  if j.status = 'completed' then raise exception 'Completed jobs can''t be cancelled.'; end if;
  if j.status = 'cancelled' then raise exception 'This job is already cancelled.'; end if;
  update jobs set status = 'cancelled', closed_at = now(), follow_up_date = null where id = p_job_id;
end $$;

-- ---------------------------------------------------------------------------
-- Functions: admin staff management
-- (Creating accounts and passwords happens on the server with the service
-- role; these keep the job side consistent.)
-- ---------------------------------------------------------------------------

-- Deactivate or reactivate. Deactivating moves open jobs to Unassigned and
-- returns how many moved.
create function set_staff_active(p_staff_id uuid, p_active boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare moved integer := 0;
begin
  if not is_admin() then raise exception 'Only admins can do this.'; end if;
  if p_staff_id = auth.uid() then raise exception 'You can''t deactivate your own account.'; end if;
  if not p_active then
    if exists (select 1 from work_logs where staff_id = p_staff_id and end_time is null) then
      raise exception 'This person is on a job right now. Deactivate them after the visit is finished.';
    end if;
    update jobs set assigned_to = null, status = 'open'
    where assigned_to = p_staff_id and status in ('assigned', 'revisit');
    get diagnostics moved = row_count;
  end if;
  update staff set is_active = p_active where id = p_staff_id;
  return moved;
end $$;

-- ---------------------------------------------------------------------------
-- Access: signed-in users may call the functions; nobody signed out may.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function add_job_items(uuid, jsonb) from authenticated;
revoke execute on function check_in_area(uuid, double precision, double precision, double precision) from authenticated;
revoke all on all tables in schema public from anon;
