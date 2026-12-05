"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LMap, Marker } from "leaflet";
import type { LatLng } from "@/lib/types";

// OpenStreetMap tiles: free and need no API key. Their usage policy suits a
// small team; for heavy use, switch the URL to a paid tile provider.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** A map pin drawn in CSS, so no marker image files are needed. */
const PIN_HTML = `<div style="position:relative;width:32px;height:40px">
  <div style="position:absolute;left:3px;top:0;width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#0e5bd8;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>
  <div style="position:absolute;left:12px;top:9px;width:8px;height:8px;border-radius:50%;background:#fff"></div>
</div>`;

/**
 * A Leaflet map with one pin. With `onPick`, tapping the map moves the pin
 * and the pin can be dragged. Without it, the map is a still preview.
 */
export function LeafletMap({
  value,
  center,
  onPick,
  zoom = 17,
  className = "",
}: {
  value: LatLng | null;
  /** Where to open when there's no pin yet. */
  center: [number, number];
  onPick?: (p: LatLng) => void;
  zoom?: number;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const placeRef = useRef<((p: LatLng) => void) | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const interactive = Boolean(onPick);

  // Create the map once. Leaflet needs the browser, so it's loaded here.
  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current) return;
      const start: [number, number] = value ? [value.lat, value.lng] : center;
      const m = L.map(el.current, {
        center: start,
        zoom: value ? zoom : 14,
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        boxZoom: false,
        keyboard: interactive,
        attributionControl: true,
      });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
      m.attributionControl.setPrefix(false);
      const icon = L.divIcon({ html: PIN_HTML, className: "", iconSize: [32, 40], iconAnchor: [16, 38] });

      const place = (p: LatLng) => {
        if (marker.current) marker.current.setLatLng([p.lat, p.lng]);
        else {
          marker.current = L.marker([p.lat, p.lng], { icon, draggable: interactive, keyboard: false }).addTo(m);
          marker.current.on("dragend", () => {
            const ll = marker.current!.getLatLng();
            pickRef.current?.({ lat: round(ll.lat), lng: round(ll.lng) });
          });
        }
      };
      placeRef.current = place;
      if (value) place(value);
      if (interactive) {
        m.on("click", (e) => {
          const p = { lat: round(e.latlng.lat), lng: round(e.latlng.lng) };
          place(p);
          pickRef.current?.(p);
        });
      }
      map.current = m;
      // The map may open inside a sheet that is still sizing itself.
      resize = new ResizeObserver(() => m.invalidateSize());
      resize.observe(el.current);
    })();
    return () => {
      cancelled = true;
      resize?.disconnect();
      map.current?.remove();
      map.current = null;
      marker.current = null;
      placeRef.current = null;
    };
    // The map is built once; later value changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow value changes made outside the map (e.g. "Use my location").
  useEffect(() => {
    const m = map.current;
    if (!m || !value) return;
    const cur = marker.current?.getLatLng();
    if (cur && cur.lat === value.lat && cur.lng === value.lng) return;
    placeRef.current?.(value);
    m.setView([value.lat, value.lng], Math.max(m.getZoom(), zoom));
  }, [value, zoom]);

  return <div ref={el} className={`z-0 overflow-hidden ${className}`} />;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
