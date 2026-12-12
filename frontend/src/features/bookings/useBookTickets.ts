import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { eventsApi, type BookingRead, type EventList, type EventRead } from "@/lib/api";

interface BookVariables {
  eventId: number;
  tickets: number;
}

function decrementEventSeats(event: EventRead, tickets: number): EventRead {
  const seatsAvailable = Math.max(0, event.seats_available - tickets);
  return {
    ...event,
    seats_available: seatsAvailable,
    is_sold_out: seatsAvailable <= 0,
  };
}

export function useBookTickets() {
  const queryClient = useQueryClient();

  return useMutation<
    BookingRead,
    Error,
    BookVariables,
    { previousQueries: Array<[readonly unknown[], unknown]> }
  >({
    mutationFn: ({ eventId, tickets }) => eventsApi.book(eventId, { tickets }),
    onMutate: async ({ eventId, tickets }) => {
      await queryClient.cancelQueries({ queryKey: ["events"] });
      const previousQueries = queryClient.getQueriesData({ queryKey: ["events"] });

      queryClient.setQueriesData<InfiniteData<EventList> | EventRead[]>(
        { queryKey: ["events"] },
        (old) => {
          if (!old) {
            return old;
          }
          if (Array.isArray(old)) {
            return old.map((ev) => (ev.id === eventId ? decrementEventSeats(ev, tickets) : ev));
          }
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((ev) =>
                ev.id === eventId ? decrementEventSeats(ev, tickets) : ev,
              ),
            })),
          };
        },
      );

      return { previousQueries };
    },
    onError: (_err, _vars, context) => {
      if (!context) {
        return;
      }
      for (const [key, data] of context.previousQueries) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
}
