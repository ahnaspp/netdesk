"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/config";

/** How long to wait for more changes before reloading, so a burst reloads once. */
const BURST_MS = 1500;
/** Backup check, in case a live update was missed while the screen stayed open. */
const BACKUP_MS = 5 * 60 * 1000;
/** Coming back to the app after at least this long reloads once. */
const AWAY_MS = 5 * 1000;

/**
 * Keeps a jobs screen up to date without the refresh button:
 * - live updates from Supabase Realtime: onChange(ids) with the changed job ids;
 * - coming back to the app (tab shown, phone unlocked) or the internet
 *   reconnecting: onChange(null), meaning "reload everything";
 * - every 5 minutes while visible, a tiny "when did any job last change?"
 *   check that calls onChange(null) only if something changed.
 * Each person only receives changes to jobs they can see. Does nothing on sample data.
 */
export function useJobsLive(onChange: (ids: string[] | null) => void) {
  const handler = useRef(onChange);
  useEffect(() => {
    handler.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    const sb = supabase();
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pending = new Set<string>();
    let lastChange: string | null = null;
    let hiddenAt = 0;
    let subscribedOnce = false;

    const fire = (ids: string[] | null) => {
      if (alive) handler.current(ids);
    };
    const flush = () => {
      timer = null;
      const ids = [...pending];
      pending.clear();
      if (ids.length) fire(ids);
    };

    const readLastChange = async () => {
      const { data } = await sb.rpc("jobs_last_change");
      return (data as string | null) ?? null;
    };
    readLastChange().then((v) => (lastChange = v));

    const channel = sb.channel(`jobs-live-${Math.random().toString(36).slice(2)}`);
    // Realtime checks access with the signed-in user's token.
    sb.auth.getSession().then(({ data }) => {
      if (data.session) sb.realtime.setAuth(data.session.access_token);
      channel
        .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, (payload) => {
          const row = (payload.new && "id" in payload.new ? payload.new : payload.old) as { id?: string };
          if (row?.id) pending.add(row.id);
          if (!timer) timer = setTimeout(flush, BURST_MS);
        })
        .subscribe((status) => {
          // A reconnect may have missed changes: reload once.
          if (status === "SUBSCRIBED") {
            if (subscribedOnce) fire(null);
            subscribedOnce = true;
          }
        });
    });

    const onVisible = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) {
        hiddenAt = 0;
        fire(null);
      }
    };
    const onOnline = () => fire(null);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    const backup = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const v = await readLastChange();
      if (v && v !== lastChange) {
        const first = lastChange === null;
        lastChange = v;
        if (!first) fire(null);
      }
    }, BACKUP_MS);

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      clearInterval(backup);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      sb.removeChannel(channel);
    };
  }, []);
}
