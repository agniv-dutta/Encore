export type UserRole = "user" | "admin";
export type EventCategory = "concert" | "conference" | "sports" | "theatre";
export type BookingStatus = "confirmed" | "cancelled";

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UserRead {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface EventRead {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  starts_at: string;
  ticket_price: string;
  total_seats: number;
  seats_available: number;
  created_at: string;
}

export interface EventList {
  items: EventRead[];
  total: number;
  page: number;
  page_size: number;
}

export interface EventSearchParams {
  q?: string;
  venue?: string;
  category?: EventCategory;
  date_from?: Date | string;
  date_to?: Date | string;
  min_price?: number | string;
  max_price?: number | string;
}

export interface EventCreate {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  starts_at: string;
  ticket_price: string;
  total_seats: number;
}

export interface EventUpdate {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  starts_at?: string;
  ticket_price?: string;
  total_seats?: number;
}

export interface EventAddSeats {
  seats: number;
}

export interface BookingCreate {
  tickets: number;
}

export interface BookingRead {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: string;
  booked_at: string;
  status: BookingStatus;
}

export interface EventSummary {
  name: string;
  venue: string;
  starts_at: string;
}

export interface BookingMeRead extends BookingRead {
  event: EventSummary;
  can_cancel: boolean;
}
