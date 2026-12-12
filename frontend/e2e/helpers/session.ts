import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { API_URL, TOKEN_STORAGE_KEY } from "./seed";

export interface Account {
  email: string;
  password: string;
}

/** Log in through the API and plant the token before the SPA boots. */
export async function loginAs(
  page: Page,
  request: APIRequestContext,
  account: Account,
): Promise<string> {
  const response = await request.post(`${API_URL}/api/auth/login`, { data: account });
  expect(response.ok()).toBeTruthy();
  const { access_token: token } = (await response.json()) as { access_token: string };

  await page.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, value),
    { key: TOKEN_STORAGE_KEY, value: token },
  );
  await page.goto("/wall");
  await expect(page.getByRole("heading", { name: "The Wall" })).toBeVisible();
  return token;
}

export function poster(page: Page, name: string) {
  return page.getByRole("article").filter({ hasText: name });
}

export function bookingDialog(page: Page) {
  return page.getByRole("dialog", { name: "Booking slip" });
}
