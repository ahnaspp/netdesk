// Per-client settings. Each client has their own Vercel project, and these come
// from its Environment Variables (see CLIENTS.md). Left unset, the values below
// are used, so the app still runs as NetDesk.

const env = (value: string | undefined) => value?.trim() || undefined;

/** The app's name: sidebar, login, browser tab, home screen. */
export const APP_NAME = env(process.env.NEXT_PUBLIC_APP_NAME) ?? "NetDesk";
export const APP_SHORT_NAME = APP_NAME;

/**
 * The client's logo folder in public/brands/<brand>/ (logo.svg and the app
 * icons). Unset: the letter logo and the icons in public/icons/.
 */
const brand = env(process.env.NEXT_PUBLIC_BRAND)?.toLowerCase();
export const BRAND = brand && /^[a-z0-9-]+$/.test(brand) ? brand : undefined;
export const BRAND_ICONS = BRAND ? `/brands/${BRAND}` : "/icons";
export const BRAND_LOGO = BRAND ? `/brands/${BRAND}/logo.svg` : null;

/** Colour of the phone's top bar when the app is opened from the home screen. */
export const THEME_COLOR = env(process.env.NEXT_PUBLIC_THEME_COLOR) ?? "#0e5bd8";

/** The BSNL teams whose orders Refresh from BSNL imports (List Monitor's Team filter). */
export const BSNL_TEAM_IDS = (env(process.env.NEXT_PUBLIC_BSNL_TEAM_IDS) ?? "1160987,1173025,1311278,1164464")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

/**
 * Where the map opens when picking a customer's location and nothing is saved
 * yet: the middle of the service area, as "latitude,longitude".
 */
export const DEFAULT_MAP_CENTER: [number, number] = (() => {
  const [lat, lng] = (env(process.env.NEXT_PUBLIC_MAP_CENTER) ?? "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? [lat, lng] : [11.2357, 76.0512]; // Areekode
})();
