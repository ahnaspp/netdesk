import Link from "next/link";
import { ChevronRight, MapPin, Navigation, Phone } from "lucide-react";
import type { TicketSummary } from "@/lib/types";
import { directionsLink } from "@/lib/geo";
import { contactNumber, planLabel, ticketContact, timeAgo } from "@/lib/format";
import { StatusBadge, TypeTag } from "@/components/StatusBadge";
import { TicketTypeIcon } from "@/components/TicketTypeIcon";
import { VisitDateLine } from "@/components/VisitDateLine";
import { BsnlTag } from "@/components/Bsnl";

/**
 * Field staff ticket card. Open tickets get Go to location and Contact
 * buttons on the card itself, so the most common actions are one tap away.
 * Go to location only works when the customer has a saved map location.
 */
export function TicketCard({ ticket, href }: { ticket: TicketSummary; href?: string }) {
  const onsite = ticket.status === "in_progress";
  const open = ticket.status === "assigned" || ticket.status === "revisit" || onsite;
  const contact = ticketContact(ticket);

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-surface ${
        onsite ? "border-primary ring-1 ring-primary" : "border-line"
      }`}
    >
      <Link
        href={href ?? `/field/tickets/${ticket.id}`}
        className="flex gap-3 p-4 transition-colors active:bg-surface-2 lg:hover:bg-surface-2"
      >
        <TicketTypeIcon type={ticket.type} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-muted">
                {ticket.ticketNo}
                {ticket.issueType ? `, ${ticket.issueType.name}` : ticket.plan ? `, ${planLabel(ticket.plan)}` : ""}
              </p>
              <p className="mt-0.5 truncate text-[17px] font-semibold">{contact.name}</p>
            </div>
            <ChevronRight className="mt-3 size-5 shrink-0 text-muted/60" />
          </div>
          <p className="mt-0.5 font-mono text-sm tabular-nums text-ink/80">
            {contact.subline}
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            <span className="line-clamp-2">
              {contact.address}
              {ticket.area && `, ${ticket.area.name}`}
            </span>
          </p>
          {open && <VisitDateLine ticket={ticket} className="mt-2" />}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <TypeTag type={ticket.type} />
            <StatusBadge status={ticket.status} />
            {ticket.bsnl && <BsnlTag bsnl={ticket.bsnl} />}
            {ticket.closedAt && <span className="text-xs text-muted">Closed {timeAgo(ticket.closedAt)}</span>}
          </div>
        </div>
      </Link>

      {open && (
        <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-3">
          {ticket.customer?.location ? (
            <a
              href={directionsLink(ticket.customer.location.lat, ticket.customer.location.lng)}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold text-ink active:bg-surface-2"
            >
              <Navigation className="size-[18px] text-primary" /> Go to location
            </a>
          ) : (
            // No saved map location: an address alone can send staff to the wrong place.
            <span
              aria-disabled="true"
              title="No map location saved for this customer"
              className="flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-dashed border-line font-semibold text-muted/70"
            >
              <Navigation className="size-[18px]" /> No location
            </span>
          )}
          <a
            href={`tel:${contactNumber(contact)}`}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-ink active:brightness-95"
          >
            <Phone className="size-[18px]" /> Contact
          </a>
        </div>
      )}
    </div>
  );
}
