// Supabase connection settings. When they're missing (no .env.local), the app
// runs on the built-in sample data, as before.
//
// .env.local (and Vercel → Settings → Environment Variables):
//   NEXT_PUBLIC_SUPABASE_URL              Project URL
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  Publishable key (or the legacy "anon" key)
//   SUPABASE_SECRET_KEY                   Secret key (or the legacy "service_role" key). Server only!

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** True when the app talks to Supabase; false runs on sample data. */
export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * Staff sign in with mobile number and password. Behind the scenes each
 * account is an email login "<mobile>@netdesk.app", so no SMS is needed.
 */
export const phoneToEmail = (phone: string) => `${phone}@netdesk.app`;
