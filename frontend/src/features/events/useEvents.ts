import { useInfiniteQuery } from "@tanstack/react-query";
import { endOfDay, startOfDay } from "date-fns";
import { eventsApi, type EventList, type EventSearchParams } from "@/lib/api";
import type { EventFilterState } from "./useEventFilters";

export const EVENTS_PAGE_SIZE = 10;

function toSearchParams(filters: EventFilterState): EventSearchParams {
  return {
    q: filters.q.trim() || undefined,
    venue: filters.venue.trim() || undefined,
    category: filters.category || undefined,
    date_from: filters.date_from
      ? startOfDay(new Date(`${filters.date_from}T00:00:00`)).toISOString()
      : undefined,
    date_to: filters.date_to
      ? endOfDay(new Date(`${filters.date_to}T00:00:00`)).toISOString()
      : undefined,
    min_price: filters.min_price || undefined,
    max_price: filters.max_price || undefined,
  };
}

export function useEventsList(enabled = true) {
  return useInfiniteQuery<EventList>({
    queryKey: ["events", "wall"],
    initialPageParam: 1,
    enabled,
    queryFn: ({ pageParam }) => eventsApi.list(Number(pageParam), EVENTS_PAGE_SIZE),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.page_size < lastPage.total ? lastPage.page + 1 : undefined,
  });
}

export function useEventSearch(filters: EventFilterState, enabled: boolean) {
  const params = toSearchParams(filters);
  return useInfiniteQuery<EventList>({
    queryKey: ["events", "search", params],
    initialPageParam: 1,
    enabled,
    queryFn: ({ pageParam }) => eventsApi.search(params, Number(pageParam), EVENTS_PAGE_SIZE),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.page_size < lastPage.total ? lastPage.page + 1 : undefined,
  });
}
