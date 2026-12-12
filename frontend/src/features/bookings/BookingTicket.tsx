import { format } from "date-fns";
import { Stamp } from "@/components/Stamp";
import type { BookingMeRead } from "@/lib/api";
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

  return (
    <article
      data-ticket-state={isVoid ? "void" : "valid"}
      className={`relative border-2 border-ink bg-paper-deep shadow-[4px_4px_0_var(--ink)] ${isVoid ? "ticket-torn" : ""}`}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-vermilion-deep">
              {code} {"\u00b7"} {booking.status}
            </p>
            <h3 className="mt-1 font-display text-3xl uppercase leading-none tracking-tight">
              {booking.event.name}
            </h3>
            <p className="mt-1 font-serif text-base italic">{booking.event.venue}</p>
          </div>
        </div>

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
            <dd className="font-semibold">{format(bookedAt, "dd MMM yyyy")}</dd>
          </div>
        </dl>
      </div>

      <div
        data-ticket-perforation
        className={`perforation-line ${isVoid ? "my-1 border-y-2 border-dashed border-ink" : ""}`}
      />

      <footer
        data-ticket-stub
        className={`ticket-stub px-5 py-3 ${isVoid ? "ticket-stub-torn" : ""}`}
      >
        <div className="flex items-center justify-between gap-3 font-mono text-xs uppercase">
          <span>
            {code} {"\u00b7"} {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
          </span>
          {isVoid ? <Stamp text="VOID" tone="vermilion" tilt={-10} /> : null}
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
            {isVoid ? "Torn stub — voided" : "Stub closed"}
          </div>
        )}
      </footer>
    </article>
  );
}
