import { expect, test } from "@playwright/test";

const password = process.env.SEED_PASSWORD ?? "";

test("landing page in English and Hindi, with no sideways scrolling", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Report in 60 seconds. Fix it for good.",
  );
  await expect(page.getByText("Anonymous means anonymous")).toBeVisible();
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("रिपोर्ट करें");
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.goto("/report");
  await expect(page.getByLabel("दवा")).toBeVisible();
});

test("the app can be installed and opens on the report form", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/report");
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  for (const path of ["/sw.js", "/offline.html"]) expect((await request.get(path)).ok()).toBe(true);
});

test("the demo reset is not there on a hospital's own install", async ({ request }) => {
  expect((await request.get("/api/demo/reset")).status()).toBe(404);
});

test("the quality team prints a QR poster for the report form", async ({ page }) => {
  test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");
  await page.goto("/poster");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Phone number").fill("9000000002");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "QR poster" }).click();
  await expect(page.getByRole("img", { name: /\/report$/ }).locator("svg")).toBeVisible();
  await expect(page.getByText("Scan to report it.", { exact: false })).toBeVisible();
});
