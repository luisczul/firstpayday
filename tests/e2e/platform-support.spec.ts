import { expect, test, type Browser } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { loadEnv } from "../../scripts/load-env";

loadEnv();
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

// The owner's support inbox in the control panel: every parent message, triaged new / read / done.
test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const tag = randomUUID().slice(0, 8);
const password = `inb-${randomUUID()}`;
const ownerEmail = `inbox-owner-${tag}@example.test`;
const plainEmail = `inbox-plain-${tag}@example.test`;
const realText = `Kids love the payday confetti ${tag}`;
const testText = `Automated run message ${tag}`;
const userIds: string[] = [];

async function createUser(email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userIds.push(data.user.id);
  return data.user.id;
}

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByLabel("Home name").or(page.getByRole("heading", { name: "Approvals" }))).toBeVisible({ timeout: 45_000 });
  return page;
}

test.beforeAll(async () => {
  const ownerId = await createUser(ownerEmail);
  await createUser(plainEmail);
  await admin.from("platform_admins").upsert({ user_id: ownerId });
  const { error } = await admin.from("support_messages").insert([
    { email: `parent-${tag}@example.com`, kind: "feedback", rating: 5, message: realText, page: "/admin/support" },
    { email: `rev-${tag}@example.test`, kind: "bug", message: testText },
  ]);
  if (error) throw error;
});

test.afterAll(async () => {
  await admin.from("support_messages").delete().in("message", [realText, testText]);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

test("the owner reads parents' messages, with test-run messages tucked away, and marks one done", async ({ browser }) => {
  const page = await signIn(browser, ownerEmail);
  await page.goto("/platform");
  await page.getByRole("link", { name: /Support inbox/ }).click();
  await expect(page).toHaveURL(/\/platform\/support$/);
  await expect(page.getByRole("heading", { name: "First Payday · Support inbox" })).toBeVisible();

  const real = page.getByRole("listitem").filter({ hasText: realText });
  await expect(real).toBeVisible();
  await expect(real).toContainText("⭐ Feedback");
  await expect(real).toContainText("5/5");
  await expect(real).toContainText(`parent-${tag}@example.com`);
  await expect(page.getByText(testText)).toHaveCount(0);

  // Automated test messages only appear on request, labelled.
  await page.getByRole("link", { name: /Show \d+ automated test message/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: testText })).toContainText("test");
  await page.getByRole("link", { name: /Hide \d+ automated test message/ }).click();
  await expect(page.getByText(testText)).toHaveCount(0);

  // Filter by kind.
  await page.getByRole("link", { name: "🐞 Bug" }).click();
  await expect(page.getByText(realText)).toHaveCount(0);
  await page.getByRole("link", { name: "Every kind" }).click();

  // Done leaves the open list, shows under Done, and is logged.
  await real.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText(realText)).toHaveCount(0);
  await page.getByRole("link", { name: "Done", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: realText })).toBeVisible();
  const { data: row } = await admin.from("support_messages").select("id, status").eq("message", realText).single();
  expect(row?.status).toBe("done");
  const { data: log } = await admin.from("audit_log").select("details").eq("action", "support.set_status").order("created_at", { ascending: false }).limit(1).single();
  expect(log?.details).toMatchObject({ message_id: row?.id, before: "new", status: "done" });
});

test("a parent who is not a platform admin gets a 404", async ({ browser }) => {
  const page = await signIn(browser, plainEmail);
  const res = await page.goto("/platform/support");
  expect(res?.status()).toBe(404);
  await expect(page.getByText(realText)).toHaveCount(0);
});
