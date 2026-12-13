import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { ApiError, type BookingMeRead } from "@/lib/api";
import { hasStarted } from "@/lib/clock";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { BookingTicket } from "./BookingTicket";
import { useCancelBooking } from "./useCancelBooking";
import { useMyBookings } from "./useMyBookings";

type StubTab = "upcoming" | "past";

export function StubDrawerPage() {
  useDocumentTitle("Stub Drawer \u00b7 Encore");
  const [activeTab, setActiveTab] = useState<StubTab>("upcoming");
  const [announcement, setAnnouncement] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const { data: bookings = [], isLoading, isError, refetch } = useMyBookings();
  const cancelMutation = useCancelBooking();

  const upcoming = bookings.filter(
    (b) => b.status === "confirmed" && !hasStarted(b.event.starts_at),
  );
  const pastAndVoid = bookings.filter(
    (b) => b.status === "cancelled" || hasStarted(b.event.starts_at),
  );

  const visible = activeTab === "upcoming" ? upcoming : pastAndVoid;

  async function handleCancel(booking: BookingMeRead) {
    setCancelError(null);
    setCancellingId(booking.id);
    try {
      await cancelMutation.mutateAsync(booking.id);
      setAnnouncement(
        `Booking cancelled, ${booking.tickets} ${booking.tickets === 1 ? "ticket" : "tickets"} returned`,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setCancelError(err.message);
      } else {
        setCancelError("Couldn't tear up that stub. Try again.");
      }
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section
      aria-label="Stub Drawer"
      aria-busy={isLoading ? "true" : "false"}
      className="space-y-6"
    >
      <header className="border-b-2 border-ink pb-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
          Your Tickets
        </p>
        <h2 className="font-display text-5xl uppercase tracking-tight">Stub Drawer</h2>
      </header>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {cancelError ? (
        <div
          role="alert"
          className="border-2 border-ink bg-vermilion/20 px-4 py-3 font-mono text-xs font-semibold"
        >
          {cancelError}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Stub categories"
        className="flex gap-2 border-b-2 border-ink pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "upcoming"}
          onClick={() => setActiveTab("upcoming")}
          className={`focus-ring min-h-[44px] border-2 border-ink px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider ${
            activeTab === "upcoming" ? "bg-ink text-paper" : "bg-paper-deep text-ink"
          }`}
        >
          Upcoming ({isLoading ? "\u2026" : upcoming.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "past"}
          onClick={() => setActiveTab("past")}
          className={`focus-ring min-h-[44px] border-2 border-ink px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider ${
            activeTab === "past" ? "bg-ink text-paper" : "bg-paper-deep text-ink"
          }`}
        >
          Past &amp; void ({isLoading ? "\u2026" : pastAndVoid.length})
        </button>
      </div>

      {isLoading ? (
        <div>
          <p role="status" aria-live="polite" className="mb-3 font-serif text-lg italic">
            The clerk is sorting your stubs into the drawer.
          </p>
          <div className="grid gap-6 md:grid-cols-2" aria-label="Loading tickets">
            {Array.from({ length: 2 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="border-2 border-ink/40 bg-paper-deep p-5"
              >
                <div className="h-3 w-24 bg-ink/15" />
                <div className="mt-4 h-8 w-3/4 bg-ink/15" />
                <div className="mt-2 h-4 w-1/2 bg-ink/10" />
                <div className="mt-5 h-10 border-t border-dashed border-ink/30 pt-3">
                  <div className="h-4 w-2/3 bg-ink/10" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : isError ? (
        <div role="alert" className="border-2 border-ink bg-paper-deep p-6">
          <p className="font-display text-3xl uppercase">The drawer latch is stuck</p>
          <p className="mt-1 font-mono text-xs">
            The clerk can&apos;t fetch your stubs. Try that line again.
          </p>
          <div className="mt-4">
            <Button variant="ink" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : bookings.length === 0 ? (
        <div className="space-y-4 border-2 border-dashed border-ink bg-paper-deep p-8 text-center">
          <p className="font-display text-3xl uppercase">
            Your drawer&apos;s empty. Go find a show.
          </p>
          <Link
            to="/wall"
            className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink bg-vermilion px-5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink"
          >
            Browse The Wall
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <p className="font-mono text-sm opacity-80">No stubs in this section.</p>
      ) : (
        <div role="tabpanel" className="grid gap-6 lg:grid-cols-2">
          {visible.map((booking) => (
            <BookingTicket
              key={booking.id}
              booking={booking}
              isCancelling={cancellingId === booking.id}
              onCancel={handleCancel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
