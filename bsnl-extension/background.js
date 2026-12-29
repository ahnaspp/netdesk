// NetDesk BSNL Sync: reads pending orders from the BSNL ZSmart List Monitor,
// inside a ZSmart tab the staff member is already logged in to. It only reads
// (the same requests the List Monitor page makes) and stores nothing.

const PORTAL_TABS = "https://wsc.cdr.bsnl.co.in/*";

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "BSNL_FETCH") return;
  // Only NetDesk pages (where content.js runs) can ask.
  if (!sender.tab || !sender.url) return;
  readOrders(msg.teamIds).then(sendResponse, (e) => sendResponse({ ok: false, code: "FAILED", message: String(e?.message ?? e) }));
  return true; // answer asynchronously
});

async function readOrders(teamIds) {
  const tabs = await chrome.tabs.query({ url: PORTAL_TABS });
  if (!tabs.length) return { ok: false, code: "NO_TAB" };
  let last = { ok: false, code: "NOT_LOGGED_IN" };
  for (const tab of tabs) {
    try {
      const [run] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readListMonitor, args: [teamIds] });
      if (run?.result?.ok) return run.result;
      if (run?.result) last = run.result;
    } catch (e) {
      last = { ok: false, code: "FAILED", message: String(e?.message ?? e) };
    }
  }
  return last;
}

// Runs inside the ZSmart tab, so requests go out with that tab's login.
async function readListMonitor(teamIds) {
  const FIELDS = [
    "REQUEST_NO", "ATTR_VALUE18", "ATTR_VALUE3", "ATTR_VALUE2", "ADDRESS", "AREA_CODE", "TASK_CODE", "TASK_CODE_NAME",
    "DISPLAY_STATUS", "ATTR_VALUE6", "CREATE_DATE", "EXCEPTION_DATE", "LATITUDE", "LONGITUDE",
    "SUMMARY", "ATTR_VALUE17", "TASK_ORDER_NO", "WORKORDER_NO", "PRIORITY", "PRIORITY_NAME", "ATTR_VALUE7",
  ];
  // List Monitor's two lists: Provision (OSS_IOM) and Fault (OSS_OFM).
  const LISTS = [
    { kind: "provision", system: "OSS_IOM" },
    { kind: "fault", system: "OSS_OFM" },
  ];
  const STATUSES = ["NEW", "PROCESSING"]; // Prepare and In Progress
  const PAGE_SIZE = 20;
  const base = { AREA_ID: ["-2"], TEAM_ID: teamIds, NO_RECURSIVE: "Y", ssaList: [], circleList: [], qryMode: "N" };
  class LoggedOut extends Error {}

  const get = async (obj) => {
    const url = "/portal/wfm/listMonitor/v1?listMonitorObj=" + encodeURIComponent(JSON.stringify(obj)) + "&_=" + Date.now();
    const res = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
    if (res.status === 401 || res.status === 403) throw new LoggedOut();
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // The login page comes back as HTML once the session has ended.
      throw new LoggedOut();
    }
    if (!res.ok) throw new Error(`BSNL portal error ${res.status}`);
    return data;
  };
  const pick = (row, kind) => ({
    ...Object.fromEntries(FIELDS.filter((f) => row[f] != null).map((f) => [f, String(row[f])])),
    _KIND: kind,
  });

  try {
    const rows = new Map();
    const kinds = []; // lists read in full
    for (const list of LISTS) {
      let complete = true;
      for (const status of STATUSES) {
        let got = 0;
        let total = 0;
        for (let page = 1; page <= 100; page++) {
          const data = await get({
            FUNCTION_TYPE: "PAGE", PAGE_SIZE, PAGE_INDEX: page, DISPLAY_STATUS: [status], SYSTEM_ID: list.system, ...base,
          });
          if (!data || !Array.isArray(data.DR)) {
            if (page === 1 && data && data.COUNT === 0) break;
            throw new LoggedOut();
          }
          total = Number(data.COUNT) || 0;
          for (const r of data.DR) if (r.REQUEST_NO) rows.set(r.REQUEST_NO, pick(r, list.kind));
          got += data.DR.length;
          if (data.DR.length === 0 || got >= total) break;
        }
        if (got < total) complete = false;
      }
      if (complete) kinds.push(list.kind);
    }
    return { ok: true, rows: [...rows.values()], complete: kinds.length === LISTS.length, kinds };
  } catch (e) {
    if (e instanceof LoggedOut) return { ok: false, code: "NOT_LOGGED_IN" };
    return { ok: false, code: "FAILED", message: String(e?.message ?? e) };
  }
}
