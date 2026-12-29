-- NetDesk: Jobs screens update by themselves.
-- Run once, after 0011_names_in_capitals.sql.
--
-- 1. Live updates: Supabase Realtime sends job changes to open screens. Each
--    person only receives changes to jobs they can see (the same access rules).
-- 2. Backup check: every 5 minutes an open screen asks jobs_last_change() and
--    reloads only if it moved.

-- When a job last changed: its own row, or its visits, items used or follow-ups.
alter table jobs add column if not exists updated_at timestamptz not null default now();

create or replace function jobs_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists jobs_touch on jobs;
create trigger jobs_touch before update on jobs for each row execute function jobs_touch();

create or replace function jobs_touch_parent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update jobs set updated_at = now() where id = coalesce(new.job_id, old.job_id);
  return null;
end $$;
drop trigger if exists work_logs_touch_job on work_logs;
create trigger work_logs_touch_job after insert or update or delete on work_logs
  for each row execute function jobs_touch_parent();
drop trigger if exists job_items_touch_job on job_items;
create trigger job_items_touch_job after insert or update or delete on job_items
  for each row execute function jobs_touch_parent();
drop trigger if exists enquiry_notes_touch_job on enquiry_notes;
create trigger enquiry_notes_touch_job after insert or update or delete on enquiry_notes
  for each row execute function jobs_touch_parent();

create index if not exists jobs_updated_at_idx on jobs (updated_at desc);

-- Latest change among the jobs this person can see (row level security applies).
-- Looks at all jobs (only a time is returned), so field staff also notice a job
-- that was taken away from them.
create or replace function jobs_last_change() returns timestamptz
language sql stable security definer set search_path = public as $$
  select max(updated_at) from jobs
$$;
revoke execute on function jobs_last_change() from public, anon;
grant execute on function jobs_last_change() to authenticated, service_role;

-- Live updates for the jobs table.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'jobs') then
    alter publication supabase_realtime add table jobs;
  end if;
end $$;
