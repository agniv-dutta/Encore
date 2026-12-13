import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, USER } from "./helpers/seed";
import { bookingDialog, loginAs, poster } from "./helpers/session";

test.use({ viewport: { width: 375, height: 812 } });

test.beforeEach(() => {
  resetData();
});

test("the bottom tab bar, filter sheet and booking slip all work at 375px", async ({
  page,
  request,
}) => {
  await loginAs(page, request, USER);

  const mobileNav = page.getByRole("navigation", { name: "Mobile" });
  await expect(mobileNav).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeHidden();
  await expect(mobileNav.getByRole("link", { name: "Stub Drawer" })).toBeVisible();

  await page.getByRole("button", { name: /^Filters/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  await sheet.getByLabel("Look for a show").fill("Brass");
  await sheet.getByRole("button", { name: "Apply" }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/q=Brass/);
  await expect(poster(page, "Brass at the Foundry")).toBeVisible();

  await poster(page, "Brass at the Foundry").getByRole("button", { name: "Book" }).click();
  const slip = bookingDialog(page);
  await expect(slip).toBeVisible();
  await slip.getByLabel("Tickets", { exact: true }).fill("1");
  await expect(slip.getByText("₹24", { exact: true })).toBeVisible();
  await slip.getByRole("button", { name: "Confirm booking" }).click();
  await expect(slip.getByText(/Printed Stub \u00b7 #ENC-\d{4}/)).toBeVisible();
  await slip.getByRole("button", { name: "Done" }).click();

  await expect(
    poster(page, "Brass at the Foundry").getByRole("img", { name: "497 of 500 seats left" }),
  ).toBeVisible();
  await expectAccessible(page);

  await mobileNav.getByRole("link", { name: "Stub Drawer" }).click();
  await expect(page.getByRole("heading", { name: "Stub Drawer" })).toBeVisible();
});
