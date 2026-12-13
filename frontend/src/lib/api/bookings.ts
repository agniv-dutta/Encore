import { z } from "zod";
import { request } from "./client";
import type { BookingMeRead, BookingRead } from "./types";

const bookingMeSchema = z.object({
  id: z.number().int(),
  user_id: z.number().int(),
  event_id: z.number().int(),
  tickets: z.number().int().positive(),
  total_price: z.string(),
  booked_at: z.string().datetime({ offset: true }),
  status: z.enum(["confirmed", "cancelled"]),
  event: z.object({
    name: z.string(),
    venue: z.string(),
    category: z.enum(["concert", "conference", "sports", "theatre"]),
    starts_at: z.string().datetime({ offset: true }),
  }),
  can_cancel: z.boolean(),
});

const bookingMeListSchema = z.array(bookingMeSchema);

export const bookingsApi = {
  mine(): Promise<BookingMeRead[]> {
    return request<unknown>("/api/bookings/me").then((response) => {
      const result = bookingMeListSchema.safeParse(response);
      if (!result.success) {
        throw new Error("The box office returned an invalid bookings response.");
      }
      return result.data;
    });
  },
  cancel(bookingId: number): Promise<BookingRead> {
    return request<BookingRead>(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
  },
};
