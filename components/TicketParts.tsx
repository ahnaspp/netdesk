import { CheckCircle2, Clock, MapPin, RotateCcw } from "lucide-react";
import { mapsLink } from "@/lib/geo";
import { formatDateTime, formatDuration, formatTime } from "@/lib/format";
import type { GeoPoint, WorkLog } from "@/lib/types";
import { Card } from "@/components/ui";

// Pieces shared by the field and office ticket screens.

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <span className="text-[15px] text-muted">{label}</span>
      <span className={`text-right text-[15px] ${strong ? "font-semibold tabular-nums" : ""}`}>{value}</span>
    </div>
  );
}

export function LocationLink({ point }: { point: GeoPoint }) {
  return (
    <a
      href={mapsLink(point.lat, point.lng)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-primary"
    >
      <MapPin className="size-3.5" /> Location
      {point.accuracy > 100 && <span className="text-muted">(approx.)</span>}
    </a>
  );
}

export function VisitCard({ log }: { log: WorkLog }) {
  const active = log.endTime === null;
  return (
    <Card className={`p-4 ${active ? "border-primary" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Clock className="size-4 text-muted" />
          {formatDateTime(log.startTime)}
        </p>
        {active ? (
          <span className="text-sm font-semibold text-primary">In progress</span>
        ) : (
          <span className="text-sm text-muted">{formatDuration(log.startTime, log.endTime!)}</span>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-[15px]">
        <div>
          <dt className="text-sm text-muted">Onsite</dt>
          <dd className="font-medium">{formatTime(log.startTime)}</dd>
          <dd>
            <LocationLink point={log.start} />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Finished</dt>
          <dd className="font-medium">{log.endTime ? formatTime(log.endTime) : "–"}</dd>
          {log.end && (
            <dd>
              <LocationLink point={log.end} />
            </dd>
          )}
        </div>
      </dl>
      {log.outcome && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium">
          {log.outcome === "completed" ? (
            <>
              <CheckCircle2 className="size-4 text-green" /> Job completed
            </>
          ) : (
            <>
              <RotateCcw className="size-4 text-amber" /> Needs another visit
            </>
          )}
        </p>
      )}
      {log.note && <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[15px]">{log.note}</p>}
    </Card>
  );
}
