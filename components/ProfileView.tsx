"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, signOutOtherDevices } from "@/lib/auth";
import { supabaseEnabled } from "@/lib/supabase/config";
import { Download, LogOut } from "lucide-react";
import { getCurrentUser, type StaffProfile } from "@/lib/data/shared";
import type { Section } from "@/components/AppShell";
import { PageHeader } from "@/components/PageHeader";
import { Card, SectionTitle } from "@/components/ui";
import { EXTENSION_DOWNLOAD } from "@/lib/bsnl";
import { initials, roleLabel } from "@/lib/format";


export function ProfileView({ section }: { section: Section }) {
  const router = useRouter();
  const [me, setMe] = useState<StaffProfile | null>(null);
  const [others, setOthers] = useState<"idle" | "busy" | "done" | string>("idle");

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

            <SectionTitle>Account</SectionTitle>
            <Card className="divide-y divide-line">
              {[
                ...(me.role === "field_staff" ? [["Area", me.areaName ?? "Not set"]] : []),
                ["Mobile", me.phone],
                ...(me.email ? [["Email", me.email]] : []),
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                  <span className="text-muted">{label}</span>
                  <span className="truncate">{value}</span>
                </div>
              ))}
            </Card>

            {(me.role === "admin" || me.role === "office_staff") && (
              <>
                <SectionTitle>Tools</SectionTitle>
                <Card className="divide-y divide-line">
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                    <span>BSNL extension</span>
                    <a href={EXTENSION_DOWNLOAD} download className="flex items-center gap-1.5 font-semibold text-primary">
                      <Download className="size-4" /> Download
                    </a>
                  </div>
                  {me.role === "admin" && (
                    <div className="px-4 py-3 text-[15px]">
                      <div className="flex items-center justify-between gap-4">
                        <span>Other devices</span>
                        <button
                          type="button"
                          disabled={others === "busy"}
                          onClick={async () => {
                            if (!window.confirm("Sign out on all other devices? This one stays signed in.")) return;
                            setOthers("busy");
                            try {
                              if (supabaseEnabled) await signOutOtherDevices();
                              setOthers("done");
                            } catch (e) {
                              setOthers((e as Error).message);
                            }
                          }}
                          className="font-semibold text-primary disabled:opacity-60"
                        >
                          Sign out
                        </button>
                      </div>
                      {others === "done" && (
                        <p role="status" className="mt-1 text-sm text-green">
                          Signed out on other devices.
                        </p>
                      )}
                      {others !== "idle" && others !== "busy" && others !== "done" && (
                        <p role="alert" className="mt-1 text-sm text-red">
                          {others}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              </>
            )}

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
