// BSNL ZSmart portal: reading pending orders through the NetDesk BSNL browser
// extension, and turning ZSmart's rows into what import_bsnl_orders() takes.
//
// The extension does the reading in the staff member's own ZSmart tab, so it
// uses their existing login. NetDesk never sees or stores a BSNL password.

/** The BSNL teams whose orders NetDesk imports (List Monitor's Team filter). */
export const BSNL_TEAM_IDS = ["1160987", "1173025", "1311278", "1164464"];

export const BSNL_PORTAL_URL = "https://wsc.cdr.bsnl.co.in/portal/";

/** The extension zip, served by NetDesk itself (public/). */
export const EXTENSION_DOWNLOAD = "/netdesk-bsnl-extension.zip";

/** Older extensions don't send every BSNL field, so they're asked to update. */
export const MIN_EXTENSION_VERSION = "1.2.0";

const versionAtLeast = (v: string, min: string) => {
  const a = v.split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return true;
};

/** A List Monitor row, as returned by ZSmart (only the fields NetDesk uses). */
export interface ZsmartRow {
  REQUEST_NO: string;
  /** Landline, e.g. 0483-2850127. */
  ATTR_VALUE18?: string;
  /** Customer name. */
  ATTR_VALUE3?: string;
  /** Contact numbers, e.g. "09605909842,09605909842". */
  ATTR_VALUE2?: string;
  ADDRESS?: string;
  /** Exchange code, e.g. MRXARC. */
  AREA_CODE?: string;
  /** Task type, e.g. "Bharat Fiber Franchisee Outdoor New connection". */
  TASK_CODE_NAME?: string;
  /** NEW (Prepare) or PROCESSING (In Progress). */
  DISPLAY_STATUS?: string;
  /** Order create date, "2026-12-21 15:19:55". */
  ATTR_VALUE6?: string;
  CREATE_DATE?: string;
  /** Deadline. */
  EXCEPTION_DATE?: string;
  LATITUDE?: string;
  LONGITUDE?: string;
  /** e.g. "FRANCHISEE_MAINT.MUHAMMED RAFEEQ O.PON Access.NEW CONNECTION". */
  SUMMARY?: string;
  /** CFS Specification, e.g. "Bharat Fiber Voice,Bharat Fiber BB,PON Access". */
  ATTR_VALUE17?: string;
  TASK_ORDER_NO?: string;
  WORKORDER_NO?: string;
  /** Code, e.g. P2. */
  PRIORITY?: string;
  /** Name, e.g. Standard. */
  PRIORITY_NAME?: string;
  /** Fault orders: fault type, e.g. "No internet". */
  ATTR_VALUE7?: string;
  /** Added by the extension: the list the row came from. */
  _KIND?: "provision" | "fault";
}

/** One order as import_bsnl_orders() takes it. */
export interface BsnlOrder {
  order_no: string;
  kind: "provision" | "fault";
  summary: string;
  fault_type: string;
  cfs: string;
  task_order_no: string;
  workorder_no: string;
  priority: string;
  landline: string;
  name: string;
  mobile: string;
  address: string;
  exchange_code: string;
  task: string;
  bsnl_status: string;
  ordered_at: string | null;
  deadline: string | null;
  lat: string;
  lng: string;
}

export interface BsnlImportResult {
  created: { id: string; job_no: string; order_no: string }[];
  updated: number;
  closed: number;
  customers: number;
  skipped: { order_no: string; reason: string }[];
}

/** "Bharat Fiber Franchisee Outdoor New connection" → "Outdoor New connection". */
export const shortTask = (task: string) => task.replace(/^\s*Bharat Fiber\s+(Franchisee\s+)?/i, "").trim();

const ACRONYMS = new Set(["PON", "ONT", "CPE", "BB", "FTTH", "VPN", "BBVPN", "IR", "FMC", "LL", "ILL"]);

