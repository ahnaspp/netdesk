-- NetDesk: table access for the app. Run once, after 0001_init.sql.
--
-- Newer Supabase projects don't give signed-in users access to new tables
-- automatically, so the app got "permission denied for table staff". This
-- grants exactly what the app needs. Row level security (in 0001) still
-- decides which rows each person can see or change.

grant usage on schema public to authenticated, service_role;

-- Signed-in staff: read everything (RLS filters rows) ...
grant select on all tables in schema public to authenticated;
-- ... and write directly only to settings and customers. Jobs, visits and
-- attendance change only through the functions in 0001.
grant insert, update, delete on areas, plans, items, issue_types, customers to authenticated;

-- The server (secret key), used to create staff sign-ins.
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Functions: signed-in users may call them (internal helpers excluded).
grant execute on all functions in schema public to authenticated;
revoke execute on function add_job_items(uuid, jsonb) from authenticated;
revoke execute on function check_in_area(uuid, double precision, double precision, double precision) from authenticated;
