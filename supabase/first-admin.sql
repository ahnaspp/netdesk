-- Makes the first admin. Run once, after seed.sql.
--
-- Before running:
--   1. Supabase Dashboard → Authentication → Users → Add user → Create new user.
--      Email:    <mobile>@netdesk.app   (e.g. 9847000001@netdesk.app)
--      Password: the admin's password (at least 8 characters)
--      Tick "Auto Confirm User".
--   2. Below, replace the mobile number (twice) and the name, then Run.
--
-- Staff sign in to NetDesk with just their mobile number and password; the
-- app adds "@netdesk.app" behind the scenes. Every other staff account is
-- created from the app (Staff → Add staff).

insert into staff (id, full_name, phone, role)
select id, 'Admin Name', '9847000001', 'admin'
from auth.users
where email = '9847000001@netdesk.app';
