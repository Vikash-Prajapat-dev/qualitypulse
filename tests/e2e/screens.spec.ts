import { expect, test, type Page } from "@playwright/test";

import en from "../../messages/en.json";

// Every screen, for every role, in both languages, on a phone.
// Needs a seeded demo database and its SEED_PASSWORD.
const password = process.env.SEED_PASSWORD ?? "";
test.skip(!password, "Set SEED_PASSWORD to the password the database was seeded with");

const phones = {
  ADMIN: "9000000001",
  QUALITY: "9000000002",
  MANAGEMENT: "9000000003",
  HOD: "9000000010",
} as const;
type Role = keyof typeof phones;

const all: Role[] = ["ADMIN", "QUALITY", "MANAGEMENT", "HOD"];
const incidents: Role[] = ["QUALITY", "MANAGEMENT", "HOD"];
// Written out here, not read from the app, so a permission change has to be made twice.
const screens: [string, Role[]][] = [
  ["/dashboard", all],
  ["/incidents", incidents],
  ["/incidents/:incident", incidents],
  ["/actions-list", incidents],
  ["/actions-list?view=reminders", incidents],
  ["/indicators", ["ADMIN", "QUALITY", "MANAGEMENT"]],
  ["/indicators/:indicator", ["ADMIN", "QUALITY", "MANAGEMENT"]],
  ["/indicators/entry", ["ADMIN", "QUALITY"]],
  ["/scorecards", ["QUALITY", "MANAGEMENT"]],
  ["/reports", ["QUALITY", "MANAGEMENT"]],
  ["/reports/pack", ["QUALITY", "MANAGEMENT"]],
  ["/poster", ["ADMIN", "QUALITY"]],
  ["/admin/departments", ["ADMIN"]],
  ["/admin/incident-types", ["ADMIN"]],
  ["/admin/indicators", ["ADMIN", "QUALITY"]],
  ["/admin/users", ["ADMIN"]],
  ["/admin/audit", ["ADMIN"]],
];

// A missing translation shows as its key, such as "nav.poster".
const rawKey = new RegExp(`\\b(${Object.keys(en).join("|")})\\.[A-Za-z_]+`);

async function looksRight(page: Page, where: string) {
  await expect(page.locator("h1").first(), where).toBeVisible();
  expect(await page.locator("body").innerText(), where).not.toMatch(rawKey);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `${where} scrolls sideways`).toBeLessThanOrEqual(0);
}

async function setLanguage(page: Page, locale: "en" | "hi") {
  const url = process.env.APP_URL ?? "http://localhost:3012";
  await page.context().addCookies([{ name: "qp_locale", value: locale, url }]);
}

const firstLink = async (page: Page, list: string, prefix: string) => {
  await page.goto(list);
  return page.locator(`main a[href^="${prefix}c"]`).first().getAttribute("href");
};

for (const role of all) {
  test(`screens for ${role}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.goto("/login");
    await page.getByLabel("Phone number").fill(phones[role]);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

    const ids: Record<string, string | null> = {};
    if (incidents.includes(role)) {
      ids["/incidents/:incident"] = await firstLink(page, "/incidents", "/incidents/");
    }
    if (role !== "HOD") {
      ids["/indicators/:indicator"] = await firstLink(page, "/indicators", "/indicators/");
    }

    for (const locale of ["en", "hi"] as const) {
      await setLanguage(page, locale);
      for (const [path, allowed] of screens) {
        const where = `${role} ${locale} ${path}`;
        if (!allowed.includes(role)) {
          // A placeholder is enough: the role is refused before anything is looked up.
          await page.goto(path.replace(/:\w+/, "none"));
          await expect(page, where).toHaveURL(/dashboard\?denied=1/);
          continue;
        }
        const response = await page.goto(ids[path] ?? path);
        expect(response?.status(), where).toBe(200);
        expect(new URL(page.url()).pathname, where).not.toBe("/login");
        await expect(page.locator("html"), where).toHaveAttribute("lang", locale);
        await looksRight(page, where);
      }
    }
  });
}

test("public screens in both languages", async ({ page }) => {
  for (const locale of ["en", "hi"] as const) {
    await setLanguage(page, locale);
    for (const path of ["/", "/report", "/login", "/no-such-page"]) {
      await page.goto(path);
      await looksRight(page, `${locale} ${path}`);
    }
  }
});

test("a report sent in Hindi", async ({ page }) => {
  await setLanguage(page, "hi");
  await page.goto("/report");
  await page.getByLabel("क्या हुआ?").fill("वार्ड में फ़र्श गीला था, कोई गिरा नहीं।");
  await page.getByLabel("कहाँ? (विभाग)").selectOption({ label: "आपातकालीन" });
  await page.getByLabel("गिरना").check();
  await page.getByLabel(/^बाल-बाल बचाव/).check();
  await page.getByLabel("गुमनाम रिपोर्ट करें").check();
  await page.getByRole("button", { name: "रिपोर्ट भेजें" }).click();
  await expect(page.getByText("संदर्भ संख्या:", { exact: false })).toBeVisible();
});
