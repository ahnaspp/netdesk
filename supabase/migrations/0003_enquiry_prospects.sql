-- Allow enquiries without an existing customer by storing prospect details
-- directly on the enquiry row in jobs. A customer row is only created when
-- the enquiry is converted to an installation.

alter table jobs alter column customer_id drop not null;

alter table jobs
  add column prospect_name text,
  add column prospect_phone text check (prospect_phone ~ '^[0-9]{10}$'),
  add column prospect_address text not null default '',
  add column prospect_area_id uuid references areas (id) on delete restrict;

alter table jobs
  add constraint jobs_customer_or_prospect check (
    customer_id is not null
    or (
      type = 'enquiry'
      and length(trim(coalesce(prospect_name, ''))) > 0
      and prospect_phone is not null
    )
  );

create or replace function my_customer_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct customer_id from jobs where assigned_to = auth.uid() and customer_id is not null
$$;

drop function if exists create_job(job_type, uuid, text, uuid, uuid, uuid, date, date, uuid);

create function create_job(
  p_type job_type, p_customer_id uuid, p_description text,
  p_issue_type_id uuid default null, p_plan_id uuid default null,
  p_assigned_to uuid default null, p_visit_date date default null,
  p_follow_up_date date default null, p_from_enquiry_id uuid default null,
  p_prospect_name text default null, p_prospect_phone text default null,
  p_prospect_address text default null, p_prospect_area_id uuid default null)
returns jobs language plpgsql security definer set search_path = public as $$
declare
  j jobs;
  e jobs;
  no text;
  d text := trim(coalesce(p_description, ''));
  p_name text := regexp_replace(trim(coalesce(p_prospect_name, '')), '\s+', ' ', 'g');
  p_phone text := right(regexp_replace(coalesce(p_prospect_phone, ''), '\D', '', 'g'), 10);
  p_addr text := trim(coalesce(p_prospect_address, ''));
begin
  if not is_office() then raise exception 'Only office staff can create jobs.'; end if;

  if p_customer_id is not null then
    if not exists (select 1 from customers where id = p_customer_id) then
      raise exception 'Choose the customer.';
    end if;
  else
    if p_type <> 'enquiry' then raise exception 'Choose the customer.'; end if;
    if p_name = '' then raise exception 'Enter the customer''s name.'; end if;
    if length(p_phone) <> 10 then raise exception 'Enter a 10-digit mobile number.'; end if;
    if p_prospect_area_id is not null and not exists (select 1 from areas where id = p_prospect_area_id) then
      raise exception 'Choose a valid area.';
    end if;
  end if;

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

  insert into jobs (
    job_no, type, status, customer_id,
    prospect_name, prospect_phone, prospect_address, prospect_area_id,
    issue_type_id, plan_id, description, created_by,
    assigned_to, visit_date, follow_up_date, closed_at, converted_from
  )
  values (
    no, p_type,
    case when p_type = 'enquiry' then (case when p_follow_up_date is null then 'completed' else 'open' end)::job_status
         when p_assigned_to is not null then 'assigned' else 'open' end,
    p_customer_id,
    case when p_customer_id is null then p_name end,
    case when p_customer_id is null then p_phone end,
    case when p_customer_id is null then p_addr else '' end,
    case when p_customer_id is null then p_prospect_area_id end,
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
    update jobs
    set status = 'completed',
        closed_at = now(),
        follow_up_date = null,
        converted_to = j.id,
        customer_id = coalesce(customer_id, p_customer_id)
    where id = e.id;
    insert into enquiry_notes (job_id, kind, note, by) values (e.id, 'converted', 'Converted to ' || j.job_no || '.', auth.uid());
  end if;
  return j;
end $$;

grant execute on function create_job(job_type, uuid, text, uuid, uuid, uuid, date, date, uuid, text, text, text, uuid) to authenticated, service_role;
