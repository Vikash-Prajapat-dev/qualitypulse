import { expect, test, type Page } from "@playwright/test";

// Needs a freshly seeded demo database (it adds records) and its SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "";
test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");

const stamp = Date.now();
const story = `E2E loop: wrong rack label ${stamp}`;
const fix = `E2E: relabel the rack ${stamp}`;
const helper = `E2E: check the label printer ${stamp}`;

async function signedIn(page: Page, phone: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

async function addAction(page: Page, text: string, owner: string) {
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Add action" }) });
  await form.getByLabel("What will be done").fill(text);
  await form.getByLabel("Who will do it").selectOption({ label: owner });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  await form.getByLabel("Due date").fill(today);
  await form.getByRole("button", { name: "Add action" }).click();
  await expect(item(page, text)).toBeVisible();
  // The boxes are emptied, ready for the next one.
  await expect(form.getByLabel("What will be done")).toHaveValue("");
}

const move = (page: Page, to: string) =>
  page.getByRole("button", { name: `Move to ${to}` }).click();
const current = (page: Page) => page.locator('[aria-current="step"]');
// An action's row. The timeline repeats the text but not as a whole element.
const item = (page: Page, text: string) =>
  page.locator("li").filter({ has: page.locator("p.font-medium", { hasText: text }) });

test("report, investigate, act, verify and close", async ({ page }) => {
  test.setTimeout(240_000);

  await page.goto("/report");
  await page.getByLabel("What happened?").fill(story);
  await page.getByLabel("Where? (department)").selectOption({ label: "Emergency" });
  await page.getByLabel("Medication").check();
  await page.getByLabel(/^Near-miss/).check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Reference number:")).toBeVisible();

  await signedIn(page, "9000000002");
  await page.goto("/incidents?status=NEW");
  await page.getByRole("link").filter({ hasText: story }).click();
  await expect(page.getByRole("heading", { name: /Incident #/ })).toBeVisible();
  const url = page.url();

  await page
    .getByLabel("Owner")
    .selectOption({ label: "Demo Quality Coordinator (Quality coordinator)" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await move(page, "Triaged");
  await move(page, "Investigating");

  await page.getByLabel("Process", { exact: true }).check();
  await page.getByLabel("Why 1?").fill("The label was out of date.");
  await page.getByLabel("Why 2?").fill("Nobody owns relabelling.");
  await page.getByLabel("Root cause, in short").fill("No one is assigned to rack labels.");
  await page.getByRole("button", { name: "Save investigation" }).click();
  await expect(page.getByText("Last saved by Demo Quality Coordinator")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Process", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Why 2?")).toHaveValue("Nobody owns relabelling.");

  await addAction(page, fix, "Demo Head, Emergency (Department head)");
  await addAction(page, helper, "Demo Head, ICU (Department head)");
  await move(page, "Action pending");
  await expect(page.getByRole("button", { name: "Move to Verifying" })).toBeDisabled();

  // A head of another department sees their action, but not the incident.
  await signedIn(page, "9000000011");
  await page.goto("/actions-list");
  const theirs = item(page, helper);
  await expect(theirs).toContainText("Emergency");
  await expect(theirs.getByRole("link")).toHaveCount(0);
  await expect(page.getByText(fix)).toHaveCount(0);
  await theirs.getByRole("button", { name: "Mark done" }).click();
  await expect(theirs.getByRole("button", { name: "Mark done" })).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByText(story)).toHaveCount(0);

  await signedIn(page, "9000000010");
  await page.goto("/actions-list?view=reminders");
  await expect(page.getByRole("heading", { name: "Demo Head, Emergency" })).toBeVisible();
  await item(page, fix).getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText(fix)).toHaveCount(0);

  await signedIn(page, "9000000002");
  await page.goto(url);
  await move(page, "Verifying");
  await expect(current(page)).toHaveText("Verifying");
  await expect(page.getByRole("button", { name: "Move to Closed" })).toBeDisabled();

  // The check fails once: the incident goes back to waiting.
  await item(page, fix).getByRole("button", { name: "Not done properly, reopen" }).click();
  await expect(current(page)).toHaveText("Action pending");
  await item(page, fix).getByRole("button", { name: "Mark done" }).click();
  await expect(item(page, fix).getByRole("button", { name: "Verify", exact: true })).toBeVisible();
  await move(page, "Verifying");
  await expect(current(page)).toHaveText("Verifying");

  for (const text of [fix, helper]) {
    await item(page, text).getByLabel("How was it checked?").fill("Looked at the rack today.");
    await item(page, text).getByRole("button", { name: "Verify", exact: true }).click();
    await expect(item(page, text).getByText("Checked: Looked at the rack today.")).toBeVisible();
  }
  await move(page, "Closed");
  await expect(current(page)).toHaveText("Closed");
  await expect(page.getByText("Moved from Verifying to Closed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save investigation" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add action" })).toHaveCount(0);
});
