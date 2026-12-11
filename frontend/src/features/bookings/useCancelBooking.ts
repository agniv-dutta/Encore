import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, bookingsApi, type BookingRead } from "@/lib/api";

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation<BookingRead, Error, number>({
    mutationFn: (bookingId) => bookingsApi.cancel(bookingId),
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}
