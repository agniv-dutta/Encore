import { useInfiniteQuery } from "@tanstack/react-query";
import { eventsApi, type EventList } from "@/lib/api";

export const EVENTS_PAGE_SIZE = 10;

export function useEvents() {
  return useInfiniteQuery<EventList>({
    queryKey: ["events", "wall"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => eventsApi.list(Number(pageParam), EVENTS_PAGE_SIZE),
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.page_size < lastPage.total ? lastPage.page + 1 : undefined,
  });
}
