"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/supabase/config";
import { LogOut } from "lucide-react";
import { getCurrentUser, type StaffProfile } from "@/lib/data/shared";
import type { Section } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";
import { initials, roleLabel } from "@/lib/format";


export function ProfileView({ section }: { section: Section }) {
  const router = useRouter();
  const [me, setMe] = useState<StaffProfile | null>(null);

  useEffect(() => {
    getCurrentUser(section).then(setMe);
  }, [section]);

  return (
    <>
      <PageHeader title="Profile" />
      <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
        {!me ? (
          <div className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
        ) : (
          <>
            <div className="flex items-center gap-4 px-1 py-2">
              <span className="grid size-16 place-items-center rounded-full bg-primary text-2xl font-semibold text-primary-ink">
                {initials(me.fullName)}
              </span>
              <div>
                <p className="text-xl font-semibold">{me.fullName}</p>
                <p className="text-[15px] text-muted">{roleLabel[me.role]}</p>
              </div>
            </div>
            <Card className="mt-4 divide-y divide-line">
              {[
                ...(me.role === "field_staff" ? [["Area", me.areaName ?? "Not set"]] : []),
                ["Mobile number", me.phone],
                ...(me.email ? [["Email", me.email]] : []),
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                  <span className="text-muted">{label}</span>
                  <span className="truncate">{value}</span>
                </div>
              ))}
            </Card>
            <button
              type="button"
              onClick={async () => {
                if (supabaseEnabled) await signOut();
                router.replace("/login");
              }}
              className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface font-semibold text-red active:bg-surface-2"
            >
              <LogOut className="size-5" /> Sign out
            </button>
          </>
        )}
      </div>
    </>
  );
}
