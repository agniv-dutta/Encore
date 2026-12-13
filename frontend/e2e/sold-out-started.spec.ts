import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, USER } from "./helpers/seed";
import { loginAs, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("sold-out and already-started bills cannot be booked", async ({ page, request }) => {
  await loginAs(page, request, USER);

  const soldOut = poster(page, "Sold Out Symphony");
  await expect(soldOut.getByText("SOLD OUT", { exact: true })).toBeVisible();
  await expect(soldOut.getByRole("img", { name: "Sold out" })).toBeVisible();
  await expect(soldOut.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await expect(soldOut.getByText("Sold out", { exact: true })).toBeAttached();

  await page.goto("/wall?q=Doors%20Closed");
  const started = poster(page, "Doors Closed Revue");
  await expect(started).toBeVisible();
  await expect(started.getByText("DOORS CLOSED", { exact: true })).toBeVisible();
  await expect(started.getByRole("button", { name: "Doors closed" })).toBeDisabled();
  await expect(started.getByText("Doors closed", { exact: true })).toBeAttached();

  await expectAccessible(page);
});
