import { expect, test, type Page } from "@playwright/test";

// Needs a freshly seeded demo database (it adds records) and its SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "";
test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");
test.describe.configure({ mode: "serial" });

const story = `E2E: drip stand tipped over ${Date.now()}`;
let incidentUrl = "";

async function signIn(page: Page, phone: string) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

async function fillReport(page: Page, description: string) {
  await page.getByLabel("What happened?").fill(description);
  await page.getByLabel("Where? (department)").selectOption({ label: "Emergency" });
  await page.getByLabel("Fall").check();
  await page.getByLabel(/^Minor/).check();
}

test("a visitor reports anonymously from a phone, with a photo", async ({ page }) => {
  const started = Date.now();
  await page.goto("/report");
  // A real PNG, so the phone-side conversion to JPEG is exercised.
  const picture = await page.screenshot();
  await expect(page.getByText("Do not write patient or staff names.")).toBeVisible();
  await fillReport(page, story);
  await page.getByLabel("Report anonymously").check();
  await page.getByText("Add a patient ID").click();
  await page.getByLabel("Photo").setInputFiles({
    name: "ward.png",
    mimeType: "image/png",
    buffer: picture,
  });
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Reference number:")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(60_000);

  expect((await page.request.get("/api/incidents")).status()).toBe(401);
  await page.goto("/incidents");
  await expect(page).toHaveURL(/\/login$/);
});

test("the quality coordinator triages, assigns and moves it on", async ({ page }) => {
  await signIn(page, "9000000002");
  await page.getByRole("link", { name: "New, waiting for triage" }).click();
  await page.getByRole("link").filter({ hasText: story }).click();
  await expect(page.getByRole("heading", { name: /Incident #/ })).toBeVisible();
  incidentUrl = page.url();

  await expect(page.getByText("Anonymous", { exact: true })).toBeVisible();
  const photo = page.getByRole("img", { name: "Photo attached to the report" });
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Move to Triaged" }).click();
  await expect(page.getByText("Assign an owner first.")).toBeVisible();

  await page.getByLabel("Severity").selectOption("MODERATE");
  await page
    .getByLabel("Owner")
    .selectOption({ label: "Demo Quality Coordinator (Quality coordinator)" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  // The lists must show what was saved, not what was there when the page opened.
  await expect(page.getByLabel("Severity")).toHaveValue("MODERATE");
  await expect(page.getByLabel("Owner")).not.toHaveValue("");

  await page.getByRole("button", { name: "Move to Investigating" }).click();
  await page.getByRole("button", { name: "Move to Action pending" }).click();
  await expect(page.getByRole("button", { name: "Move to Verifying" })).toBeDisabled();
  await expect(page.getByText("At least one corrective action is needed first.")).toBeVisible();
});

test("department heads see only their own department, without the reporter", async ({
  page,
  browser,
}) => {
  await signIn(page, "9000000010");
  await page.goto(incidentUrl);
  await expect(page.getByText(story)).toBeVisible();
  await expect(page.getByText("Triage and assignment")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Move to Investigating" })).toBeVisible();

  const id = incidentUrl.split("/").at(-1);
  const refused = await page.request.patch(`/api/incidents/${id}`, { data: { severity: "MINOR" } });
  expect(refused.status()).toBe(403);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, "9000000011");
  expect((await other.request.get(`/api/incidents/${id}`)).status()).toBe(404);
  expect((await other.request.get(`/api/incidents/${id}/photo`)).status()).toBe(404);
  await other.context().close();
});

test("a signed-in report carries a name that only the quality team sees", async ({
  page,
  browser,
}) => {
  const named = `${story} (named)`;
  await signIn(page, "9000000010");
  await page.goto("/report");
  await expect(page.getByText("Your name will be attached: Demo Head, Emergency")).toBeVisible();
  await fillReport(page, named);
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Reference number:")).toBeVisible();

  await page.goto("/incidents?status=NEW");
  await page.getByRole("link").filter({ hasText: named }).click();
  await expect(page.getByRole("heading", { name: /Incident #/ })).toBeVisible();
  await expect(page.getByText("Reported by")).toHaveCount(0);

  const quality = await (await browser.newContext()).newPage();
  await signIn(quality, "9000000002");
  await quality.goto(page.url());
  await expect(quality.getByText("Reported by")).toBeVisible();
  await expect(quality.locator("dd", { hasText: "Demo Head, Emergency" })).toBeVisible();
  await quality.context().close();
});

test("closing is blocked until actions are checked; management only reads", async ({
  page,
  browser,
}) => {
  await signIn(page, "9000000002");
  await page.goto("/incidents?status=VERIFYING");
  await page.locator("ul li a").first().click();
  await expect(page.getByRole("button", { name: "Move to Closed" })).toBeDisabled();
  await expect(page.getByText("Every action must be checked first.")).toBeVisible();

  await page.goto("/incidents?status=ALL&overdue=1");
  await page.locator("ul li a").first().click();
  await expect(page.getByText(/\d+ days? overdue/)).toBeVisible();

  const manager = await (await browser.newContext()).newPage();
  await signIn(manager, "9000000003");
  await manager.goto(incidentUrl);
  await expect(manager.getByText(story)).toBeVisible();
  await expect(manager.getByRole("button", { name: /Move to/ })).toHaveCount(0);
  await manager.context().close();
});
