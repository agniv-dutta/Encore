import { useState } from "react";
import { Button } from "@/components/Button";
import { BookingSlip } from "@/features/bookings/BookingSlip";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { EventPoster } from "./EventPoster";
import { Pasteboard } from "./Pasteboard";
import { DEFAULT_PRICE_BOUNDS } from "./priceBounds";
import { useEventFilters } from "./useEventFilters";
import { useEventSearch, useEventsList } from "./useEvents";

export function WallPage() {
  useDocumentTitle("The Wall \u00b7 Encore");
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const {
    filters,
    priceError,
    dateError,
    hasInvalidRange,
    hasActiveFilters,
    activeSlips,
    updateParams,
    clearAll,
    applyDatePreset,
  } = useEventFilters();

  const listQuery = useEventsList(!hasActiveFilters && !hasInvalidRange);
  const searchQuery = useEventSearch(filters, hasActiveFilters && !hasInvalidRange);

  const isLoading = hasActiveFilters ? searchQuery.isLoading : listQuery.isLoading;
  const isError = hasActiveFilters ? searchQuery.isError : listQuery.isError;
  const refetch = hasActiveFilters ? searchQuery.refetch : listQuery.refetch;

  const items = hasActiveFilters
    ? (searchQuery.data?.pages.flatMap((page) => page.items) ?? [])
    : (listQuery.data?.pages.flatMap((page) => page.items) ?? []);
  const selectedEvent = items.find((event) => event.id === selectedEventId) ?? null;
  const total = hasActiveFilters
    ? (searchQuery.data?.pages[0]?.total ?? 0)
    : (listQuery.data?.pages[0]?.total ?? 0);
  const prices =
    listQuery.data?.pages.flatMap((page) =>
      page.items.map((event) => Number(event.ticket_price)),
    ) ?? [];
  const priceBounds = prices.length
    ? {
        min: Math.floor(Math.min(...prices) / 50) * 50,
        max: Math.ceil(Math.max(...prices) / 50) * 50,
      }
    : DEFAULT_PRICE_BOUNDS;
  const now = new Date();

  const countLabel = total === 1 ? "1 bill on the wall" : `${total} bills on the wall`;

  return (
    <section aria-label="The Wall" aria-busy={isLoading ? "true" : "false"} className="space-y-8">
      <header className="flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
            Street Posting
          </p>
          <h2 className="font-display text-5xl uppercase tracking-tight">The Wall</h2>
        </div>
      </header>

      <Pasteboard
        filters={filters}
        priceError={priceError}
        dateError={dateError}
        activeSlips={activeSlips}
        priceBounds={priceBounds}
        resultCount={!isLoading && !isError ? countLabel : null}
        onChange={updateParams}
        onDatePreset={applyDatePreset}
        onClearAll={clearAll}
      />

      {isLoading ? (
        <div>
          <p role="status" aria-live="polite" className="mb-3 font-serif text-lg italic">
            The clerk is stacking fresh bills; give the paste a moment.
          </p>
          <div className="grid grid-flow-dense grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className={`deckle-edge h-72 border-2 border-ink/40 bg-paper-deep p-5 ${
                  index === 0 ? "lg:col-span-2" : ""
                }`}
              >
                <div className="h-6 w-24 bg-ink/15" />
                <div className="mt-4 h-12 w-16 bg-ink/15" />
                <div className="mt-4 h-8 w-3/4 bg-ink/15" />
                <div className="mt-2 h-4 w-1/2 bg-ink/10" />
              </div>
            ))}
          </div>
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="border-2 border-ink bg-paper-deep p-6 shadow-[4px_4px_0_var(--ink)]"
        >
          <p className="font-display text-3xl uppercase">Couldn&apos;t read the wall</p>
          <p className="mt-1 font-mono text-xs">
            Box office line dropped before the bills came through.
          </p>
          <div className="mt-4">
            <Button variant="ink" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : items.length === 0 ? (
        hasActiveFilters ? (
          <div className="space-y-4 border-2 border-dashed border-ink bg-paper-deep p-8 text-center">
            <p className="font-display text-3xl uppercase">
              No matching bills in this stack. The clerk can widen the search.
            </p>
            <div>
              <Button variant="ink" onClick={clearAll}>
                Clear filters
              </Button>
            </div>
          </div>
        ) : (
          <div className="border-2 border-dashed border-ink bg-paper-deep p-8 text-center">
            <p className="font-display text-3xl uppercase">
              The clerk hasn&apos;t pasted a bill yet. Check back soon.
            </p>
          </div>
        )
      ) : (
        <>
          <div className="grid grid-flow-dense grid-cols-1 items-start gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 lg:gap-2">
            {items.map((event, idx) => (
              <EventPoster
                key={event.id}
                event={event}
                featured={idx === 0}
                now={now}
                onBook={(event) => setSelectedEventId(event.id)}
              />
            ))}
          </div>

          {(hasActiveFilters ? searchQuery.hasNextPage : listQuery.hasNextPage) ? (
            <div className="flex justify-center pt-4">
              <Button
                variant="ghost"
                loading={
                  hasActiveFilters ? searchQuery.isFetchingNextPage : listQuery.isFetchingNextPage
                }
                loadingLabel="Pastingâ€¦"
                onClick={() =>
                  void (hasActiveFilters ? searchQuery.fetchNextPage() : listQuery.fetchNextPage())
                }
              >
                Paste up more
              </Button>
            </div>
          ) : null}
        </>
      )}

      <BookingSlip event={selectedEvent} onClose={() => setSelectedEventId(null)} />
    </section>
  );
}
