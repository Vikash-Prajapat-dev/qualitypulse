import { expect, test, type Page } from "@playwright/test";

// Needs a freshly seeded demo database (it adds records) and its SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "";
test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");
test.describe.configure({ mode: "serial" });

async function signIn(page: Page, phone: string, secret = password) {
  await page.goto("/login");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("pages and APIs are closed to visitors", async ({ page }) => {
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/indicators")).status()).toBe(401);
});

test("admin manages departments, types, indicators and users", async ({ page }) => {
  await signIn(page, "9000000001");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.getByRole("link", { name: "Departments" }).click();
  const addDepartment = page.locator("form").filter({ has: page.getByRole("button", { name: "Add" }) });
  await addDepartment.getByLabel("Name").fill("Radiology");
  await addDepartment.getByRole("button", { name: "Add" }).click();
  await expect(addDepartment.getByRole("status")).toHaveText("Saved.");
  await addDepartment.getByLabel("Name").fill("radiology");
  await addDepartment.getByRole("button", { name: "Add" }).click();
  await expect(addDepartment.getByRole("status")).toContainText("already used");

  await page.getByRole("link", { name: "Incident types" }).click();
  await expect(page.getByText("Sentinel", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Indicators", exact: true }).click();
  await expect(page.getByText("These are starter definitions.")).toBeVisible();
  await page.getByRole("button", { name: "Import starter definitions" }).click();
  await expect(page.getByText("Definitions added: 0")).toBeVisible();

  const created = await page.request.post("/api/indicators", {
    data: { code: "e2e_one", name: "E2E", numeratorLabel: "a", denominatorLabel: "b", scale: 100, goodDirection: "LOW" },
  });
  expect(created.status()).toBe(201);
  const { indicator } = await created.json();
  const bad = await page.request.patch(`/api/indicators/${indicator.id}`, { data: { scale: 7 } });
  expect(bad.status()).toBe(400);
  const renamed = await page.request.patch(`/api/indicators/${indicator.id}`, { data: { target: 4 } });
  expect((await renamed.json()).indicator).toMatchObject({ name: "E2E", target: 4, active: true });
  const kept = await page.request.patch(`/api/indicators/${indicator.id}`, { data: { name: "E2E two" } });
  expect((await kept.json()).indicator).toMatchObject({ name: "E2E two", target: 4 });

  await page.getByRole("link", { name: "Users" }).click();
  await page.getByText("Add a user").click();
  const addUser = page.locator("form").filter({ has: page.getByLabel("Phone number (10 digits)") });
  await addUser.getByLabel("Phone number (10 digits)").fill("+91 90000 00099");
  await addUser.getByLabel("Name").fill("E2E Quality");
  await addUser.getByLabel("Role").selectOption("QUALITY");
  await addUser.getByLabel("Password (8 characters or more)").fill("first-password");
  await addUser.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("9000000099 · Quality coordinator · Active")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("deactivating a user ends their session at once", async ({ page, browser }) => {
  await signIn(page, "9000000099", "first-password");
  await expect(page.getByRole("link", { name: "Indicators", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, "9000000001");
  await admin.getByRole("link", { name: "Users" }).click();
  await admin.getByText("E2E Quality").click();
  const form = admin.locator("form").filter({ has: admin.locator('input[name="id"]'), visible: true });
  await form.getByLabel("Active").uncheck();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText("9000000099 · Quality coordinator · Inactive")).toBeVisible();

  expect((await page.request.get("/api/indicators")).status()).toBe(401);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await admin.context().close();
});

test("a department head is kept out of admin pages and APIs, in Hindi too", async ({ page }) => {
  await signIn(page, "9000000010");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByRole("alert").filter({ hasText: "cannot open" })).toBeVisible();
  expect((await page.request.get("/api/indicators")).status()).toBe(403);

  await page.getByRole("button", { name: "हिन्दी में देखें" }).click();
  await expect(page.getByRole("heading", { name: "डैशबोर्ड" })).toBeVisible();
});

test("five wrong passwords lock the number for a while", async ({ page }) => {
  for (let attempt = 0; attempt < 5; attempt++) {
    await signIn(page, "9000000015", "wrong-password");
    await expect(page.getByText("Could not sign in.")).toBeVisible();
  }
  await signIn(page, "9000000015");
  await expect(page.getByText("Could not sign in.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
