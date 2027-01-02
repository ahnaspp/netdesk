# Running the app for a client

Every client has their own **Supabase project** (their data) and their own
**Vercel project**, both built from this one GitHub repo. A push to the repo
rebuilds every client's site.

## Settings (Vercel → Project → Settings → Environment Variables)

| Variable | Example (Bfone) | What it sets |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Their Supabase project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | Their Supabase publishable key |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` | Their Supabase secret key. Type **Secret**, never `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_APP_NAME` | `Bfone` | Name in the sidebar, login, browser tab and home screen |
| `NEXT_PUBLIC_BRAND` | `bfone` | Logo folder `public/brands/bfone/` |
| `NEXT_PUBLIC_THEME_COLOR` | `#0a6fc2` | Phone top bar colour (optional) |
| `NEXT_PUBLIC_BSNL_TEAM_IDS` | `1160987,1173025,1311278,1164464` | BSNL List Monitor teams that Refresh from BSNL reads |
| `NEXT_PUBLIC_MAP_CENTER` | `11.2357,76.0512` | Where the map opens (middle of their area) |

Left unset, the app uses NetDesk's name, the letter logo, Bfone's BSNL teams and
Areekode. After changing a variable, redeploy (Deployments → ⋯ → Redeploy).

To find a client's BSNL team IDs: in the ZSmart portal, open List Monitor, press
F12 → Network, click the list, and read `TEAM_ID` in the `listMonitor/v1` request.

## Logo folder: `public/brands/<brand>/`

| File | Size | Used for |
|---|---|---|
| `logo.svg` | any, transparent background | Sidebar and login |
| `icon-192.png` | 192 × 192 | Browser tab |
| `icon-512.png` | 512 × 512 | Home screen |
| `icon-maskable-512.png` | 512 × 512, logo inside the middle 80% | Android home screen |
| `apple-touch-icon.png` | 180 × 180 | iPhone home screen |

## Adding a client

1. **Supabase:** new project (South Asia, Mumbai). In the SQL Editor run
   `supabase/migrations/0001…` in order, then `supabase/seed.sql`, then create the
   first admin (Authentication → Users) and run `supabase/first-admin.sql`.
   Authentication → Providers → Email: public sign-ups **off**, Confirm email **off**.
2. **Logo:** add `public/brands/<brand>/` with the files above, and push.
3. **Vercel:** Add New → Project → import this repo → add the settings above → Deploy.
4. **Address:** Settings → Domains → add their address. Supabase → Authentication →
   URL Configuration → Site URL = that address.
5. **In the app:** the admin adds areas (with exchange codes), plans, items and
   complaint types in Settings, then staff.
6. **BSNL:** the client gets BSNL's OK to use the BSNL extension with their own
   staff logins. The extension must list their address (`bsnl-extension/manifest.json`,
   `content_scripts.matches`).

## Updates

- **Code:** push once; every client's Vercel project rebuilds.
- **Database:** run each new `supabase/migrations/00NN_*.sql` in **every** client's
  Supabase SQL Editor, in order.
