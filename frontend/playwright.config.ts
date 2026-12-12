import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "../backend");
const databasePath = path.resolve(backendDir, "e2e.db").replace(/\\/g, "/");
const databaseUrl = `sqlite:///${databasePath}`;

export const API_PORT = 8010;
export const WEB_PORT = 4180;
export const API_URL = `http://localhost:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["list"],
  ],
  outputDir: "test-results",
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `python -m uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: backendDir,
      url: `${API_URL}/health`,
      env: {
        DATABASE_URL: databaseUrl,
        JWT_SECRET: "e2e-playwright-secret-that-is-long-enough-32",
        JWT_ALGORITHM: "HS256",
        ACCESS_TOKEN_EXPIRE_MINUTES: "60",
        CORS_ORIGINS: WEB_URL,
      },
      timeout: 60_000,
      reuseExistingServer: false,
    },
    {
      command: `npm run build && npm run preview -- --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      env: { VITE_API_URL: API_URL },
      timeout: 180_000,
      reuseExistingServer: false,
    },
  ],
});
