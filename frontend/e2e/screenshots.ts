import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WEB_URL } from "../playwright.config";
import { ADMIN, API_URL, resetData, USER } from "./helpers/seed";
import { bookingDialog, loginAs, poster } from "./helpers/session";

/**
 * Submission screenshots. Run with `npm run screenshots`.
 *
 * This file deliberately does not match Playwright's `*.spec.ts` pattern, so
 * the capture pass never runs as part of `npm run e2e`.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../docs/screenshots");
const TOKEN_STORAGE_KEY = "encore.token";

fs.mkdirSync(outDir, { recursive: true });

async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(300);
}

async function shot(
  page: Page,
  name: string,
  { fullPage = true }: { fullPage?: boolean } = {},
): Promise<void> {
  await settle(page);
  await page.screenshot({
    path: path.join(outDir, name),
    fullPage,
    animations: "disabled",
  });
}

async function shotPoster(page: Page, name: string, nameFragment: string): Promise<void> {
  const article = poster(page, nameFragment);
  await article.scrollIntoViewIfNeeded();
  await settle(page);
  await article.screenshot({
    path: path.join(outDir, name),
    animations: "disabled",
  });
}

test("captures every screen listed in the polish brief", async ({ browser, page, request }) => {
  test.setTimeout(240_000);
  resetData();

  // Anonymous screens: login, register, locked landing, 404.
  const anonContext = await browser.newContext({
    baseURL: WEB_URL,
    viewport: { width: 1280, height: 900 },
  });
  const anon = await anonContext.newPage();

  await anon.goto("/login");
  await expect(anon.getByRole("heading", { name: "Back again?" })).toBeVisible();
  await shot(anon, "01-login.png");

  await anon.goto("/register");
  await expect(anon.getByRole("heading", { name: "Get on the list" })).toBeVisible();
  await shot(anon, "02-register.png");

  await anon.goto("/");
  await expect(
    anon.getByRole("heading", { name: "Show your ID to see what's on" }),
  ).toBeVisible();
  await shot(anon, "03-locked-landing.png");

  await anon.goto("/this-page-was-torn-down");
  await expect(anon.getByRole("heading", { name: "Nothing pasted here" })).toBeVisible();
  await shot(anon, "15-not-found.png");

  await anonContext.close();

  // The Wall, filters, sold-out poster, booking slip and printed ticket.
  await loginAs(page, request, USER);
  await expect(page.getByText("8 bills on the wall")).toBeVisible();
  await shot(page, "04-wall-default.png");

  await page.getByLabel("Look for a show").fill("Brass");
  await page.getByRole("radio", { name: "Concert" }).click();
  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByLabel("Max price").fill("30");
  await expect(page).toHaveURL(/q=Brass/);
  await expect(page).toHaveURL(/category=concert/);
  await expect(page).toHaveURL(/max_price=30/);
  await expect(page.getByText("1 bill on the wall")).toBeVisible();
  await shot(page, "05-wall-filters.png");

  await page.getByRole("button", { name: "Clear all" }).first().click();
  await expect(page.getByText("8 bills on the wall")).toBeVisible();
  await shotPoster(page, "06-poster-sold-out.png", "Sold Out Symphony");

  await poster(page, "Brass at the Foundry").getByRole("button", { name: "Book" }).click();
  const slip = bookingDialog(page);
  await expect(slip).toBeVisible();
  await slip.getByLabel("Tickets", { exact: true }).fill("2");
  await expect(slip.getByText("₹48", { exact: true })).toBeVisible();
  await shot(page, "07-booking-slip.png", { fullPage: false });

  await slip.getByRole("button", { name: "Confirm booking" }).click();
  await expect(slip.getByText(/Printed Stub/)).toBeVisible();
  await page.waitForTimeout(700);
  await shot(page, "08-printed-ticket.png", { fullPage: false });
  await slip.getByRole("button", { name: "Done" }).click();

  // Stub Drawer, then tear a stub and show the void half.
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Stub Drawer" })
    .click();
  await expect(page.getByRole("heading", { name: "Stub Drawer" })).toBeVisible();
  await expect(page.getByRole("article").filter({ hasText: "Brass at the Foundry" })).toHaveCount(2);
  await shot(page, "09-stub-drawer-upcoming.png");

  const stub = page.getByRole("article").filter({ hasText: "Brass at the Foundry" }).first();
  await stub.getByRole("button", { name: "Cancel booking" }).click();
  const confirm = page.getByRole("dialog", { name: "Cancel booking" });
  await confirm.getByRole("button", { name: "Confirm cancel" }).click();

  await page.getByRole("tab", { name: /Past & void/ }).click();
  const voidStub = page
    .getByRole("article")
    .filter({ hasText: "Brass at the Foundry" })
    .filter({ hasText: "VOID" });
  await expect(voidStub.first()).toBeVisible();
  await shot(page, "10-stub-void.png");

  // Stage Door: run-sheet, create form, duplicate error, add seats.
  await loginAs(page, request, ADMIN);
  await page
    .getByRole("navigation", { name: "Primary" })
    .getByRole("link", { name: "Stage Door" })
    .click();
  await expect(page.getByRole("heading", { name: "Stage Door" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "E2E-CONCERT-01" });
  await expect(row).toBeVisible();
  await shot(page, "11-stage-door.png");

  const startsAt = (() => {
    const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T19:30`;
  })();

  await page.getByLabel("Code").fill("E2E-CONCERT-01");
  await page.getByLabel("Name").fill("Duplicate Attempt");
  await page.getByLabel("Venue").fill("Test Hall");
  await page.getByLabel("Category").selectOption("concert");
  await page.getByLabel("Starts at").fill(startsAt);
  await page.getByLabel("Price").fill("45.00");
  await page.getByLabel("Total seats").fill("100");
  await shot(page, "12-stage-door-create.png", { fullPage: false });

  await page.getByRole("button", { name: "Pin up a new bill" }).click();
  await expect(page.getByText("Code already used by another bill")).toBeVisible();
  await shot(page, "13-stage-door-duplicate-code.png", { fullPage: false });

  await page.reload();
  const addSeatsRow = page.getByRole("row").filter({ hasText: "E2E-CONCERT-01" });
  await expect(addSeatsRow).toContainText("498 / 500");
  await addSeatsRow.getByRole("button", { name: "+50" }).click();
  await expect(addSeatsRow).toContainText("548 / 550");
  await shot(page, "14-stage-door-add-seats.png");

  // Mobile 375px: Wall, filter sheet and booking slip.
  const loginResponse = await request.post(`${API_URL}/api/auth/login`, { data: USER });
  expect(loginResponse.ok()).toBeTruthy();
  const { access_token: token } = (await loginResponse.json()) as { access_token: string };

  const mobileContext = await browser.newContext({
    baseURL: WEB_URL,
    viewport: { width: 375, height: 812 },
  });
  const mobile = await mobileContext.newPage();
  await mobile.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, value),
    { key: TOKEN_STORAGE_KEY, value: token },
  );

  await mobile.goto("/wall");
  await expect(mobile.getByRole("heading", { name: "The Wall" })).toBeVisible();
  await expect(mobile.getByText("8 bills on the wall")).toBeVisible();
  await shot(mobile, "16-mobile-wall.png");

  await mobile.getByRole("button", { name: /^Filters/ }).click();
  const sheet = mobile.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  await shot(mobile, "17-mobile-filters.png", { fullPage: false });

  await mobile.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await poster(mobile, "Brass at the Foundry").getByRole("button", { name: "Book" }).click();
  await expect(bookingDialog(mobile)).toBeVisible();
  await shot(mobile, "18-mobile-booking-slip.png", { fullPage: false });

  await mobileContext.close();
});
