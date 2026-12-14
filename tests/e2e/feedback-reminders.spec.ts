import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { loadEnv } from "../../scripts/load-env";
import { pickCurrency } from "./pickCurrency";

loadEnv();
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const MAILPIT = "http://127.0.0.1:54324";

// Feedback card + rating form, and the 1-week / 2-week "kids went quiet" reminders (local stack only).
test.describe.configure({ mode: "serial" });
test.setTimeout(240_000);

const email = `fbk-${randomUUID().slice(0, 8)}@example.test`;
const password = `fbk-${randomUUID()}`;
const home = `Feedback family ${randomUUID().slice(0, 4)}`;
let parent: Page;
let householdId = "";
let userId = "";

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

async function runCron() {
  const res = await parent.request.get(`/api/cron/idle-reminders?household=${householdId}`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect(res.ok()).toBe(true);
  return (await res.json()) as { due: number; emailed: number };
}

async function mailCount(subject: string): Promise<number> {
  const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email} subject:"${subject}"`)}`);
  return ((await r.json()) as { messages_count: number }).messages_count;
}

test("setup: a home with Liam, made 8 days ago", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  parent = await ctx.newPage();
  await parent.goto("/signup");
  await parent.getByLabel("Email").fill(email);
  await parent.getByLabel("Password").fill(password);
  await parent.getByRole("checkbox").check();
  await parent.getByRole("button", { name: "Create my account" }).click();
  await parent.getByLabel("Home name").fill(home);
  await pickCurrency(parent, "CAD");
  await parent.getByLabel("Language").selectOption("en");
  await parent.getByRole("button", { name: /add your kids/ }).click();
  await parent.getByLabel("Kid 1 name").fill("Liam");
  await parent.getByRole("button", { name: /pick chores/ }).click();
  await parent.getByRole("button", { name: /the tablet/ }).click();

  const { data: hh } = await admin.from("households").select("id").eq("name", home).single();
  householdId = hh!.id;
  const { data: m } = await admin.from("household_members").select("user_id").eq("household_id", householdId).single();
  userId = m!.user_id;
  await admin.from("households").update({ created_at: daysAgo(8) }).eq("id", householdId);
});

test("the feedback card shows on a week-old home and opens the form with the rating picked", async () => {
  await parent.goto("/admin/approvals");
  const card = parent.getByTestId("feedback-prompt");
  await expect(card).toBeVisible();
  await card.getByTestId("prompt-rating-4").click();
  await expect(parent).toHaveURL(/\/admin\/support\?kind=feedback&rating=4/);
  await expect(parent.getByTestId("rating-4")).toHaveAttribute("aria-checked", "true");

  // A rating alone is enough to send.
  await parent.getByRole("button", { name: "Send message" }).click();
  await expect(parent.getByText(/Thanks! Your message was sent/)).toBeVisible();
  const { data: rows } = await admin.from("support_messages").select("kind, rating, message").eq("user_id", userId);
  expect(rows).toEqual([{ kind: "feedback", rating: 4, message: "(rating only)" }]);

  // Feedback sent: the card stays away.
  await parent.goto("/admin/approvals");
  await expect(parent.getByRole("heading", { name: /Approvals|To approve/i }).first()).toBeVisible();
  await expect(parent.getByTestId("feedback-prompt")).toHaveCount(0);
});

test("Not now hides the card", async () => {
  await admin.from("support_messages").delete().eq("user_id", userId);
  await parent.goto("/admin/approvals");
  await parent.getByTestId("feedback-prompt").getByRole("button", { name: "Not now" }).click();
  await expect(parent.getByTestId("feedback-prompt")).toHaveCount(0);
  await expect
    .poll(async () => (await admin.from("household_members").select("feedback_prompt_dismissed_at").eq("user_id", userId).single()).data?.feedback_prompt_dismissed_at)
    .not.toBeNull();
  await parent.reload();
  await expect(parent.getByTestId("feedback-prompt")).toHaveCount(0);
});

test("1-week and 2-week reminders go out once each, then stop", async () => {
  // Home made 8 days ago, no chore ever: the 1-week reminder, once.
  expect(await runCron()).toMatchObject({ due: 1, emailed: 1 });
  expect(await runCron()).toMatchObject({ due: 0, emailed: 0 });
  await expect.poll(() => mailCount("No chores done yet")).toBe(1);

  // A week later: the 2-week one, once.
  await admin.from("households").update({ created_at: daysAgo(15) }).eq("id", householdId);
  expect(await runCron()).toMatchObject({ due: 1, emailed: 1 });
  expect(await runCron()).toMatchObject({ due: 0 });
  await expect.poll(() => mailCount("Still no chores for Liam")).toBe(1);

  // Past three weeks: nothing more.
  await admin.from("households").update({ created_at: daysAgo(25) }).eq("id", householdId);
  expect(await runCron()).toMatchObject({ due: 0 });
});

test("turning reminders off in Settings stops the email", async () => {
  await parent.goto("/admin/settings");
  const toggle = parent.getByTestId("idle-reminders-toggle");
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(parent.getByText("Reminders off")).toBeVisible();
  await expect
    .poll(async () => (await admin.from("household_members").select("idle_reminders_enabled").eq("user_id", userId).single()).data?.idle_reminders_enabled)
    .toBe(false);

  await admin.from("households").update({ created_at: daysAgo(9), idle_reminder_stage: 0, idle_reminder_anchor: null }).eq("id", householdId);
  expect(await runCron()).toMatchObject({ due: 1, emailed: 0 });
});

test.afterAll(async () => {
  if (userId) await admin.auth.admin.deleteUser(userId);
  if (householdId) await admin.from("households").delete().eq("id", householdId);
});
