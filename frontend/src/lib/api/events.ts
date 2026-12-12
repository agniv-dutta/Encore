import { buildQueryString, request } from "./client";
import type {
  BookingCreate,
  BookingRead,
  EventAddSeats,
  EventCreate,
  EventList,
  EventRead,
  EventSearchParams,
  EventUpdate,
} from "./types";

export const eventsApi = {
  list(page = 1, pageSize = 10): Promise<EventList> {
    return request<EventList>(`/api/events${buildQueryString({ page, page_size: pageSize })}`);
  },
  search(params: EventSearchParams, page = 1, pageSize = 10): Promise<EventList> {
    const qs = buildQueryString({
      q: params.q,
      venue: params.venue,
      category: params.category,
      date_from: params.date_from,
      date_to: params.date_to,
      min_price: params.min_price,
      max_price: params.max_price,
      page,
      page_size: pageSize,
    });
    return request<EventList>(`/api/events/search${qs}`);
  },
  create(payload: EventCreate): Promise<EventRead> {
    return request<EventRead>("/api/events", { method: "POST", body: payload });
  },
  update(eventId: number, payload: EventUpdate): Promise<EventRead> {
    return request<EventRead>(`/api/events/${eventId}`, { method: "PUT", body: payload });
  },
  remove(eventId: number): Promise<void> {
    return request<void>(`/api/events/${eventId}`, { method: "DELETE" });
  },
  addSeats(eventId: number, payload: EventAddSeats): Promise<EventRead> {
    return request<EventRead>(`/api/events/${eventId}/add-seats`, {
      method: "POST",
      body: payload,
    });
  },
  book(eventId: number, payload: BookingCreate): Promise<BookingRead> {
    return request<BookingRead>(`/api/events/${eventId}/book`, {
      method: "POST",
      body: payload,
    });
  },
};
