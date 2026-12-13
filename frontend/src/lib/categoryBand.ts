import type { EventRead } from "@/lib/api";

export const CATEGORY_BAND: Record<EventRead["category"], string> = {
  concert: "bg-vermilion text-ink",
  conference: "bg-pine text-paper",
  sports: "bg-mustard text-ink",
  theatre: "bg-pink text-ink",
};

export const CATEGORY_LABEL: Record<EventRead["category"], string> = {
  concert: "Concert",
  conference: "Conference",
  sports: "Sports",
  theatre: "Theatre",
};
