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
    return Promise.resolve({ lat: 8.5241, lng: 76.9366, accuracy: 999 });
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

export const addressMapsLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
