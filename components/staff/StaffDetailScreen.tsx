"use client";

import type { StaffSection } from "@/components/staff/types";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, UserCheck, UserX } from "lucide-react";
import { getStaff, resetPassword, setStaffActive, updateStaff, type StaffRow } from "@/lib/data/admin";
import { getCurrentUser } from "@/lib/data/shared";
import { roleLabel } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { StaffForm, PasswordField, generatePassword } from "@/components/StaffForm";
import { BottomSheet } from "@/components/BottomSheet";
import { Avatar } from "@/components/Avatar";
import { StaffTickets } from "@/components/StaffTickets";
import { AttendanceChip, StaffAttendance } from "@/components/StaffAttendance";
import { Button, Card, ErrorNote } from "@/components/ui";

export function StaffDetailScreen({ section }: { section: StaffSection }) {
  const base = `/${section}/staff`;
  // Office staff manage field staff only.
  const office = section === "office";
  const { id } = useParams<{ id: string }>();
  const [staff, setStaff] = useState<StaffRow | null | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"password" | "active" | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Field staff open on their tickets; everyone else only has details.
  const [tab, setTab] = useState<"tickets" | "attendance" | "details">("tickets");
  // The signed-in admin, who can't deactivate themselves or drop their admin role.
  const [myId, setMyId] = useState<string | null>(null);
  useEffect(() => {
    getCurrentUser(section).then((u) => setMyId(u.id));
  }, [section]);
  const isMe = id === myId;

  // Office staff only open field staff.
  const load = useCallback(async () => {
    const s = await getStaff(id);
    setStaff(s && office && s.role !== "field_staff" ? null : s);
  }, [id, office]);
  useEffect(() => {
    load();
  }, [load]);

  const openSheet = (s: "password" | "active") => {
    setError(null);
    if (s === "password") setPassword(generatePassword());
    setSheet(s);
  };

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    try {
      const msg = await action();
      setSheet(null);
      setNotice(msg);
      await load();
      window.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (staff === undefined) {
    return (
      <>
        <PageHeader title="Staff" backHref={base} />
        <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
          <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      </>
    );
  }
  if (staff === null) {
    return (
      <>
        <PageHeader title="Staff not found" backHref={base} />
        <p className="mx-auto max-w-3xl px-6 pt-8 text-muted">This staff member doesn&rsquo;t exist.</p>
      </>
    );
  }

  const first = staff.fullName.split(" ")[0];
  // Field staff: Jobs, Attendance, Details. Office staff: Attendance, Details. Admins: Details only.
  // Office staff see Jobs and Details only (attendance is for admins).
  const tabs = (
    office
      ? [
          ["tickets", "Jobs"],
          ["details", "Details"],
        ]
      : staff.role === "field_staff"
        ? [
            ["tickets", "Jobs"],
            ["attendance", "Attendance"],
            ["details", "Details"],
          ]
        : staff.role === "office_staff"
          ? [
              ["attendance", "Attendance"],
              ["details", "Details"],
            ]
          : [["details", "Details"]]
  ) as [typeof tab, string][];
  const shown = tabs.some(([k]) => k === tab) ? tab : tabs[0][0];

  return (
    <>
      <PageHeader title={staff.fullName} subtitle={roleLabel[staff.role]} backHref={base} />
      <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 lg:px-6">
        {notice && (
          <p
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-[15px] font-medium text-green"
          >
            <CheckCircle2 className="size-5 shrink-0" /> {notice}
          </p>
        )}

        <div className="mb-4 flex items-center gap-3 px-1">
          <Avatar name={staff.fullName} muted={!staff.isActive} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">
              {staff.fullName} {isMe && <span className="text-muted">(you)</span>}
            </p>
            <p className="text-[15px] text-muted">
              {staff.isActive ? "Active" : "Deactivated, can't sign in"}
              {staff.role === "field_staff" && staff.isActive && `, ${staff.openTickets} open jobs`}
            </p>
            {staff.isActive && !office && (
              <div className="mt-1">
                <AttendanceChip attendance={staff.attendance} />
              </div>
            )}
          </div>
        </div>

        {tabs.length > 1 && (
          <div
            className={`mb-4 grid border-b border-line ${tabs.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}
            role="tablist"
          >
            {tabs.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={shown === key}
                onClick={() => {
                  setTab(key);
                  setNotice(null);
                }}
                className={`-mb-px min-h-12 border-b-2 text-[15px] font-semibold ${
                  shown === key ? "border-primary text-primary" : "border-transparent text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {shown === "tickets" ? (
          <StaffTickets staffId={staff.id} firstName={first} />
        ) : shown === "attendance" ? (
          <StaffAttendance
            staffId={staff.id}
            firstName={first}
            onChange={() => {
              setNotice(`${first}'s day ended.`);
              load();
            }}
          />
        ) : (
          <>
            <StaffForm
              key={`${staff.id}-${staff.role}-${staff.areaId}-${staff.fullName}`}
              initial={{
                fullName: staff.fullName,
                email: staff.email ?? "",
                phone: staff.phone,
                role: staff.role,
                areaId: staff.areaId,
              }}
              lockRole={isMe}
              fieldOnly={office}
              submitLabel="Save changes"
              onSubmit={async (input) => {
                await updateStaff(id, input);
                setNotice("Changes saved.");
                await load();
                window.scrollTo(0, 0);
              }}
            />

            <h2 className="mb-2 mt-8 px-1 text-[15px] font-semibold text-muted">Account</h2>
            <Card className="divide-y divide-line">
              <button
                type="button"
                onClick={() => openSheet("password")}
                className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-surface-2"
              >
                <KeyRound className="size-5 text-primary" />
                <span className="flex-1 font-semibold">Set a new password</span>
              </button>
              {!isMe && (
                <button
                  type="button"
                  onClick={() => openSheet("active")}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-surface-2"
                >
                  {staff.isActive ? <UserX className="size-5 text-red" /> : <UserCheck className="size-5 text-green" />}
                  <span className={`flex-1 font-semibold ${staff.isActive ? "text-red" : "text-green"}`}>
                    {staff.isActive ? "Deactivate" : "Reactivate"}
                  </span>
                </button>
              )}
            </Card>
          </>
        )}
      </div>

      <BottomSheet open={sheet === "password"} onClose={() => !busy && setSheet(null)} title="Set a new password">
        <PasswordField value={password} onChange={setPassword} />
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <Button
          className="mt-4 w-full"
          loading={busy}
          onClick={() =>
            run(async () => {
              await resetPassword(id, password);
              return `New password set. Share it with ${first}.`;
            })
          }
        >
          Set password
        </Button>
      </BottomSheet>

      <BottomSheet
        open={sheet === "active"}
        onClose={() => !busy && setSheet(null)}
        title={staff.isActive ? `Deactivate ${first}?` : `Reactivate ${first}?`}
      >
        <p className="text-[15px] text-muted">
          {staff.isActive && staff.workingNow
            ? `${first} is on a job. Try again after the visit.`
            : staff.isActive
              ? staff.openTickets > 0
                ? `${first} can't sign in after this. ${staff.openTickets} open job${staff.openTickets === 1 ? "" : "s"} will move to Unassigned.`
                : `${first} can't sign in after this.`
              : `${first} will be able to sign in again with their existing password.`}
        </p>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setSheet(null)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={staff.isActive ? "danger" : "success"}
            loading={busy}
            disabled={staff.isActive && staff.workingNow}
            onClick={() =>
              run(async () => {
                const { unassigned } = await setStaffActive(id, !staff.isActive);
                if (staff.isActive) {
                  return unassigned > 0
                    ? `${first} deactivated. ${unassigned} job${unassigned === 1 ? "" : "s"} moved to Unassigned.`
                    : `${first} deactivated.`;
                }
                return `${first} reactivated.`;
              })
            }
          >
            {staff.isActive ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
