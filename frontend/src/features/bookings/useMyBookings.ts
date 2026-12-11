import { useQuery } from "@tanstack/react-query";
import { bookingsApi, type BookingMeRead } from "@/lib/api";

export function useMyBookings() {
  return useQuery<BookingMeRead[]>({
    queryKey: ["bookings", "me"],
    queryFn: async () => {
      const items = await bookingsApi.mine();
      return [...items].sort(
        (a, b) => new Date(b.booked_at).getTime() - new Date(a.booked_at).getTime(),
      );
    },
  });
}
