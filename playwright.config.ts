import { defineConfig, devices } from "@playwright/test";

// Without the password most tests skip, which would look like a pass in CI.
if (process.env.CI && !process.env.SEED_PASSWORD) throw new Error("Set SEED_PASSWORD in CI");

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  // Password hashing is deliberately slow (bcrypt cost 12).
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 1,
  // Tests add records, so a second attempt would start from a different database.
  retries: 0,
  use: {
    baseURL: process.env.APP_URL ?? "http://localhost:3012",
    trace: "retain-on-failure",
  },
  projects: [{ name: "phone", use: { ...devices["Pixel 7"] } }],
  webServer: {
    // CI tests the built app.
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: "http://localhost:3012/api/health",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
