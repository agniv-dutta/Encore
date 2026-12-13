import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Field } from "@/components/Field";
import { formatPrice } from "@/lib/format";
import type { PriceBounds } from "./priceBounds";
import type { EventCategory } from "@/lib/api";
import type { EventFilterState, FilterSlip } from "./useEventFilters";

const CATEGORY_OPTIONS: Array<{
  value: EventCategory | "";
  label: string;
  glyph: string;
  color: string;
  selected: string;
}> = [
  { value: "", label: "All", glyph: "✳", color: "text-ink", selected: "bg-ink text-paper" },
  {
    value: "concert",
    label: "Concert",
    glyph: "♫",
    color: "text-vermilion",
    selected: "bg-vermilion text-ink",
  },
  {
    value: "conference",
    label: "Conference",
    glyph: "▤",
    color: "text-pine",
    selected: "bg-pine text-paper",
  },
  {
    value: "sports",
    label: "Sports",
    glyph: "◆",
    color: "text-mustard",
    selected: "bg-mustard text-ink",
  },
  {
    value: "theatre",
    label: "Theatre",
    glyph: "✦",
    color: "text-pink",
    selected: "bg-pink text-ink",
  },
];

export interface PasteboardProps {
  filters: EventFilterState;
  priceError: string | null;
  dateError: string | null;
  activeSlips: FilterSlip[];
  priceBounds: PriceBounds;
  resultCount: string | null;
  onChange: (patch: Partial<Record<keyof EventFilterState, string>>) => void;
  onDatePreset: (preset: "tonight" | "weekend" | "month") => void;
  onClearAll: () => void;
}

