import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { ADMIN, resetData } from "./helpers/seed";
import { loginAs } from "./helpers/session";

function datetimeLocal(daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T19:30`;
}

test.beforeEach(() => {
  resetData();
});

test("admin creates, duplicates, edits, adds seats, and tears down a bill", async ({
  page,
  request,
}) => {
  await loginAs(page, request, ADMIN);
  await page.getByRole("link", { name: "Stage Door" }).first().click();
  await expect(page.getByRole("heading", { name: "Stage Door" })).toBeVisible();

  const startsAt = datetimeLocal(30);

  async function fillCreateForm(name: string) {
    await page.getByLabel("Code").fill("E2E-NEW-01");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Venue").fill("Test Hall");
    await page.getByLabel("Category").selectOption("theatre");
    await page.getByLabel("Starts at").fill(startsAt);
    await page.getByLabel("Price").fill("45.00");
    await page.getByLabel("Total seats").fill("100");
  }

  await fillCreateForm("Test Poster Show");
  await page.getByRole("button", { name: "Pin up a new bill" }).click();

  const row = page.getByRole("row").filter({ hasText: "E2E-NEW-01" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Test Poster Show");

  await fillCreateForm("Duplicate Attempt");
  await page.getByRole("button", { name: "Pin up a new bill" }).click();
  await expect(page.getByText("Code already used by another bill")).toBeVisible();

  await row.getByRole("button", { name: "Edit" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit bill" });
  await editDialog.getByLabel("Name").fill("Renamed Poster Show");
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("Renamed Poster Show");

  await row.getByRole("button", { name: "+50" }).click();
  await expect(row).toContainText("150 / 150");
  await expectAccessible(page);

  await page.goto("/wall");
  await page.getByLabel("Look for a show").fill("Renamed Poster Show");
  const updated = page.getByRole("article").filter({ hasText: "Renamed Poster Show" });
  await expect(updated.getByRole("img", { name: "150 of 150 seats left" })).toBeVisible();

  await page.getByRole("link", { name: "Stage Door" }).first().click();
  const refreshedRow = page.getByRole("row").filter({ hasText: "E2E-NEW-01" });
  await refreshedRow.getByRole("button", { name: "Tear down" }).click();
  const deleteDialog = page.getByRole("dialog", { name: "Tear down bill" });
  await deleteDialog.getByLabel("Type event code").fill("E2E-NEW-01");
  await deleteDialog.getByRole("button", { name: "Confirm tear down" }).click();
  await expect(refreshedRow).toHaveCount(0);
});
