// NetDesk BSNL Sync: runs on NetDesk pages only. Passes NetDesk's
// "Refresh from BSNL" request to the extension and hands the orders back.
(() => {
  const APP = "netdesk-app";
  const EXT = "netdesk-bsnl-ext";
  const version = chrome.runtime.getManifest().version;
  const reply = (data) => window.postMessage({ source: EXT, ...data }, window.location.origin);

  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== window.location.origin) return;
    const msg = e.data;
    if (!msg || msg.source !== APP || typeof msg.id !== "string") return;

    if (msg.type === "BSNL_PING") {
      reply({ id: msg.id, version });
    } else if (msg.type === "BSNL_FETCH") {
      const teamIds = Array.isArray(msg.teamIds) ? msg.teamIds.filter((t) => /^\d{1,12}$/.test(String(t))).map(String) : [];
      chrome.runtime.sendMessage({ type: "BSNL_FETCH", teamIds }, (res) => {
        if (chrome.runtime.lastError || !res) {
          res = { ok: false, code: "FAILED", message: "The BSNL extension didn't answer. Reload this page and try again." };
        }
        reply({ id: msg.id, ...res });
      });
    }
  });
})();
