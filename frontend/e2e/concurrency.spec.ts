import { expect, test, type Page } from "@playwright/test";
import { API_URL, resetData, TOKEN_STORAGE_KEY, USER, ADMIN } from "./helpers/seed";
import { bookingDialog, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

async function openSlip(page: Page, storageToken: string): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, value),
    { key: TOKEN_STORAGE_KEY, value: storageToken },
  );
  await page.goto("/wall");
  const lastSeats = poster(page, "Last Two Seats");
  await expect(lastSeats.getByRole("img", { name: "2 of 20 seats left" })).toBeVisible();
  await lastSeats.getByRole("button", { name: "Book" }).click();
  const dialog = bookingDialog(page);
  await dialog.getByLabel("Tickets", { exact: true }).fill("2");
}

test("two patrons racing for the last two seats: one wins and seats never go negative", async ({
  browser,
}) => {
  const contextA = await browser.newContext({ baseURL: "http://localhost:4180" });
  const contextB = await browser.newContext({ baseURL: "http://localhost:4180" });
  try {
    const loginA = await contextA.request.post(`${API_URL}/api/auth/login`, { data: USER });
    const loginB = await contextB.request.post(`${API_URL}/api/auth/login`, { data: ADMIN });
    const tokenA = ((await loginA.json()) as { access_token: string }).access_token;
    const tokenB = ((await loginB.json()) as { access_token: string }).access_token;

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    await openSlip(pageA, tokenA);
    await openSlip(pageB, tokenB);

    const dialogA = bookingDialog(pageA);
    const dialogB = bookingDialog(pageB);
    await Promise.all([
      dialogA.getByRole("button", { name: "Confirm booking" }).click(),
      dialogB.getByRole("button", { name: "Confirm booking" }).click(),
    ]);

    await expect
      .poll(
        async () => {
          const printed =
            (await dialogA.getByText(/Printed Stub \u00b7 #ENC-\d{4}/).count()) +
            (await dialogB.getByText(/Printed Stub \u00b7 #ENC-\d{4}/).count());
          const rejected =
            (await dialogA.getByRole("alert").count()) +
            (await dialogB.getByRole("alert").count());
          return { printed, rejected };
        },
        { timeout: 20_000 },
      )
      .toEqual({ printed: 1, rejected: 1 });

    const headersA = { Authorization: `Bearer ${tokenA}` };
    const headersB = { Authorization: `Bearer ${tokenB}` };
    const bookingsA = (await (
      await contextA.request.get(`${API_URL}/api/bookings/me`, { headers: headersA })
    ).json()) as Array<{ tickets: number; event: { name: string } }>;
    const bookingsB = (await (
      await contextB.request.get(`${API_URL}/api/bookings/me`, { headers: headersB })
    ).json()) as Array<{ tickets: number; event: { name: string } }>;
    const winningBookings = [...bookingsA, ...bookingsB].filter(
      (booking) => booking.event.name === "Last Two Seats",
    );
    expect(winningBookings).toHaveLength(1);
    expect(winningBookings[0]?.tickets).toBe(2);

    const search = await contextA.request.get(
      `${API_URL}/api/events/search?q=Last%20Two%20Seats`,
      { headers: headersA },
    );
    const searchBody = (await search.json()) as {
      items: Array<{ id: number; seats_available: number }>;
    };
    const event = searchBody.items[0];
    expect(event?.seats_available).toBe(0);

    await pageA.reload();
    const soldOut = poster(pageA, "Last Two Seats");
    await expect(soldOut.getByRole("img", { name: "Sold out" })).toBeVisible();
    await expect(soldOut.getByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(event?.seats_available).toBeGreaterThanOrEqual(0);
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
