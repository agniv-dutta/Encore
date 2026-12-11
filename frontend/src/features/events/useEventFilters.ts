import { endOfDay, endOfMonth, format, nextSaturday, nextSunday, isSaturday, isSunday, startOfDay } from "date-fns";
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { EventCategory } from "@/lib/api";

export interface EventFilterState {
  q: string;
  category: EventCategory | "";
  venue: string;
  date_from: string;
  date_to: string;
  min_price: string;
  max_price: string;
}

export interface FilterSlip {
  key: string;
  label: string;
  onRemove: () => void;
}

const VALID_CATEGORIES = new Set<string>(["concert", "conference", "sports", "theatre"]);

function parseCategory(raw: string | null): EventCategory | "" {
  return raw && VALID_CATEGORIES.has(raw) ? (raw as EventCategory) : "";
}

export function useEventFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo<EventFilterState>(
    () => ({
      q: searchParams.get("q") ?? "",
      category: parseCategory(searchParams.get("category")),
      venue: searchParams.get("venue") ?? "",
      date_from: searchParams.get("date_from") ?? "",
      date_to: searchParams.get("date_to") ?? "",
      min_price: searchParams.get("min_price") ?? "",
      max_price: searchParams.get("max_price") ?? "",
    }),
    [searchParams],
  );

  const priceError = useMemo(() => {
    if (!filters.min_price || !filters.max_price) {
      return null;
    }
    const min = Number(filters.min_price);
    const max = Number(filters.max_price);
    if (!Number.isNaN(min) && !Number.isNaN(max) && min > max) {
      return "Min price cannot exceed max price";
    }
    return null;
  }, [filters.min_price, filters.max_price]);

  const dateError = useMemo(() => {
    if (!filters.date_from || !filters.date_to) {
      return null;
    }
    if (filters.date_from > filters.date_to) {
      return "From date cannot be after to date";
    }
    return null;
  }, [filters.date_from, filters.date_to]);

  const hasInvalidRange = Boolean(priceError || dateError);

  const hasActiveFilters = Boolean(
    filters.q.trim() ||
      filters.category ||
      filters.venue.trim() ||
      filters.date_from ||
      filters.date_to ||
      filters.min_price ||
      filters.max_price,
  );

  const updateParams = useCallback(
    (patch: Partial<Record<keyof EventFilterState, string>>) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          if (!value) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        }
        return next;
      });
    },
    [setSearchParams],
  );

  const clearAll = useCallback(() => {
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const applyDatePreset = useCallback(
    (preset: "tonight" | "weekend" | "month", now: Date = new Date()) => {
      if (preset === "tonight") {
        const day = format(now, "yyyy-MM-dd");
        updateParams({ date_from: day, date_to: day });
        return;
      }
      if (preset === "weekend") {
        const sat = isSaturday(now)
          ? now
          : isSunday(now)
            ? now
            : nextSaturday(now);
        const sun = isSunday(now) ? now : nextSunday(sat);
        updateParams({
          date_from: format(startOfDay(sat), "yyyy-MM-dd"),
          date_to: format(endOfDay(sun), "yyyy-MM-dd"),
        });
        return;
      }
      updateParams({
        date_from: format(now, "yyyy-MM-dd"),
        date_to: format(endOfMonth(now), "yyyy-MM-dd"),
      });
    },
    [updateParams],
  );

  const activeSlips = useMemo<FilterSlip[]>(() => {
    const slips: FilterSlip[] = [];
    if (filters.q.trim()) {
      slips.push({
        key: "q",
        label: `Search: ${filters.q}`,
        onRemove: () => updateParams({ q: "" }),
      });
    }
    if (filters.category) {
      slips.push({
        key: "category",
        label: `Category: ${filters.category}`,
        onRemove: () => updateParams({ category: "" }),
      });
    }
    if (filters.venue.trim()) {
      slips.push({
        key: "venue",
        label: `Venue: ${filters.venue}`,
        onRemove: () => updateParams({ venue: "" }),
      });
    }
    if (filters.date_from) {
      slips.push({
        key: "date_from",
        label: `From: ${filters.date_from}`,
        onRemove: () => updateParams({ date_from: "" }),
      });
    }
    if (filters.date_to) {
      slips.push({
        key: "date_to",
        label: `To: ${filters.date_to}`,
        onRemove: () => updateParams({ date_to: "" }),
      });
    }
    if (filters.min_price) {
      slips.push({
        key: "min_price",
        label: `Min: ${filters.min_price}`,
        onRemove: () => updateParams({ min_price: "" }),
      });
    }
    if (filters.max_price) {
      slips.push({
        key: "max_price",
        label: `Max: ${filters.max_price}`,
        onRemove: () => updateParams({ max_price: "" }),
      });
    }
    return slips;
  }, [filters, updateParams]);

  return {
    filters,
    priceError,
    dateError,
    hasInvalidRange,
    hasActiveFilters,
    activeSlips,
    updateParams,
    clearAll,
    applyDatePreset,
  };
}