/** "NEW CONNECTION" → "New connection"; acronyms stay in capitals. */
function sentenceCase(part: string): string {
  if (/[a-z]/.test(part)) return part; // already mixed case: keep as BSNL wrote it
  const words = part.toLowerCase().split(" ");
  return words
    .map((w, i) => (ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/**
 * BSNL's Summary, tidied: the customer's name is dropped (it's on the
 * customer card) and the dot-separated parts are joined with " · ".
 * "FRANCHISEE_MAINT.MUHAMMED RAFEEQ O.PON Access.NEW CONNECTION"
 *   → "Franchisee maint · PON Access · New connection"
 */
export function tidySummary(summary: string | undefined, name: string): string {
  let s = (summary ?? "").trim();
  if (!s) return "";
  const n = name.trim();
  if (n) {
    const at = s.toUpperCase().indexOf(n.toUpperCase());
    if (at >= 0) s = s.slice(0, at) + "." + s.slice(at + n.length);
  }
  return s
    .split(".")
    .map((p) => p.replace(/_/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((p) => p.replace(/^CHANGE(ONT|NUMBER|PLAN)$/i, (_, w: string) => `CHANGE ${w}`))
    .map(sentenceCase)
    .filter((p, i, all) => p.toLowerCase() !== all[i - 1]?.toLowerCase())
    .join(" · ");
}

/** ZSmart times are India time without a zone: "2026-12-21 15:19:55". */
function istTime(v: string | undefined): string | null {
  const m = v?.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(:\d{2})?)/);
  return m ? `${m[1]}T${m[2]}+05:30` : null;
}

/** First contact number, as a 10-digit mobile ("09605909842,0960…" → "9605909842"). */
function firstMobile(v: string | undefined): string {
  for (const part of (v ?? "").split(/[,/;\s]+/)) {
    const d = part.replace(/\D/g, "");
    if (d.length >= 10) return d.slice(-10);
  }
  return "";
}

/** Drops empty parts and the trailing district, state and country. */
export function cleanAddress(v: string | undefined): string {
  const parts = (v ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  while (parts.length && /^(malappuram|kerala|kl|india)$/i.test(parts[parts.length - 1])) parts.pop();
  return parts.filter((p, i) => p.toLowerCase() !== parts[i - 1]?.toLowerCase()).join(", ");
}

export function toBsnlOrder(r: ZsmartRow): BsnlOrder {
  const name = (r.ATTR_VALUE3 ?? "").replace(/\s+/g, " ").trim();
  const kind = r._KIND === "fault" ? "fault" : "provision";
  return {
    order_no: r.REQUEST_NO.trim(),
    kind,
    // Fault orders: Summary is the call-centre remark, kept as written.
    summary: kind === "fault" ? (r.SUMMARY ?? "").replace(/\s+/g, " ").trim() : tidySummary(r.SUMMARY, name),
    fault_type: kind === "fault" ? (r.ATTR_VALUE7 ?? "").trim() : "",
    cfs: (r.ATTR_VALUE17 ?? "").trim(),
    task_order_no: (r.TASK_ORDER_NO ?? "").trim(),
    workorder_no: (r.WORKORDER_NO ?? "").trim(),
    priority: (r.PRIORITY_NAME || r.PRIORITY || "").trim(),
    landline: (r.ATTR_VALUE18 ?? "").trim(),
    name,
    mobile: firstMobile(r.ATTR_VALUE2),
    address: cleanAddress(r.ADDRESS),
    exchange_code: (r.AREA_CODE ?? "").trim().toUpperCase(),
    task: shortTask(r.TASK_CODE_NAME ?? ""),
    bsnl_status: (r.DISPLAY_STATUS ?? "").trim().toUpperCase(),
    ordered_at: istTime(r.ATTR_VALUE6) ?? istTime(r.CREATE_DATE),
    deadline: istTime(r.EXCEPTION_DATE),
    lat: (r.LATITUDE ?? "").trim(),
    lng: (r.LONGITUDE ?? "").trim(),
  };
}

/** What the extension sends back. */
export type ExtensionReply =
  | { ok: true; rows: ZsmartRow[]; complete: boolean; kinds?: ("provision" | "fault")[] }
  | { ok: false; code: "NO_EXTENSION" | "OLD_EXTENSION" | "NO_TAB" | "NOT_LOGGED_IN" | "FAILED"; message?: string };

const APP = "netdesk-app";
const EXT = "netdesk-bsnl-ext";

/** Sends a message to the extension's content script and waits for its reply. */
function ask<T>(type: string, payload: object, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve(null);
    }, timeoutMs);
    function onMessage(e: MessageEvent) {
      if (e.source !== window || e.data?.source !== EXT || e.data?.id !== id) return;
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(e.data as T);
    }
    window.addEventListener("message", onMessage);
    window.postMessage({ source: APP, type, id, ...payload }, window.location.origin);
  });
}

/**
 * Reads every pending order (Prepare and In Progress) from the open ZSmart tab:
 * the Provision list (OSS_IOM) and the Fault list (OSS_OFM). `kinds` names the
 * lists that were read in full.
 */
export async function readBsnlOrders(): Promise<ExtensionReply> {
  const pong = await ask<{ version?: string }>("BSNL_PING", {}, 1500);
  if (!pong) return { ok: false, code: "NO_EXTENSION" };
  if (!versionAtLeast(pong.version ?? "0", MIN_EXTENSION_VERSION)) return { ok: false, code: "OLD_EXTENSION" };
  const reply = await ask<ExtensionReply>("BSNL_FETCH", { teamIds: BSNL_TEAM_IDS }, 120_000);
  return reply ?? { ok: false, code: "FAILED", message: "The BSNL portal took too long to answer. Try again." };
}
