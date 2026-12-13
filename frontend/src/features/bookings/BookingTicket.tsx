import { format } from "date-fns";
import { Stamp } from "@/components/Stamp";
import type { BookingMeRead } from "@/lib/api";
import { CATEGORY_BAND, CATEGORY_LABEL } from "@/lib/categoryBand";
import { formatPrice } from "@/lib/format";
import { TearToCancel } from "./TearToCancel";

export interface BookingTicketProps {
  booking: BookingMeRead;
  isCancelling: boolean;
  onCancel: (booking: BookingMeRead) => Promise<void>;
}

export function BookingTicket({ booking, isCancelling, onCancel }: BookingTicketProps) {
  const isVoid = booking.status === "cancelled";
  const startsAt = new Date(booking.event.starts_at);
  const bookedAt = new Date(booking.booked_at);
  const code = `#ENC-${String(booking.id).padStart(4, "0")}`;
  const ticketState = isVoid ? "void" : "valid";
  const halfStateClass = isVoid ? "ticket-void-half" : "";

  return (
    <article
      aria-label={`${booking.event.name} ticket${isVoid ? ", cancelled" : ""}`}
      data-ticket-state={ticketState}
      className={`relative border-2 border-ink bg-paper-deep shadow-[4px_4px_0_var(--ink)] ${isVoid ? "ticket-torn" : ""}`}
    >
      <div
        data-ticket-half="upper"
        data-ticket-state={ticketState}
        className={`ticket-half-upper ${halfStateClass}`.trim()}
      >
        <div
          data-category-band
          data-category={booking.event.category}
          className={`halftone-band flex items-center justify-between border-b-2 border-ink px-5 py-2 font-mono text-xs font-semibold uppercase tracking-widest ${CATEGORY_BAND[booking.event.category]}`}
        >
          <span>{CATEGORY_LABEL[booking.event.category]}</span>
          <span>{format(startsAt, "dd MMM · HH:mm")}</span>
        </div>

        <div className="p-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion-deep">
            {code} {"\u00b7"} {isVoid ? "Cancelled" : booking.status}
          </p>
          <h3 className="mt-1 font-display text-3xl uppercase leading-none tracking-tight">
            {booking.event.name}
          </h3>
          <p className="mt-1 font-serif text-base italic">{booking.event.venue}</p>

          <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-ink/30 pt-3 font-mono text-xs sm:grid-cols-4">
            <div>
              <dt className="opacity-70">Show</dt>
              <dd className="font-semibold">{format(startsAt, "dd MMM \u00b7 HH:mm")}</dd>
            </div>
            <div>
              <dt className="opacity-70">Qty</dt>
              <dd className="font-semibold">
                {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
              </dd>
            </div>
            <div>
              <dt className="opacity-70">Total</dt>
              <dd className="font-semibold">{formatPrice(booking.total_price)}</dd>
            </div>
            <div>
              <dt className="opacity-70">Booked</dt>
              <dd className="font-semibold">{format(bookedAt, "dd MMM yyyy \u00b7 HH:mm")}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div data-ticket-perforation className="perforation-line" />

      <footer
        data-ticket-stub
        data-ticket-half="stub"
        data-ticket-state={ticketState}
        className={`ticket-stub ticket-half-stub px-5 py-3 ${halfStateClass} ${isVoid ? "ticket-stub-torn" : ""}`.trim()}
      >
        <div className="flex items-center justify-between gap-3 font-mono text-xs uppercase">
          <span>
            {code} {"\u00b7"} {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
          </span>
          {isVoid ? <span className="font-semibold">Voided</span> : null}
        </div>
        {booking.can_cancel && !isVoid ? (
          <div className="pt-3">
            <TearToCancel
              eventName={booking.event.name}
              tickets={booking.tickets}
              isPending={isCancelling}
              onConfirm={() => onCancel(booking)}
            />
          </div>
        ) : (
          <div className="pt-2 font-mono text-xs uppercase opacity-75">
            {isVoid ? "Torn stub \u2014 voided" : "Stub closed"}
          </div>
        )}
      </footer>

      {isVoid ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
        >
          <Stamp text="VOID" tone="vermilion" size="lg" tilt={-10} />
        </div>
      ) : null}
    </article>
  );
}
