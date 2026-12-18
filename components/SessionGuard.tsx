"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { checkSession, HOME, signOut } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/supabase/config";
import type { Role } from "@/lib/types";

const SECTION_ROLE: Record<string, Role> = { field: "field_staff", office: "office_staff", admin: "admin" };

/**
 * Supabase mode only. Keeps a section to its role, and signs this device out
 * when the account is used on another device or deactivated. Checks on open,
 * whenever the app comes back to the screen, and every minute.
 */
export function SessionGuard({ section, children }: { section: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ok, setOk] = useState(!supabaseEnabled);

  const check = useCallback(async () => {
    const { reason, role } = await checkSession();
    if (reason) {
      if (reason !== "signed_out") await signOut();
      router.replace(reason === "signed_out" ? "/login" : `/login?reason=${reason}`);
      return;
    }
    if (role && role !== SECTION_ROLE[section]) {
      router.replace(HOME[role]);
      return;
    }
    setOk(true);
  }, [router, section]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    check();
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    const timer = setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      clearInterval(timer);
    };
  }, [check]);

  // Re-check on every screen change too (cheap, and catches a switch quickly).
  useEffect(() => {
    if (supabaseEnabled && ok) check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!ok) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <span className="size-8 animate-spin rounded-full border-4 border-line border-t-primary" aria-label="Loading" />
      </div>
    );
  }
  return <>{children}</>;
}
