import { request } from "./client";
import type { BookingMeRead, BookingRead } from "./types";

export const bookingsApi = {
  mine(): Promise<BookingMeRead[]> {
    return request<BookingMeRead[]>("/api/bookings/me");
  },
  cancel(bookingId: number): Promise<BookingRead> {
    return request<BookingRead>(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
  },
};
