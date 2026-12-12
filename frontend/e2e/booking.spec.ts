import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, USER } from "./helpers/seed";
import { bookingDialog, loginAs, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("booking two tickets prints a stub and lowers the seat strip", async ({ page, request }) => {
  await loginAs(page, request, USER);

  const brass = poster(page, "Brass at the Foundry");
  await expect(brass.getByRole("img", { name: "498 of 500 seats left" })).toBeVisible();
  await brass.getByRole("button", { name: "Book" }).click();

  const dialog = bookingDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Tickets", { exact: true }).fill("2");
  await expect(dialog.getByText("₹48.00", { exact: true })).toBeVisible();

  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(dialog.getByText(/Printed Stub — #\d+/)).toBeVisible();
  await expect(dialog.getByText("₹48.00", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  await expect(brass.getByRole("img", { name: "496 of 500 seats left" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Stub Drawer" })
    .click();
  await expect(page.getByRole("heading", { name: "Stub Drawer" })).toBeVisible();

  const stubs = page.getByRole("article").filter({ hasText: "Brass at the Foundry" });
  await expect(stubs).toHaveCount(2);
  await expect(stubs.first().getByText("2 tickets")).toBeVisible();
  await expect(stubs.first().getByText("₹48.00")).toBeVisible();
  await expectAccessible(page);
});
