# NetDesk BSNL Sync (browser extension)

Lets office staff click **Refresh from BSNL** on the NetDesk Jobs page. The
extension reads the pending orders (Prepare and In Progress) from the BSNL
ZSmart **List Monitor**, in a ZSmart tab the staff member is already logged in
to. It only reads, stores nothing and never sees a BSNL password.

## Install (once on each office computer, Chrome or Edge)

Download it from NetDesk: Profile → BSNL extension → Download extension.

1. Unzip `netdesk-bsnl-extension.zip` into a folder that won't be deleted,
   for example `Documents\NetDesk BSNL`.
2. Open `chrome://extensions` (Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. Reload NetDesk.

## Use

1. Log in to the BSNL portal (https://wsc.cdr.bsnl.co.in/portal/) in one tab.
2. In NetDesk, open Jobs and click **Refresh from BSNL**.

## Settings in the code

- NetDesk addresses: `content_scripts.matches` in `manifest.json`.
- BSNL teams read: `BSNL_TEAM_IDS` in `lib/bsnl.ts` (NetDesk sends them).
- After changing files, click the reload icon on the extension in
  `chrome://extensions`.
- After changing files, also raise `version` in `manifest.json`, update
  `MIN_EXTENSION_VERSION` in `lib/bsnl.ts` if NetDesk needs the change, and
  rebuild the download: from the repo root,
  `rm public/netdesk-bsnl-extension.zip && zip -r public/netdesk-bsnl-extension.zip bsnl-extension`.
