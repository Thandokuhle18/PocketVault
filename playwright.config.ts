import { defineConfig } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4173";
const supabaseUrl = process.env.VITE_SUPABASE_URL;
if (!supabaseUrl || !["localhost", "127.0.0.1"].includes(new URL(supabaseUrl).hostname)) {
  throw new Error("Playwright requires VITE_SUPABASE_URL from the local Supabase stack.");
}
if (!process.env.VITE_SUPABASE_PUBLISHABLE_KEY || !process.env.SEED_PASSWORD) {
  throw new Error("Run Playwright through npm run test:e2e to load local test credentials.");
}

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 1440, height: 900 },
    trace: "off",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
