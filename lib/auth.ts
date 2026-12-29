// Sign-in, sign-out and the one-device check (Supabase mode only).

import { must, supabase } from "@/lib/supabase/client";
import { phoneToEmail } from "@/lib/supabase/config";
import type { Role } from "@/lib/types";

export const HOME: Record<Role, string> = { admin: "/admin", office_staff: "/office", field_staff: "/field" };

/** Why the login screen was opened, shown as a message there. */
export type SignOutReason = "replaced" | "inactive" | "not_staff";

export const REASON_TEXT: Record<SignOutReason, string> = {
  replaced: "You signed in on another device.",
  inactive: "Your account is deactivated. Contact your admin.",
  not_staff: "This account isn't set up. Contact your admin.",
};

/**
 * Signs in with mobile number and password, makes this the only signed-in
 * device, and returns the user's home page.
 */
export async function signIn(mobile: string, password: string): Promise<string> {
  const sb = supabase();
  const { data, error } = await sb.auth.signInWithPassword({ email: phoneToEmail(mobile), password });
  if (error || !data.user) {
    if (error && /fetch|network/i.test(error.message)) throw new Error("Can't reach the server. Check your internet and try again.");
    throw new Error("Invalid mobile number or password, please try again");
  }
  const status = await must(sb.rpc("claim_session"));
  if (status !== "ok") {
    await sb.auth.signOut({ scope: "local" });
    throw new Error(REASON_TEXT[status as SignOutReason] ?? REASON_TEXT.not_staff);
  }
  const { role } = await must(sb.from("staff").select("role").eq("id", data.user.id).single());
  // Office and field staff: sign out every other device too (they're already
  // cut off by claim_session). Admins may stay signed in on several devices.
  if (role !== "admin") await sb.auth.signOut({ scope: "others" });
  return HOME[role as Role];
}

export async function signOut(): Promise<void> {
  await supabase().auth.signOut({ scope: "local" });
}

/**
 * Is this device still allowed in? Returns null when it is, or the reason
 * it's been signed out. A network error counts as allowed (try again later).
 */
export async function checkSession(): Promise<{ reason: SignOutReason | "signed_out" | null; role: Role | null }> {
  const sb = supabase();
  const { data: claims } = await sb.auth.getClaims();
  if (!claims?.claims?.sub) return { reason: "signed_out", role: null };
  const { data: status, error } = await sb.rpc("session_status");
  if (error) return { reason: null, role: null };
  if (status !== "ok") return { reason: status as SignOutReason, role: null };
  const { data: me } = await sb.from("staff").select("role").eq("id", claims.claims.sub).single();
  return { reason: null, role: (me?.role as Role) ?? null };
}

/** Admins: signs out every other device (for a lost phone). This device stays signed in. */
export async function signOutOtherDevices(): Promise<void> {
  const sb = supabase();
  await must(sb.rpc("sign_out_other_devices"));
  await sb.auth.signOut({ scope: "others" });
}
