import { expect, test } from "@playwright/test";
import { API_URL, resetData, USER } from "./helpers/seed";
import { bookingDialog, loginAs, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("over-requesting seats is blocked in the slip and rejected by the API", async ({
  page,
  request,
}) => {
  const token = await loginAs(page, request, USER);

  const lastSeats = poster(page, "Last Two Seats");
  await expect(lastSeats.getByRole("img", { name: "2 of 20 seats left" })).toBeVisible();
  await lastSeats.getByRole("button", { name: "Book" }).click();

  const dialog = bookingDialog(page);
  await dialog.getByLabel("Tickets", { exact: true }).fill("3");
  await expect(dialog.getByRole("alert")).toHaveText("Sorry, only 2 left");
  await expect(dialog.getByRole("button", { name: "Confirm booking" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Close Booking slip" }).click();

  const headers = { Authorization: `Bearer ${token}` };
  const search = await request.get(`${API_URL}/api/events/search?q=Last%20Two%20Seats`, {
    headers,
  });
  expect(search.ok()).toBeTruthy();
  const searchBody = (await search.json()) as {
    items: Array<{ id: number; seats_available: number }>;
  };
  const event = searchBody.items[0];
  expect(event?.seats_available).toBe(2);

  const forced = await request.post(`${API_URL}/api/events/${event?.id}/book`, {
    headers,
    data: { tickets: 3 },
  });
  expect(forced.status()).toBe(409);

  const after = await request.get(`${API_URL}/api/events/search?q=Last%20Two%20Seats`, {
    headers,
  });
  const afterBody = (await after.json()) as { items: Array<{ seats_available: number }> };
  expect(afterBody.items[0]?.seats_available).toBe(2);
});
