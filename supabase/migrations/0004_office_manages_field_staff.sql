-- NetDesk: office staff can deactivate and reactivate field staff.
-- Run once, after 0003_enquiry_prospects.sql.
--
-- Creating sign-ins, editing and passwords run on the server (they check the
-- same rule); this covers the database side of deactivating.

create or replace function set_staff_active(p_staff_id uuid, p_active boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare moved integer := 0; target staff_role;
begin
  select role into target from staff where id = p_staff_id;
  if target is null then raise exception 'Staff member not found.'; end if;
  if not (is_admin() or (my_role() = 'office_staff' and target = 'field_staff')) then
    raise exception 'Office staff can only manage field staff.';
  end if;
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

-- Tidy-up: functions are callable by everyone by default in Postgres, so keep
-- signed-out visitors away from the newer ones too (they refused them anyway).
revoke execute on function create_job(job_type, uuid, text, uuid, uuid, uuid, date, date, uuid, text, text, text, uuid) from public, anon;
revoke execute on function set_staff_active(uuid, boolean) from public, anon;
grant execute on function set_staff_active(uuid, boolean) to authenticated, service_role;
