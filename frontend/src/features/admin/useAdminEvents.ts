import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  eventsApi,
  type EventAddSeats,
  type EventCreate,
  type EventList,
  type EventRead,
  type EventUpdate,
} from "@/lib/api";

const ADMIN_EVENTS_KEY = ["admin", "events"] as const;

export function useAdminEventsList() {
  return useQuery<EventList>({
    queryKey: ADMIN_EVENTS_KEY,
    queryFn: () => eventsApi.list(1, 100),
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation<EventRead, Error, EventCreate>({
    mutationFn: (payload) => eventsApi.create(payload),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_EVENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation<EventRead, Error, { id: number; payload: EventUpdate }>({
    mutationFn: ({ id, payload }) => eventsApi.update(id, payload),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_EVENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useAddSeats() {
  const queryClient = useQueryClient();
  return useMutation<
    EventRead,
    Error,
    { id: number; payload: EventAddSeats },
    { previous?: EventList }
  >({
    mutationFn: ({ id, payload }) => eventsApi.addSeats(id, payload),
    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ADMIN_EVENTS_KEY });
      const previous = queryClient.getQueryData<EventList>(ADMIN_EVENTS_KEY);
      if (previous) {
        queryClient.setQueryData<EventList>(ADMIN_EVENTS_KEY, {
          ...previous,
          items: previous.items.map((ev) =>
            ev.id === id
              ? {
                  ...ev,
                  total_seats: ev.total_seats + payload.seats,
                  seats_available: ev.seats_available + payload.seats,
                  is_sold_out: ev.seats_available + payload.seats <= 0,
                }
              : ev,
          ),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(ADMIN_EVENTS_KEY, ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_EVENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: (id) => eventsApi.remove(id),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_EVENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}
