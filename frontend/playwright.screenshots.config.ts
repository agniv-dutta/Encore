import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * Screenshot run only: `npm run screenshots`.
 *
 * The capture script lives in `e2e/screenshots.ts`, outside the normal
 * `*.spec.ts` pattern, so it never runs as part of `npm run e2e`.
 */
export default defineConfig({
  ...base,
  testMatch: /screenshots\.ts$/,
  reporter: [["list"]],
  outputDir: "test-results/screenshots",
});
