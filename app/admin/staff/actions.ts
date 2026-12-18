"use server";

// Staff sign-ins (Supabase mode). These need the secret key, so they run on
// the server, and only after checking the caller is a signed-in admin on
// their current device. They return { error } instead of throwing, so the
// message reaches the screen.

import { adminSupabase } from "@/lib/supabase/admin";
import { phoneToEmail } from "@/lib/supabase/config";
import { serverSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

export interface StaffActionInput {
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  areaId: string | null;
}

const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const normalisePhone = (p: string) => p.replace(/\D/g, "").slice(-10);

/** The signed-in admin's id, or null if the caller isn't an admin. */
async function callerAdmin(): Promise<string | null> {
  const sb = await serverSupabase();
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (!isAdmin) return null;
  const { data } = await sb.auth.getClaims();
  return (data?.claims?.sub as string) ?? null;
}

function check(input: StaffActionInput): string | null {
  if (!clean(input.fullName)) return "Enter the staff member's name.";
  if (normalisePhone(input.phone).length !== 10) return "Enter a 10-digit mobile number.";
  const email = input.email.trim().toLowerCase();
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return "Enter a valid email address, or leave it empty.";
  if (!["admin", "office_staff", "field_staff"].includes(input.role)) return "Choose a role.";
  if (input.role === "field_staff" && !input.areaId) return "Choose the area this field staff covers.";
  return null;
}

function friendly(message: string): string {
  if (/already been registered|already registered|email_exists|duplicate key.*phone/i.test(message)) {
    return "Another staff member already uses this mobile number.";
  }
  if (/duplicate key.*email/i.test(message)) return "Another staff member already uses this email.";
  return "Couldn't save. Try again.";
}

const row = (input: StaffActionInput) => ({
  full_name: clean(input.fullName),
  phone: normalisePhone(input.phone),
  email: input.email.trim().toLowerCase() || null,
  role: input.role,
  area_id: input.role === "field_staff" ? input.areaId : null,
});

export async function createStaffAction(input: StaffActionInput, password: string): Promise<Result<string>> {
  if (!(await callerAdmin())) return { ok: false, error: "Only admins can add staff." };
  const problem = check(input);
  if (problem) return { ok: false, error: problem };
  if (password.length < 8) return { ok: false, error: "The password needs at least 8 characters." };

  const admin = adminSupabase();
  const values = row(input);
  const { data, error } = await admin.auth.admin.createUser({
    email: phoneToEmail(values.phone),
    password,
    email_confirm: true,
  });
  if (error || !data.user) return { ok: false, error: friendly(error?.message ?? "") };

  const { error: insertError } = await admin.from("staff").insert({ id: data.user.id, ...values });
  if (insertError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, error: friendly(insertError.message) };
  }
  return { ok: true, data: data.user.id };
}

export async function updateStaffAction(id: string, input: StaffActionInput): Promise<Result> {
  const me = await callerAdmin();
  if (!me) return { ok: false, error: "Only admins can edit staff." };
  const problem = check(input);
  if (problem) return { ok: false, error: problem };
  if (id === me && input.role !== "admin") return { ok: false, error: "You can't remove your own admin role." };

  const admin = adminSupabase();
  const { data: current } = await admin.from("staff").select("phone, role").eq("id", id).single();
  if (!current) return { ok: false, error: "Staff member not found." };
  if (current.role === "field_staff" && input.role !== "field_staff") {
    const { count } = await admin
      .from("jobs")
      .select("id", { count: "exact", head: true })
      .eq("assigned_to", id)
      .in("status", ["assigned", "in_progress", "revisit"]);
    if (count) return { ok: false, error: "This person still has open jobs. Reassign them before changing the role." };
  }

  const values = row(input);
  if (values.phone !== current.phone) {
    // The mobile number is their sign-in, so change the login too.
    const { error } = await admin.auth.admin.updateUserById(id, { email: phoneToEmail(values.phone), email_confirm: true });
    if (error) return { ok: false, error: friendly(error.message) };
  }
  const { error } = await admin.from("staff").update(values).eq("id", id);
  if (error) {
    if (values.phone !== current.phone) {
      await admin.auth.admin.updateUserById(id, { email: phoneToEmail(current.phone), email_confirm: true });
    }
    return { ok: false, error: friendly(error.message) };
  }
  return { ok: true, data: null };
}

export async function resetPasswordAction(id: string, password: string): Promise<Result> {
  if (!(await callerAdmin())) return { ok: false, error: "Only admins can change passwords." };
  if (password.length < 8) return { ok: false, error: "The password needs at least 8 characters." };
  const { error } = await adminSupabase().auth.admin.updateUserById(id, { password });
  if (error) return { ok: false, error: "Couldn't change the password. Try again." };
  return { ok: true, data: null };
}
