/**
 * Frontend-facing aliases for the OpenAPI-generated contract.
 *
 * `schema.d.ts` is produced by `npm run contract:generate`; never edit it by
 * hand. Keeping these aliases stable means a backend change still surfaces as
 * a typecheck failure at every call site.
 */
import type { components, paths } from "./schema";

type Schemas = components["schemas"];

export type UserRole = Schemas["Role"];
export type EventCategory = Schemas["Category"];
export type BookingStatus = Schemas["BookingStatus"];

export type RegisterRequest = Schemas["RegisterRequest"];
export type LoginRequest = Schemas["LoginRequest"];
export type UserRead = Schemas["UserRead"];
export type TokenResponse = Schemas["Token"];

export type EventRead = Schemas["EventRead"];
export type EventList = Schemas["EventList"];
export type EventCreate = Schemas["EventCreate"];
export type EventUpdate = Schemas["EventUpdate"];
export type EventAddSeats = Schemas["EventAddSeats"];

export type BookingCreate = Schemas["BookingCreate"];
export type BookingRead = Schemas["BookingRead"];
export type EventSummary = Schemas["EventSummary"];
export type BookingMeRead = Schemas["BookingMeRead"];

export type EventSearchParams = NonNullable<
  paths["/api/events/search"]["get"]["parameters"]["query"]
>;
