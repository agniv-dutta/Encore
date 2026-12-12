import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, TOKEN_STORAGE_KEY, USER } from "./helpers/seed";

test.beforeEach(() => {
  resetData();
});

test("a bad password is generic, logout works, and the return path survives", async ({ page }) => {
  await page.goto("/stubs");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Back again?" })).toBeVisible();

  await page.getByLabel("Email").fill(USER.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Name or password doesn't match");

  await page.getByLabel("Password", { exact: true }).fill(USER.password);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL(/\/stubs$/);
  await expect(page.getByRole("heading", { name: "Stub Drawer" })).toBeVisible();

  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav.getByRole("link", { name: "Stage Door" })).toHaveCount(0);
  await primaryNav.getByRole("button", { name: "Log out" }).click();

  await expect(page).toHaveURL(/\/login$/);
  const stored = await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_STORAGE_KEY);
  expect(stored).toBeNull();
  await expectAccessible(page);
});
