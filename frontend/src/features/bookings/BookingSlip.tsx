import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { SeatStrip } from "@/components/SeatStrip";
import { ApiError, type BookingRead, type EventRead } from "@/lib/api";
import { formatPrice, multiplyMinorUnits, parsePrice } from "@/lib/format";
import { useBookTickets } from "./useBookTickets";

export interface BookingSlipProps {
  event: EventRead | null;
  onClose: () => void;
}

export function BookingSlip({ event, onClose }: BookingSlipProps) {
  const [rawQty, setRawQty] = useState("1");
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [printed, setPrinted] = useState<BookingRead | null>(null);
  const qtyInputId = useId();
  const mutation = useBookTickets();
  const queryClient = useQueryClient();

  useEffect(() => {
    setRawQty("1");
    setQtyError(null);
    setServerError(null);
    setPrinted(null);
  }, [event?.id]);

  if (!event) {
    return null;
  }

  const maxSeats = event.is_sold_out
    ? 0
    : Math.max(0, Math.min(event.seats_available, event.total_seats));
  const parsedNum = Number(rawQty);
  const isValidInt = Number.isInteger(parsedNum) && rawQty.trim() !== "";
  const effectiveQty = isValidInt && parsedNum >= 1 ? Math.min(parsedNum, Math.max(1, maxSeats)) : 1;
  const unitMinor = parsePrice(event.ticket_price);
  const totalFormatted = formatPrice(multiplyMinorUnits(unitMinor, effectiveQty));
  const rangeLabel = `1 to ${maxSeats} ${maxSeats === 1 ? "ticket" : "tickets"}`;

  function updateQty(nextRaw: string) {
    setRawQty(nextRaw);
    setServerError(null);
    const num = Number(nextRaw);
    if (!nextRaw.trim() || !Number.isInteger(num)) {
      setQtyError("Enter a whole number of tickets");
      return;
    }
    if (num < 1) {
      setQtyError("At least 1 ticket");
      return;
    }
    if (num > maxSeats) {
      setQtyError(`Sorry, only ${maxSeats} left`);
      return;
    }
    setQtyError(null);
  }

  async function handleConfirm() {
    if (!event || qtyError || !isValidInt || parsedNum < 1 || parsedNum > maxSeats) {
      return;
    }
    setServerError(null);
    try {
      const booking = await mutation.mutateAsync({ eventId: event.id, tickets: parsedNum });
      setPrinted(booking);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setServerError("That show's been taken down");
          return;
        }
        if (err.status === 400 || err.status === 409 || err.status === 422) {
          setServerError(err.message);
          void queryClient.invalidateQueries({ queryKey: ["events"] });
          return;
        }
        setServerError(err.message);
        return;
      }
      setServerError("Box office unreachable. Try again.");
    }
  }

  return (
    <Dialog open={Boolean(event)} onClose={onClose} title="Booking slip">
      {printed ? (
        <div className="space-y-4">
          <div className="h-3 w-full border-y-2 border-ink bg-ink" aria-hidden="true" />
          <div className="animate-ticket-print border-2 border-ink bg-paper-deep p-5 shadow-[4px_4px_0_var(--ink)]">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-pine">
              Printed Stub {"\u00b7"} #ENC-{String(printed.id).padStart(4, "0")}
            </p>
            <h4 className="mt-1 font-display text-3xl uppercase">{event.name}</h4>
            <p className="font-serif text-base italic">{event.venue}</p>
            <div className="perforation-line my-3" />
            <div className="flex items-baseline justify-between font-mono text-sm">
              <span>
                {printed.tickets} {printed.tickets === 1 ? "ticket" : "tickets"}
              </span>
              <span className="font-semibold">{formatPrice(printed.total_price)}</span>
            </div>
          </div>
          <Button variant="ink" onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      ) : (
        <div className="booking-slip space-y-4 border-2 border-ink bg-paper-deep p-4">
          <div className="border-b-2 border-dashed border-ink pb-3">
            <p className="font-display text-3xl uppercase">{event.name}</p>
            <p className="font-serif text-base italic">{event.venue}</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-wide">
              {format(new Date(event.starts_at), "EEE dd MMM yyyy \u00b7 HH:mm")}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs uppercase">
              <span>{formatPrice(event.ticket_price)} each</span>
              <span>{rangeLabel}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <SeatStrip total={event.total_seats} available={maxSeats} />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                {maxSeats} left
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={qtyInputId}
              className="block font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Tickets
            </label>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                aria-label="Decrease tickets"
                disabled={effectiveQty <= 1}
                onClick={() => updateQty(String(Math.max(1, effectiveQty - 1)))}
              >
                −
              </Button>
              <input
                id={qtyInputId}
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                value={rawQty}
                onChange={(e) => updateQty(e.target.value)}
                className="focus-ring min-h-[44px] w-20 border-2 border-ink bg-paper px-3 py-2 text-center font-mono text-base font-semibold"
              />
              <Button
                variant="ghost"
                aria-label="Increase tickets"
                disabled={effectiveQty >= maxSeats}
                onClick={() => updateQty(String(Math.min(maxSeats, effectiveQty + 1)))}
              >
                +
              </Button>
            </div>
            {qtyError ? (
              <p role="alert" className="font-mono text-xs font-semibold text-vermilion-deep">
                {qtyError}
              </p>
            ) : null}
          </div>

          <div className="flex items-baseline justify-between border-y-2 border-ink py-3 font-mono">
            <span className="text-xs uppercase tracking-wider">Total</span>
            <span aria-live="polite" className="text-xl font-bold">
              {totalFormatted}
            </span>
          </div>

          {serverError ? (
            <p
              role="alert"
              className="border-2 border-ink bg-vermilion/20 px-3 py-2 font-mono text-xs font-semibold"
            >
              {serverError}
            </p>
          ) : null}

          <Button
            variant="vermilion"
            loading={mutation.isPending}
            loadingLabel="Printing…"
            disabled={Boolean(qtyError) || !isValidInt || parsedNum < 1 || parsedNum > maxSeats}
            onClick={() => void handleConfirm()}
            className="w-full"
          >
            Confirm booking
          </Button>
        </div>
      )}
    </Dialog>
  );
}
