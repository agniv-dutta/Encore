import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData } from "./helpers/seed";

test.beforeEach(() => {
  resetData();
});

test("registering prints a pass and lands the patron on the Wall", async ({ page }) => {
  const email = `new-patron-${Date.now()}@example.com`;

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Get on the list" })).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel("Name").fill("New Patron");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("new-patron-pass");
  await page.getByRole("button", { name: "Get on the list" }).click();

  await expect(page).toHaveURL(/\/wall$/);
  await expect(page.getByRole("heading", { name: "The Wall" })).toBeVisible();
  await expect(page.getByText("Brass at the Foundry")).toBeVisible();
  await expectAccessible(page);
});
