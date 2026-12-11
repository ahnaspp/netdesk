"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, Crosshair, ExternalLink, MapPin, MapPinned, X } from "lucide-react";
import { DEFAULT_MAP_CENTER } from "@/lib/config";
import { getCurrentLocation, isShortMapsLink, mapsLink, parseLocation } from "@/lib/geo";
import type { LatLng } from "@/lib/types";
import { Button, ErrorNote } from "@/components/ui";

// Leaflet only runs in the browser, and only pages that show a map load it.
const LeafletMap = dynamic(() => import("@/components/LeafletMap").then((m) => m.LeafletMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-surface-2" />,
});

/**
 * Optional exact location of the customer's house. Office staff can tap it on
 * a map, paste a Google Maps link or coordinates (for example a location the
 * customer shared on WhatsApp), or use their own position when on site.
 */
export function LocationField({
  value,
  onChange,
  label = "Location on map",
  place = "house",
  optional = true,
}: {
  value: LatLng | null;
  onChange: (v: LatLng | null) => void;
  label?: string;
  /** What the pin marks, used in hints: "house", "exchange". */
  place?: string;
  optional?: boolean;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState<LatLng | null>(value);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openPicker = (start: LatLng | null, message: string | null = null) => {
    setDraft(start);
    setNote(message);
    setError(null);
    setPickerOpen(true);
  };

  const locateMe = async (thenOpen: boolean) => {
    setError(null);
    setLocating(true);
    try {
      const p = await getCurrentLocation();
      const here = { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
      const message =
        p.accuracy > 100
          ? `Approximate (about ${p.accuracy} m). Drag the pin onto the ${place}.`
          : `Check the pin is on the ${place}, then save.`;
      if (thenOpen) openPicker(here, message);
      else {
        setDraft(here);
        setNote(message);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const applyPaste = () => {
    setError(null);
    const text = pasteText.trim();
    if (!text) return;
    if (isShortMapsLink(text)) {
      return setError("Short links can't be read. Open the link and copy the full address.");
    }
    const p = parseLocation(text);
    if (!p) return setError("No location found. Paste a Google Maps link or coordinates like 11.2357, 76.0512.");
    setPasteText("");
    setPasteOpen(false);
    openPicker(p, `Check the pin is on the ${place}, then save.`);
  };

  return (
    <div>
      <p className="text-[15px] font-medium">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </p>

      {value ? (
        <div className="mt-2 overflow-hidden rounded-xl border border-line">
          <LeafletMap key={`${value.lat},${value.lng}`} value={value} center={DEFAULT_MAP_CENTER} className="h-40 w-full" />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line bg-surface px-3 py-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium text-green">
              <MapPinned className="size-4 shrink-0" />
              <span className="truncate tabular-nums">
                {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
              </span>
            </span>
            <a
              href={mapsLink(value.lat, value.lng)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-10 items-center gap-1 text-sm font-semibold text-primary"
            >
              <ExternalLink className="size-4" /> Open in Maps
            </a>
          </div>
          <div className="grid grid-cols-2 border-t border-line">
            <button
              type="button"
              onClick={() => openPicker(value)}
              className="min-h-11 bg-surface text-[15px] font-semibold text-primary active:bg-surface-2"
            >
              Change
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="min-h-11 border-l border-line bg-surface text-[15px] font-semibold text-red active:bg-surface-2"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 rounded-xl border-2 border-dashed border-line p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="secondary" onClick={() => openPicker(null)}>
              <MapPin className="size-5 text-primary" /> Pick on map
            </Button>
            <Button type="button" variant="secondary" loading={locating} onClick={() => locateMe(true)}>
              {!locating && <Crosshair className="size-5 text-primary" />} I&rsquo;m at the {place}
            </Button>
          </div>
          {pasteOpen ? (
            <div className="mt-3">
              <label className="block">
                <span className="text-sm font-medium">Google Maps link or coordinates</span>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={2}
                  autoFocus
                  placeholder="https://maps.google.com/?q=11.2357,76.0512"
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 outline-none focus:border-primary"
                />
              </label>
              <div className="mt-2 flex gap-2">
                <Button type="button" variant="secondary" className="flex-1 sm:flex-none" onClick={() => setPasteOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" className="flex-1 sm:flex-none" onClick={applyPaste}>
                  Find on map
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPasteOpen(true);
                setError(null);
              }}
              className="mt-2 flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary"
            >
              <ClipboardPaste className="size-4" /> Paste a Google Maps link
            </button>
          )}
        </div>
      )}

      {error && !pickerOpen && (
        <div className="mt-2">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {pickerOpen && (
        <MapPickerOverlay
          place={place}
          draft={draft}
          note={note}
          error={error}
          locating={locating}
          onDraft={(p) => {
            setDraft(p);
            setNote(null);
          }}
          onLocate={() => locateMe(false)}
          onCancel={() => {
            setPickerOpen(false);
            setError(null);
          }}
          onSave={() => {
            onChange(draft);
            setPickerOpen(false);
            setError(null);
          }}
        />
      )}
    </div>
  );
}

function MapPickerOverlay({
  place = "house",
  draft,
  note,
  error,
  locating,
  onDraft,
  onLocate,
  onCancel,
  onSave,
}: {
  place?: string;
  draft: LatLng | null;
  note: string | null;
  error: string | null;
  locating: boolean;
  onDraft: (p: LatLng) => void;
  onLocate: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancelRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 lg:bg-black/40 lg:p-8" onClick={(e) => e.target === e.currentTarget && onCancel()}>
    <div
      className="flex h-full flex-col bg-bg lg:mx-auto lg:max-w-5xl lg:rounded-3xl lg:border lg:border-line lg:shadow-2xl"
      role="dialog"
      aria-modal
      aria-label="Pick location"
    >
      <div className="flex items-center gap-2 border-b border-line bg-surface px-2 pt-safe lg:rounded-t-3xl">
        <button
          type="button"
          onClick={onCancel}
          className="grid size-11 place-items-center rounded-full text-muted active:bg-surface-2"
          aria-label="Cancel"
        >
          <X className="size-6" />
        </button>
        <div className="min-w-0 flex-1 py-2">
          <p className="text-[17px] font-semibold">Pick location</p>
          <p className="truncate text-sm text-muted">
            {note ?? (draft ? "Drag the pin or tap to move it." : `Tap the map on the ${place === "house" ? "customer's house" : place}.`)}
          </p>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <LeafletMap value={draft} center={DEFAULT_MAP_CENTER} onPick={onDraft} className="absolute inset-0 h-full w-full" />
        <button
          type="button"
          onClick={onLocate}
          disabled={locating}
          className="absolute bottom-4 right-4 z-[500] flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-[15px] font-semibold text-primary shadow-lg disabled:opacity-60"
        >
          <Crosshair className={`size-5 ${locating ? "animate-spin" : ""}`} /> My location
        </button>
      </div>

      <div className="border-t border-line bg-surface px-4 py-3 pb-safe lg:rounded-b-3xl">
        {error && (
          <div className="mb-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="flex gap-2 pb-1">
          <Button type="button" variant="secondary" className="flex-1 lg:flex-none" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" className="flex-1 lg:min-w-48 lg:flex-none" disabled={!draft} onClick={onSave}>
            Save location
          </Button>
        </div>
      </div>
    </div>
    </div>
  );
}

/**
 * The map picker on its own, for updating a saved location (field staff on a
 * job). Opens at `initial`; "My location" moves the pin to the phone's GPS.
 */
export function MapPicker({
  initial,
  onCancel,
  onSave,
}: {
  initial: LatLng | null;
  onCancel: () => void;
  onSave: (p: LatLng) => Promise<void>;
}) {
  const [draft, setDraft] = useState<LatLng | null>(initial);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const locate = async () => {
    setError(null);
    setLocating(true);
    try {
      const p = await getCurrentLocation();
      setDraft({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 });
      setNote(p.accuracy > 100 ? `Approximate (about ${p.accuracy} m). Drag the pin onto the house.` : null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <MapPickerOverlay
      draft={draft}
      note={note}
      error={error}
      locating={locating}
      onDraft={(p) => {
        setDraft(p);
        setNote(null);
      }}
      onLocate={locate}
      onCancel={onCancel}
      onSave={async () => {
        if (!draft) return;
        try {
          await onSave(draft);
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    />
  );
}
