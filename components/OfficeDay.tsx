"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getMyOfficeAttendance } from "@/lib/data/office";
import { getCurrentUser, type MyAttendance } from "@/lib/data/shared";
import { DayEnded, OnlineBar, StartDay } from "@/components/Attendance";
import { PageHeader } from "@/components/PageHeader";

const DayContext = createContext<{ attendance: MyAttendance; reload: () => void } | null>(null);

/**
 * Office staff attendance. Until they start their day (and after they end
 * it), the office screens are replaced by Start your day or Day ended.
 * Profile stays open so they can still sign out.
 */
export function OfficeDay({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [attendance, setAttendance] = useState<MyAttendance | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);

  const reload = useCallback(async () => setAttendance(await getMyOfficeAttendance()), []);
  useEffect(() => {
    reload();
    getCurrentUser("office").then((u) => setFirstName(u.fullName.split(" ")[0]));
  }, [reload]);

  if (pathname.startsWith("/office/profile")) return <>{children}</>;

  if (!attendance || attendance.state !== "online") {
    return (
      <>
        <PageHeader
          title={firstName ? `Hello, ${firstName}` : "Hello"}
          subtitle={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
        />
        <div className="mx-auto max-w-3xl px-4 pt-4 lg:px-6">
          {!attendance ? (
            <div className="h-48 animate-pulse rounded-3xl border border-line bg-surface" />
          ) : attendance.state === "not_started" ? (
            <StartDay attendance={attendance} onDone={reload} mode="office" />
          ) : (
            <DayEnded attendance={attendance} />
          )}
        </div>
      </>
    );
  }

  return <DayContext.Provider value={{ attendance, reload }}>{children}</DayContext.Provider>;
}

/** "Day started 9:05 AM" with End day, at the top of the office Jobs list. */
export function OfficeDayBar() {
  const day = useContext(DayContext);
  if (!day) return null;
  return <OnlineBar attendance={day.attendance} onDone={day.reload} mode="office" />;
}