function PasteboardControls({
  filters,
  priceError,
  dateError,
  priceBounds,
  advancedOpen,
  onAdvancedToggle,
  inSheet = false,
  onChange,
  onDatePreset,
}: Omit<PasteboardProps, "activeSlips" | "onClearAll" | "resultCount"> & {
  advancedOpen: boolean;
  onAdvancedToggle: () => void;
  inSheet?: boolean;
}) {
  const [searchDraft, setSearchDraft] = useState(filters.q);
  const [venueDraft, setVenueDraft] = useState(filters.venue);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // The sheet closes with an explicit Apply. Flush any still-debouncing draft
  // on unmount so the last keystrokes are not dropped.
  const latestDrafts = useRef({ q: filters.q, venue: filters.venue, searchDraft, venueDraft });
  latestDrafts.current = { q: filters.q, venue: filters.venue, searchDraft, venueDraft };
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!inSheet) {
      return;
    }
    return () => {
      const nextQ = latestDrafts.current.searchDraft.trim();
      const nextVenue = latestDrafts.current.venueDraft.trim();
      if (nextQ !== latestDrafts.current.q) {
        onChangeRef.current({ q: nextQ });
      }
      if (nextVenue !== latestDrafts.current.venue) {
        onChangeRef.current({ venue: nextVenue });
      }
    };
  }, [inSheet]);

  useEffect(() => {
    setSearchDraft(filters.q);
  }, [filters.q]);

  useEffect(() => {
    setVenueDraft(filters.venue);
  }, [filters.venue]);

  useEffect(() => {
    if (searchDraft === filters.q) {
      return;
    }
    const timer = window.setTimeout(() => {
      onChange({ q: searchDraft.trim() });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, filters.q, onChange]);

  useEffect(() => {
    if (venueDraft === filters.venue) {
      return;
    }
    const timer = window.setTimeout(() => {
      onChange({ venue: venueDraft.trim() });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [venueDraft, filters.venue, onChange]);

  function handleRadioKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIdx = (idx + 1) % CATEGORY_OPTIONS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIdx = (idx - 1 + CATEGORY_OPTIONS.length) % CATEGORY_OPTIONS.length;
    }
    if (nextIdx === null) {
      return;
    }
    event.preventDefault();
    const target = CATEGORY_OPTIONS[nextIdx]!;
    onChange({ category: target.value });
    radioRefs.current[nextIdx]?.focus();
  }

  const range = Math.max(1, priceBounds.max - priceBounds.min);
  const minValue = filters.min_price ? Number(filters.min_price) : priceBounds.min;
  const maxValue = filters.max_price ? Number(filters.max_price) : priceBounds.max;
  const minSliderVal = Math.min(priceBounds.max, Math.max(priceBounds.min, minValue));
  const maxSliderVal = Math.min(priceBounds.max, Math.max(priceBounds.min, maxValue));
  const fillStart = ((minSliderVal - priceBounds.min) / range) * 100;
  const fillWidth = ((maxSliderVal - minSliderVal) / range) * 100;

  function changeMin(value: number) {
    onChange({ min_price: String(Math.min(value, maxSliderVal)) });
  }

  function changeMax(value: number) {
    onChange({ max_price: String(Math.max(value, minSliderVal)) });
  }

  function adjustByKeyboard(
    event: KeyboardEvent<HTMLInputElement>,
    value: number,
    change: (next: number) => void,
  ) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    change(value + direction * 50 * (event.shiftKey ? 10 : 1));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-[220px] flex-1">
          <Field label="Look for a show">
            <input
              type="search"
              value={searchDraft}
              placeholder="Title or code…"
              onChange={(e) => setSearchDraft(e.target.value)}
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            />
          </Field>
        </div>

        <div>
          <span className="mb-1.5 block font-mono text-xs font-semibold uppercase tracking-wider">
            Category
          </span>
          <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
            {CATEGORY_OPTIONS.map((opt, idx) => {
              const checked = filters.category === opt.value;
              return (
                <button
                  key={opt.label}
                  ref={(el) => {
                    radioRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => onChange({ category: opt.value })}
                  onKeyDown={(e) => handleRadioKeyDown(e, idx)}
                  className={`focus-ring min-h-[44px] border-2 border-ink px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider ${
                    checked
                      ? `${opt.selected} border-[3px]`
                      : "bg-paper text-ink hover:bg-paper-deep"
                  }`}
                >
                  <span aria-hidden="true" data-category-marker className={`mr-1 ${opt.color}`}>
                    {opt.glyph}
                  </span>
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {!inSheet ? (
          <Button
            variant="ghost"
            aria-expanded={advancedOpen}
            aria-controls="pasteboard-more-filters"
            onClick={onAdvancedToggle}
          >
            More filters
          </Button>
        ) : null}
      </div>

      {advancedOpen ? (
        <div
          id="pasteboard-more-filters"
          className="grid gap-4 border-t-2 border-dashed border-ink pt-4 lg:grid-cols-2"
        >
          <Field label="Venue">
            <input
              type="text"
              value={venueDraft}
              placeholder="Hall or theatre…"
              onChange={(e) => setVenueDraft(e.target.value)}
              className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
            />
          </Field>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                Dates:
              </span>
              <button
                type="button"
                onClick={() => onDatePreset("tonight")}
                className="focus-ring min-h-[36px] border border-ink bg-paper px-2.5 py-1 font-mono text-xs uppercase hover:bg-mustard"
              >
                Tonight
              </button>
              <button
                type="button"
                onClick={() => onDatePreset("weekend")}
                className="focus-ring min-h-[36px] border border-ink bg-paper px-2.5 py-1 font-mono text-xs uppercase hover:bg-mustard"
              >
                This weekend
              </button>
              <button
                type="button"
                onClick={() => onDatePreset("month")}
                className="focus-ring min-h-[36px] border border-ink bg-paper px-2.5 py-1 font-mono text-xs uppercase hover:bg-mustard"
              >
                This month
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="From date">
                <input
                  type="date"
                  value={filters.date_from}
                  onChange={(e) => onChange({ date_from: e.target.value })}
                  className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
                />
              </Field>
              <Field label="To date">
                <input
                  type="date"
                  value={filters.date_to}
                  onChange={(e) => onChange({ date_to: e.target.value })}
                  className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
                />
              </Field>
            </div>
            {dateError ? (
              <p role="alert" className="font-mono text-xs font-semibold text-vermilion-deep">
                {dateError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Min price">
                <input
                  type="number"
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={50}
                  value={filters.min_price}
                  placeholder="0"
                  onChange={(e) => onChange({ min_price: e.target.value })}
                  className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
                />
              </Field>
              <Field label="Max price">
                <input
                  type="number"
                  min={priceBounds.min}
                  value={filters.max_price}
                  max={priceBounds.max}
                  step={50}
                  placeholder={String(priceBounds.max)}
                  onChange={(e) => onChange({ max_price: e.target.value })}
                  className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
                />
              </Field>
            </div>

            <div className="relative mx-2 h-8" aria-label="Price range ruler">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-paper" />
              <div
                className="absolute top-1/2 h-1 -translate-y-1/2 bg-vermilion"
                style={{ left: `${fillStart}%`, width: `${fillWidth}%` }}
              />
              <input
                type="range"
                aria-label="Minimum price"
                aria-valuemin={priceBounds.min}
                aria-valuemax={priceBounds.max}
                aria-valuenow={minSliderVal}
                aria-valuetext={formatPrice(minSliderVal)}
                min={priceBounds.min}
                max={priceBounds.max}
                step={50}
                value={minSliderVal}
                onChange={(e) => changeMin(Number(e.target.value))}
                onKeyDown={(e) => adjustByKeyboard(e, minSliderVal, changeMin)}
                className="price-thumb absolute inset-0 z-10 w-full"
              />
              <input
                type="range"
                aria-label="Maximum price"
                aria-valuemin={priceBounds.min}
                aria-valuemax={priceBounds.max}
                aria-valuenow={maxSliderVal}
                aria-valuetext={formatPrice(maxSliderVal)}
                min={priceBounds.min}
                max={priceBounds.max}
                step={50}
                value={maxSliderVal}
                onChange={(e) => changeMax(Number(e.target.value))}
                onKeyDown={(e) => adjustByKeyboard(e, maxSliderVal, changeMax)}
                className="price-thumb absolute inset-0 z-20 w-full"
              />
              <div
                className="absolute inset-x-0 top-0 flex justify-between font-mono text-[10px]"
                aria-hidden="true"
              >
                <span>{formatPrice(priceBounds.min)}</span>
                <span>{formatPrice(priceBounds.max)}</span>
              </div>
            </div>

            {priceError ? (
              <p role="alert" className="font-mono text-xs font-semibold text-vermilion-deep">
                {priceError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function Pasteboard({
  filters,
  priceError,
  dateError,
  activeSlips,
  resultCount,
  onChange,
  onDatePreset,
  priceBounds,
  onClearAll,
}: PasteboardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const hasAdvancedFilter = activeSlips.some((slip) =>
    ["venue", "date_from", "date_to", "min_price", "max_price"].includes(slip.key),
  );

  return (
    <section
      aria-label="Pasteboard filters"
      className="border-2 border-ink bg-paper-deep p-4 shadow-[4px_4px_0_var(--ink)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2 sm:hidden">
        <Button variant="ink" aria-expanded={sheetOpen} onClick={() => setSheetOpen(true)}>
          Filters {activeSlips.length > 0 ? `(${activeSlips.length})` : ""}
        </Button>
      </div>

      <div className="hidden sm:block">
        <PasteboardControls
          filters={filters}
          priceError={priceError}
          dateError={dateError}
          priceBounds={priceBounds}
          onChange={onChange}
          onDatePreset={onDatePreset}
          advancedOpen={moreOpen || hasAdvancedFilter}
          onAdvancedToggle={() => setMoreOpen((open) => !open)}
        />
      </div>

      <Dialog open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters" variant="sheet">
        <PasteboardControls
          filters={filters}
          priceError={priceError}
          dateError={dateError}
          priceBounds={priceBounds}
          onChange={onChange}
          onDatePreset={onDatePreset}
          advancedOpen
          onAdvancedToggle={() => undefined}
          inSheet
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClearAll}>
            Clear all
          </Button>
          <Button variant="ink" onClick={() => setSheetOpen(false)}>
            Apply
          </Button>
        </div>
      </Dialog>

      {resultCount || activeSlips.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t-2 border-dashed border-ink pt-3">
          {resultCount ? (
            <p
              aria-live="polite"
              className="font-mono text-xs font-semibold uppercase tracking-wider"
            >
              {resultCount}
            </p>
          ) : null}
          {activeSlips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {activeSlips.map((slip) => (
                <button
                  key={slip.key}
                  type="button"
                  onClick={slip.onRemove}
                  aria-label={`Remove filter: ${slip.label}`}
                  className="focus-ring inline-flex min-h-[36px] items-center gap-1.5 border border-ink bg-paper px-2.5 py-1 font-mono text-xs uppercase hover:bg-vermilion/20"
                >
                  <span>{slip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              <button
                type="button"
                onClick={onClearAll}
                className="focus-ring inline-flex min-h-[36px] items-center px-2 py-1 font-mono text-xs font-semibold uppercase underline"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
