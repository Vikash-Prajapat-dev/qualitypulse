import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  // Password hashing is deliberately slow (bcrypt cost 12).
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.APP_URL ?? "http://localhost:3012",
    trace: "on-first-retry",
  },
  projects: [{ name: "phone", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3012/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
