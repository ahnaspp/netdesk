import type { GeoPoint } from "@/lib/types";

export class LocationError extends Error {}

/**
 * Reads the device's current position for attendance.
 *
 * Browsers only allow location on HTTPS (or localhost). When you test on a
 * phone over your local network (http://192.168.x.x), location is blocked,
 * so in development only, a sample position is returned instead.
 */
export function getCurrentLocation(): Promise<GeoPoint> {
  if (typeof window === "undefined") {
    return Promise.reject(new LocationError("Location is only available in the browser."));
  }

  if (!window.isSecureContext && process.env.NODE_ENV === "development") {
    console.warn("Insecure context: using a sample location for development.");
    return Promise.resolve({ lat: 11.2357, lng: 76.0512, accuracy: 999 });
  }

  if (!("geolocation" in navigator)) {
    return Promise.reject(new LocationError("This browser can't share your location."));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new LocationError(
              "Location is turned off for this app. Allow location in your browser settings, then try again.",
            ),
          );
        } else if (err.code === err.TIMEOUT) {
          reject(new LocationError("Couldn't get your location in time. Move to an open area and try again."));
        } else {
          reject(new LocationError("Couldn't get your location. Check that GPS is on and try again."));
        }
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}

export const mapsLink = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** Opens turn-by-turn directions to a saved customer location. */
export const directionsLink = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Reads a location from a pasted Google Maps link or plain coordinates, such
 * as "11.2357, 76.0512", a WhatsApp location link or a link copied from the
 * browser. Returns null if no coordinates can be found.
 */
export function parseLocation(text: string): { lat: number; lng: number } | null {
  let t = text.trim();
  try {
    t = decodeURIComponent(t); // turns %2C back into a comma
  } catch {
    // Not URL-encoded; use as typed.
  }
  t = t.replace(/\s+/g, " ");
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // exact pin inside a place link
    /[?&](?:q|query|ll|destination|daddr|center)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, // map view centre
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/, // plain "lat, lng"
    /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/, // coordinates anywhere in the text
  ];
  for (const p of patterns) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (valid(lat, lng)) return { lat: round(lat), lng: round(lng) };
    }
  }
  return null;
}

/** Short share links hide the coordinates until they're opened. */
export const isShortMapsLink = (text: string) => /(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(text);
