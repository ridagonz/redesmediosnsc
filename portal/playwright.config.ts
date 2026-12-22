import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
const exe = process.env.CHROMIUM_PATH ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
export default defineConfig({
  testDir: "tests/e2e", timeout: 60_000, expect: { timeout: 10_000 }, workers: 1, reporter: "line",
  use: { baseURL: "http://localhost:3000", timezoneId: "Europe/Madrid", locale: "es-CO", launchOptions: { executablePath: exe }, viewport: { width: 1366, height: 900 } },
  projects: [{ name: "escritorio", testIgnore: /movil/ }, { name: "movil", testMatch: /movil/, use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } }],
});
