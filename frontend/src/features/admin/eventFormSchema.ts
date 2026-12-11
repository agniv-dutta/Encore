import { format } from "date-fns";
import { z } from "zod";

export const eventFormSchema = z.object({
  code: z.string().trim().min(1, "Event code is required").max(64),
  name: z.string().trim().min(1, "Event name is required").max(255),
  venue: z.string().trim().min(1, "Venue is required").max(255),
  category: z.enum(["concert", "conference", "sports", "theatre"]),
  starts_at: z
    .string()
    .min(1, "Start time is required")
    .refine((val) => {
      const parsed = new Date(val);
      return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
    }, "Start time must be in the future"),
  ticket_price: z
    .string()
    .trim()
    .refine((val) => val !== "" && !Number.isNaN(Number(val)) && Number(val) >= 0, "Price must be >= 0"),
  total_seats: z.coerce.number().int().min(1, "At least 1 seat required"),
});

export type EventFormValues = z.infer<typeof eventFormSchema>;

export function toLocalDatetimeInputValue(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function fromLocalDatetimeInputValue(localVal: string): string {
  return new Date(localVal).toISOString();
}
