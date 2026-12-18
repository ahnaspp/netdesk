import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Supabase with the secret key: bypasses all security rules. Only for server
 * actions that create sign-ins or change passwords, after checking the caller
 * is an admin. Never import this from a client component.
 */
export function adminSupabase() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY isn't set on the server.");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
