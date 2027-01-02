import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT_NAME, BRAND_ICONS, THEME_COLOR } from "@/lib/config";

// Makes "Add to Home screen" open the app full screen, without the browser bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: "Installations, complaints and enquiries for field and office staff.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef2f5",
    theme_color: THEME_COLOR,
    icons: [
      { src: `${BRAND_ICONS}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${BRAND_ICONS}/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${BRAND_ICONS}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
