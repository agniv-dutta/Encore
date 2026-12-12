import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers/a11y";
import { resetData, USER } from "./helpers/seed";
import { loginAs } from "./helpers/session";

test.beforeEach(() => {
  resetData();
});

test("a patron never sees the Stage Door and is refused on the direct URL", async ({
  page,
  request,
}) => {
  await loginAs(page, request, USER);

  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav.getByRole("link", { name: "Stage Door" })).toHaveCount(0);

  await page.goto("/stage-door");
  await expect(page.getByRole("heading", { name: "Stage door is staff only" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to The Wall" })).toBeVisible();
  await expectAccessible(page);
});
