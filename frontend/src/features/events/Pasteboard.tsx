import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Field } from "@/components/Field";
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

const RULER_MAX = 10000;

export interface PasteboardProps {
  filters: EventFilterState;
  priceError: string | null;
  dateError: string | null;
  activeSlips: FilterSlip[];
  onChange: (patch: Partial<Record<keyof EventFilterState, string>>) => void;
  onDatePreset: (preset: "tonight" | "weekend" | "month") => void;
  onClearAll: () => void;
}

function PasteboardControls({
  filters,
  priceError,
  dateError,
  onChange,
  onDatePreset,
}: Omit<PasteboardProps, "activeSlips" | "onClearAll">) {
  const [searchDraft, setSearchDraft] = useState(filters.q);
  const [venueDraft, setVenueDraft] = useState(filters.venue);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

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

  const minSliderVal = filters.min_price ? Math.min(RULER_MAX, Math.max(0, Number(filters.min_price) || 0)) : 0;
  const maxSliderVal = filters.max_price ? Math.min(RULER_MAX, Math.max(0, Number(filters.max_price) || RULER_MAX)) : RULER_MAX;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Look for a show">
          <input
            type="search"
            value={searchDraft}
            placeholder="Title or code…"
            onChange={(e) => setSearchDraft(e.target.value)}
            className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
          />
        </Field>

        <Field label="Venue">
          <input
            type="text"
            value={venueDraft}
            placeholder="Hall or theatre…"
            onChange={(e) => setVenueDraft(e.target.value)}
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

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider">Dates:</span>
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
                min={0}
                value={filters.min_price}
                placeholder="0"
                onChange={(e) => onChange({ min_price: e.target.value })}
                className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
              />
            </Field>
            <Field label="Max price">
              <input
                type="number"
                min={0}
                value={filters.max_price}
                placeholder="10000"
                onChange={(e) => onChange({ max_price: e.target.value })}
                className="focus-ring min-h-[44px] w-full border-2 border-ink bg-paper px-2.5 py-2 font-mono text-xs"
              />
            </Field>
          </div>

          <div
            aria-hidden="true"
            className="border-t-2 border-ink bg-[repeating-linear-gradient(90deg,var(--ink)_0_1px,transparent_1px_12px)] bg-[length:100%_6px] bg-top bg-no-repeat pt-2"
          >
            <div className="grid grid-cols-2 gap-3">
              <input
                type="range"
                tabIndex={-1}
                min={0}
                max={RULER_MAX}
                step={50}
                value={minSliderVal}
                onChange={(e) => onChange({ min_price: e.target.value })}
                className="w-full accent-ink"
              />
              <input
                type="range"
                tabIndex={-1}
                min={0}
                max={RULER_MAX}
                step={50}
                value={maxSliderVal}
                onChange={(e) => onChange({ max_price: e.target.value })}
                className="w-full accent-ink"
              />
            </div>
          </div>

          {priceError ? (
            <p role="alert" className="font-mono text-xs font-semibold text-vermilion-deep">
              {priceError}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function Pasteboard({
  filters,
  priceError,
  dateError,
  activeSlips,
  onChange,
  onDatePreset,
  onClearAll,
}: PasteboardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <section
      aria-label="Pasteboard filters"
      className="border-2 border-ink bg-paper-deep p-4 shadow-[4px_4px_0_var(--ink)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2 sm:hidden">
        <Button variant="ink" onClick={() => setSheetOpen(true)}>
          Filters {activeSlips.length > 0 ? `(${activeSlips.length})` : ""}
        </Button>
      </div>

      {!sheetOpen ? (
        <div>
          <PasteboardControls
            filters={filters}
            priceError={priceError}
            dateError={dateError}
            onChange={onChange}
            onDatePreset={onDatePreset}
          />
        </div>
      ) : null}

      <Dialog
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filters"
        variant="sheet"
      >
        <PasteboardControls
          filters={filters}
          priceError={priceError}
          dateError={dateError}
          onChange={onChange}
          onDatePreset={onDatePreset}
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

      {activeSlips.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t-2 border-dashed border-ink pt-3">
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
    </section>
  );
}
