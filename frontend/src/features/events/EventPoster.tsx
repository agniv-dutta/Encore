import { format, isSameDay } from "date-fns";
import { useId, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { CategoryTag } from "@/components/CategoryTag";
import { Countdown } from "@/components/Countdown";
import { SeatStrip } from "@/components/SeatStrip";
import { Stamp } from "@/components/Stamp";
import type { EventRead } from "@/lib/api";
import { hasStarted } from "@/lib/clock";
import { formatPrice } from "@/lib/format";
import { deterministicTilt } from "@/lib/tilt";

const BAND_ACCENT: Record<EventRead["category"], string> = {
  concert: "bg-vermilion text-ink",
  conference: "bg-pine text-paper",
  sports: "bg-mustard text-ink",
  theatre: "bg-pink text-ink",
};

export interface EventPosterProps {
  event: EventRead;
  featured?: boolean;
  now?: Date;
  onBook?: (event: EventRead) => void;
}

export function EventPoster({
  event,
  featured = false,
  now = new Date(),
  onBook,
}: EventPosterProps) {
  const startsAt = new Date(event.starts_at);
  const tilt = deterministicTilt(event.id);
  const isToday = isSameDay(startsAt, now);
  // Server flags win under clock skew; the local clock keeps the state live.
  const started = event.has_started || hasStarted(event.starts_at, now);
  const soldOut = event.is_sold_out || event.seats_available <= 0;
  const totalSeats = Math.max(0, event.total_seats);
  const seatsLeft = Math.max(0, Math.min(event.seats_available, totalSeats));
  const isLowStock =
    seatsLeft > 0 && (seatsLeft <= 10 || seatsLeft / Math.max(1, totalSeats) <= 0.1);
  const seatSummary = soldOut
    ? "No seats left"
    : isLowStock
      ? `Last ${seatsLeft} seat${seatsLeft === 1 ? "" : "s"}`
      : `${seatsLeft} left`;
  const reasonId = useId();

  const disabledReason = started ? "Doors closed" : soldOut ? "Sold out" : null;

  const style = {
    "--poster-tilt": `${tilt}deg`,
  } as CSSProperties;

  return (
    <article
      data-event-state={started ? "started" : soldOut ? "sold-out" : "available"}
      data-tilt={String(tilt)}
      style={style}
      className={`poster-tilt deckle-edge relative z-0 flex min-h-[22rem] flex-col border-2 border-ink bg-paper-deep p-5 shadow-[4px_4px_0_var(--ink)] hover:z-10 focus-within:z-10 lg:-m-2 ${
        featured ? "lg:col-span-2 lg:min-h-[24rem]" : ""
      } ${started ? "poster-bleached" : ""}`.trim()}
    >
      {started ? (
        <div
          data-stamp-placement="center"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
        >
          <Stamp text="DOORS CLOSED" tone="ink" size="lg" tilt={-8} />
        </div>
      ) : soldOut ? (
        <div
          data-stamp-placement="center"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6"
        >
          <Stamp text="SOLD OUT" tone="vermilion" size="lg" slam tilt={-12} />
        </div>
      ) : null}

      <div className="flex-1 pb-5">
        <div
          className={`halftone-band -mx-5 -mt-5 mb-4 flex items-center justify-between border-b-2 border-ink px-5 py-2 ${BAND_ACCENT[event.category]}`}
        >
          <span className="font-mono text-xs font-semibold uppercase tracking-widest">
            {featured ? (isToday ? "Tonight's bill" : "Next up") : event.code}
          </span>
          <span className="font-mono text-xs font-semibold uppercase">
            {format(startsAt, "HH:mm")}
          </span>
        </div>

        <div className="relative z-20 flex items-start justify-between gap-4 border-b-2 border-dashed border-ink pb-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-6xl font-extrabold leading-none">
              {format(startsAt, "dd")}
            </span>
            <span className="font-mono text-sm font-semibold uppercase tracking-wider">
              {format(startsAt, "MMM")}
            </span>
          </div>
          <CategoryTag category={event.category} />
        </div>

        <h3 className="overprint-title mt-3 font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-tight">
          <Link
            to={`/wall?q=${encodeURIComponent(event.name)}`}
            title={event.name}
            className="focus-ring line-clamp-3 inline-block [overflow-wrap:anywhere] hover:underline"
          >
            {event.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 font-serif text-lg italic [overflow-wrap:anywhere]">
          {event.venue}
        </p>
      </div>

      <div className="relative z-20 mt-auto space-y-3 border-t-2 border-ink pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-lg font-semibold">{formatPrice(event.ticket_price)}</span>
          <Countdown to={event.starts_at} now={now} prefix="Doors" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SeatStrip total={event.total_seats} available={event.seats_available} />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider">
            {seatSummary}
          </span>
        </div>
        {onBook ? (
          <div className="space-y-1 pt-1">
            <Button
              variant="vermilion"
              disabled={Boolean(disabledReason)}
              aria-describedby={disabledReason ? reasonId : undefined}
              onClick={() => onBook(event)}
              className="w-full"
            >
              {disabledReason ?? "Book"}
            </Button>
            {disabledReason ? (
              <p id={reasonId} className="sr-only">
                {disabledReason}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}
