import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, USER } from "./helpers/seed";
import { loginAs, poster } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("filters write to the URL and survive a reload", async ({ page, request }) => {
  await loginAs(page, request, USER);

  const search = page.getByLabel("Look for a show");
  await search.fill("Brass");
  await expect(page).toHaveURL(/q=Brass/);
  await expect(poster(page, "Brass at the Foundry")).toBeVisible();
  await expect(page.getByText("1 bill on the wall")).toBeVisible();

  await page.getByRole("button", { name: "Clear all" }).first().click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(page.getByText("8 bills on the wall")).toBeVisible();

  await page.getByRole("radio", { name: "Concert" }).click();
  await expect(page).toHaveURL(/category=concert/);
  await expect(page.getByText("3 bills on the wall")).toBeVisible();

  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByLabel("Max price").fill("30");
  await expect(page).toHaveURL(/max_price=30/);
  await expect(poster(page, "Brass at the Foundry")).toBeVisible();
  await expect(poster(page, "Late Set Quartet")).toBeVisible();
  await expect(poster(page, "Shipping Fast Summit")).toHaveCount(0);

  await page.getByRole("button", { name: "This month" }).click();
  await expect(page).toHaveURL(/date_from=/);
  await expect(page).toHaveURL(/date_to=/);

  await page.reload();
  await expect(page.getByRole("radio", { name: "Concert" })).toBeChecked();
  await expect(page.getByLabel("Max price")).toHaveValue("30");
  await expect(page.getByLabel("From date")).not.toHaveValue("");
  await expectAccessible(page);
});

test("a bill's title links to a search that finds that bill", async ({ page, request }) => {
  await loginAs(page, request, USER);

  await page.getByRole("link", { name: "Brass at the Foundry" }).click();
  await expect(page).toHaveURL(/q=Brass%20at%20the%20Foundry/);
  await expect(poster(page, "Brass at the Foundry")).toBeVisible();
  await expect(page.getByText("1 bill on the wall")).toBeVisible();
});
