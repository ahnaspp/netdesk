"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { LatLng } from "@/lib/types";

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export type RoutePoint = LatLng & { label: string; color: string; outline?: boolean; title?: string };

const pinHtml = (label: string, color: string, outline?: boolean) =>
  outline
    ? `<div style="width:24px;height:24px;border-radius:50%;background:#fff;border:3px solid ${color};box-shadow:0 2px 6px rgba(0,0,0,.35);color:${color};font:700 11px/18px system-ui,sans-serif;text-align:center">${label}</div>`
    : `<div style="width:28px;height:28px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);color:#fff;font:700 13px/22px system-ui,sans-serif;text-align:center">${label}</div>`;

/** Labelled pins joined by a line, in order, zoomed to fit them all. */
export function RouteMap({ points, className = "" }: { points: RoutePoint[]; className?: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    let remove: (() => void) | null = null;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || points.length === 0) return;
      const m = L.map(el.current, { zoomControl: true, attributionControl: true });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
      m.attributionControl.setPrefix(false);
      const latlngs = points.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(latlngs, { color: "#0e5bd8", weight: 3, opacity: 0.6, dashArray: "6 6" }).addTo(m);
      points.forEach((p) => {
        const size = p.outline ? 24 : 28;
        const icon = L.divIcon({
          html: pinHtml(p.label, p.color, p.outline),
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        L.marker([p.lat, p.lng], { icon, keyboard: false, title: p.title }).addTo(m);
      });
      m.fitBounds(L.latLngBounds(latlngs), { padding: [40, 40], maxZoom: 16 });
      resize = new ResizeObserver(() => m.invalidateSize());
      resize.observe(el.current);
      remove = () => m.remove();
    })();
    return () => {
      cancelled = true;
      resize?.disconnect();
      remove?.();
    };
  }, [points]);

  return <div ref={el} className={`z-0 overflow-hidden ${className}`} />;
}
