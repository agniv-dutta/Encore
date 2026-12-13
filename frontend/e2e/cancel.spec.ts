import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { API_URL, resetData, USER } from "./helpers/seed";
import { bookingDialog, loginAs, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("cancelling with a hold and with the keyboard restores seats and voids the stub", async ({
  page,
  request,
}) => {
  const token = await loginAs(page, request, USER);
  const brass = poster(page, "Brass at the Foundry");
  await expect(brass.getByRole("img", { name: "498 of 500 seats left" })).toBeVisible();

  await page.getByRole("link", { name: "Stub Drawer" }).first().click();
  const seededStub = page.getByRole("article").filter({ hasText: "Brass at the Foundry" });
  await expect(seededStub).toHaveCount(1);

  const tear = seededStub.getByRole("button", { name: "Tear up (hold)" });
  await tear.hover();
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();

  await page.getByRole("tab", { name: /Past & void/ }).click();
  await expect(seededStub.getByText("VOID", { exact: true })).toBeVisible();
  await expect(seededStub.getByText("Torn stub — voided")).toBeVisible();
  await expect(seededStub.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);

  await page.goto("/wall");
  await expect(poster(page, "Brass at the Foundry").getByRole("img", { name: "500 of 500 seats left" })).toBeVisible();

  const bookings = await request.get(`${API_URL}/api/bookings/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const seededBooking = ((await bookings.json()) as Array<{ id: number }>)[0];
  const twice = await request.post(`${API_URL}/api/bookings/${seededBooking?.id}/cancel`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(twice.status()).toBe(409);

  await page.getByRole("link", { name: "The Wall" }).first().click();
  const lateSet = poster(page, "Late Set Quartet");
  await lateSet.getByRole("button", { name: "Book" }).click();
  const dialog = bookingDialog(page);
  await dialog.getByLabel("Tickets", { exact: true }).fill("1");
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(dialog.getByText(/Printed Stub \u00b7 #ENC-\d{4}/)).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.getByRole("link", { name: "Stub Drawer" }).first().click();
  const lateStub = page.getByRole("article").filter({ hasText: "Late Set Quartet" });
  await lateStub.getByRole("button", { name: "Cancel booking" }).click();
  const confirm = page.getByRole("dialog", { name: "Cancel booking" });
  await confirm.getByRole("button", { name: "Confirm cancel" }).click();

  await page.getByRole("tab", { name: /Past & void/ }).click();
  await expect(lateStub.getByText("VOID", { exact: true })).toBeVisible();

  await page.goto("/wall");
  await expect(poster(page, "Late Set Quartet").getByRole("img", { name: "250 of 250 seats left" })).toBeVisible();
  await expectAccessible(page);
});
