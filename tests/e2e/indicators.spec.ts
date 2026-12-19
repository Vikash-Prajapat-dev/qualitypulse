import { expect, test, type Page } from "@playwright/test";

// Needs a freshly seeded demo database (it changes records) and its SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "";
test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");

async function signedIn(page: Page, phone: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

test("enter a month of indicator data and see the run chart move", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, "9000000002");

  await page.goto("/indicators/entry");
  const first = page.locator("fieldset").first();
  // "Name (Department)" for a department's indicator.
  const name = (await first.locator("legend").innerText()).replace(/ \([^)]*\)$/, "");
  const numerator = first.locator('input[name^="numerator."]');
  const id = (await numerator.getAttribute("name"))!.split(".")[1]!;
  const before = Number(await numerator.inputValue());

  const curve = page.locator(".recharts-line-curve");
  await page.goto(`/indicators/${id}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const shape = await curve.getAttribute("d");

  await page.goto("/indicators/entry");
  await numerator.fill(String(before + 7));
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.goto(`/indicators/${id}`);
  await expect(curve).not.toHaveAttribute("d", shape!);
  await expect(page.getByRole("cell", { name: String(before + 7), exact: true })).toBeVisible();
});

test("scorecards, reports and CSV for the quality team", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, "9000000002");

  await page.getByRole("link", { name: "Scorecards" }).click();
  await expect(page.getByRole("heading", { name: /Department scorecards/ })).toBeVisible();
  await expect(page.getByText("Incidents per 1,000 patient days").first()).toBeVisible();

  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page.getByText("Incidents per month")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download incidents (CSV)" }).click();
  expect((await download).suggestedFilename()).toMatch(/^incidents-.*\.csv$/);

  await page.getByRole("link", { name: "Monthly meeting pack" }).click();
  await expect(page.getByRole("heading", { name: /Quality meeting pack/ })).toBeVisible();
});

test("the audit log is for admins and scorecards are not", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, "9000000001");
  await page.getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
  await page.goto("/scorecards");
  await expect(page).toHaveURL(/dashboard\?denied/);
});
