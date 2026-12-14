import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailLayout, sendEmail } from "@/lib/email/send";
import { appUrl } from "@/lib/env";
import { asLocale } from "@/lib/i18n";
import { sendApns, sendFcm } from "@/lib/push/providers";
import { buildIdleEmail, buildIdlePush, idleStageDue, localHour, type IdleStage } from "./idle";

/** Reminders go out at 5 pm in the family's own time zone: after school, before dinner. */
export const IDLE_REMINDER_LOCAL_HOUR = 17;

export interface IdleRunResult {
  checked: number;
  due: number;
  emailed: number;
  pushed: number;
}

/**
 * Hourly cron body. For each home where it's now 5 pm, with at least one kid: find the
 * newest chore any kid sent (or the day the home was made), and if a week or two weeks
 * have passed, claim the reminder (conditional update, so overlapping runs can't both
 * send) and send it by email and push to every parent who hasn't turned reminders off.
 * `only` + `ignoreHour` check one home at any hour, for a test run.
 */
export async function runIdleReminders(now = new Date(), opts: { only?: string; ignoreHour?: boolean } = {}): Promise<IdleRunResult> {
  const admin = createAdminClient();
  const result: IdleRunResult = { checked: 0, due: 0, emailed: 0, pushed: 0 };

  let q = admin.from("households").select("id, locale, timezone, created_at, idle_reminder_stage, idle_reminder_anchor");
  if (opts.only) q = q.eq("id", opts.only);
  const { data: homes } = await q;

  for (const h of homes ?? []) {
    if (!opts.ignoreHour && localHour(now, h.timezone) !== IDLE_REMINDER_LOCAL_HOUR) continue;
    result.checked++;

    const { data: kids } = await admin
      .from("kids")
      .select("name")
      .eq("household_id", h.id)
      .is("archived_at", null)
      .order("sort_order")
      .order("created_at");
    if (!kids?.length) continue;

    const { data: last } = await admin
      .from("submissions")
      .select("submitted_at")
      .eq("household_id", h.id)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const lastActivity = new Date(last?.submitted_at ?? h.created_at);
    const stage = idleStageDue({
      lastActivity,
      storedStage: h.idle_reminder_stage,
      storedAnchor: h.idle_reminder_anchor ? new Date(h.idle_reminder_anchor) : null,
      now,
    });
    if (!stage) continue;
    result.due++;

    // Claim it: only the run that still sees the values we read gets to send.
    let claim = admin
      .from("households")
      .update({ idle_reminder_stage: stage, idle_reminder_anchor: lastActivity.toISOString() })
      .eq("id", h.id)
      .eq("idle_reminder_stage", h.idle_reminder_stage);
    claim = h.idle_reminder_anchor ? claim.eq("idle_reminder_anchor", h.idle_reminder_anchor) : claim.is("idle_reminder_anchor", null);
    const { data: claimed } = await claim.select("id");
    if (!claimed?.length) continue;

    const sent = await sendTo(admin, h.id, {
      stage,
      locale: asLocale(h.locale),
      kidNames: kids.map((k) => k.name),
      neverStarted: !last,
    });
    result.emailed += sent.emailed;
    result.pushed += sent.pushed;
  }
  return result;
}

async function sendTo(
  admin: ReturnType<typeof createAdminClient>,
  householdId: string,
  input: { stage: IdleStage; locale: ReturnType<typeof asLocale>; kidNames: string[]; neverStarted: boolean },
): Promise<{ emailed: number; pushed: number }> {
  const { data: members } = await admin
    .from("household_members")
    .select("user_id, role, idle_reminders_enabled")
    .eq("household_id", householdId);
  const parents = (members ?? []).filter((m) => m.idle_reminders_enabled && (m.role === "owner" || m.role === "parent"));
  if (!parents.length) return { emailed: 0, pushed: 0 };

  let emailed = 0;
  const email = buildIdleEmail({ ...input, appUrl: appUrl() });
  const html = emailLayout(email.title, email.bodyHtml, input.locale);
  for (const p of parents) {
    const to = (await admin.auth.admin.getUserById(p.user_id)).data.user?.email;
    if (!to) continue;
    if (await sendEmail({ to, subject: email.subject, html })) {
      emailed++;
      await admin.from("email_log").insert({ household_id: householdId, kind: "idle_reminder", recipient_user_id: p.user_id });
    }
  }

  let pushed = 0;
  const { data: tokens } = await admin
    .from("push_tokens")
    .select("id, token, platform, locale")
    .in("user_id", parents.map((p) => p.user_id));
  const gone: string[] = [];
  await Promise.allSettled(
    (tokens ?? []).map(async (t) => {
      const text = buildIdlePush({ stage: input.stage, locale: asLocale(t.locale ?? input.locale), kidNames: input.kidNames });
      const push = { ...text, data: { type: "reminder" as const } };
      const r = t.platform === "ios" ? await sendApns(t.token, push) : await sendFcm(t.token, push);
      if (r === "sent") pushed++;
      if (r === "gone") gone.push(t.id);
    }),
  );
  if (gone.length) await admin.from("push_tokens").delete().in("id", gone);
  return { emailed, pushed };
}
