"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { ActionError, requireParent, runAction } from "@/lib/auth/session";
import { brand } from "@/lib/brand";
import { emailLayout, sendEmail } from "@/lib/email/send";
import { parentT } from "@/lib/i18n/parent";
import { zodErrorMessage } from "@/lib/i18n/parent/zodError";

const SupportInput = z.object({
  kind: z.enum(["feedback", "feature", "bug", "question", "other"]),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  message: z.string().trim().max(4000),
  page: z.string().max(300).nullable().optional(),
  userAgent: z.string().max(400).nullable().optional(),
});

const KIND_LABEL = { feedback: "⭐ Feedback", feature: "💡 Feature request", bug: "🐞 Bug", question: "❓ Question", other: "💬 Other" } as const;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A parent sends the owners a feature request, bug report or question. Works in read-only homes too. */
export async function sendSupportMessage(input: z.input<typeof SupportInput>) {
  return runAction(async () => {
    const ctx = await requireParent();
    const parsed = SupportInput.safeParse(input);
    if (!parsed.success) throw new ActionError("invalid", zodErrorMessage(ctx.locale, parsed.error.issues));
    const { kind, page, userAgent } = parsed.data;
    // Only general feedback carries a rating, and with a rating the words are optional.
    const rating = kind === "feedback" ? (parsed.data.rating ?? null) : null;
    const message = parsed.data.message || (rating ? "(rating only)" : "");
    if (message.length < 3) throw new ActionError("invalid", parentT(ctx.locale)("b.err.tellMore"));

    const since = new Date(Date.now() - 3_600_000).toISOString();
    const { count } = await ctx.supabase
      .from("support_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.user.id)
      .gte("created_at", since);
    if ((count ?? 0) >= 10) throw new ActionError("invalid", parentT(ctx.locale)("b.err.tooManyMessages"));

    const { error } = await ctx.supabase.from("support_messages").insert({
      household_id: ctx.household.id,
      user_id: ctx.user.id,
      email: ctx.user.email,
      kind,
      rating,
      message,
      page: page ?? null,
      user_agent: userAgent ?? null,
    });
    if (error) throw error;

    // Best effort: the message is already saved for the platform panel.
    // Sent after the response, so a slow email service never keeps the parent waiting.
    after(() =>
      sendEmail({
      to: brand.supportEmail,
      replyTo: ctx.user.email,
      subject: `${KIND_LABEL[kind]}${rating ? ` ${rating}/5` : ""} from ${ctx.household.name}`,
      html: emailLayout(
        KIND_LABEL[kind],
        `${rating ? `<p style="font-size:24px;margin:0 0 8px">${"★".repeat(rating)}${"☆".repeat(5 - rating)} (${rating}/5)</p>` : ""}<p style="white-space:pre-wrap;font-size:16px;line-height:1.5">${esc(message)}</p>
<p style="font-size:13px;color:#7A5A48">From ${esc(ctx.user.email)} · home “${esc(ctx.household.name)}”${page ? ` · page ${esc(page)}` : ""}<br>Reply to this email to answer them.</p>`,
        false,
      ),
    }),
    );
    revalidatePath("/admin/support");
    revalidatePath("/admin/approvals");
  });
}

/** "Not now" on the feedback card: hide it for this parent for a while. */
export async function dismissFeedbackPrompt() {
  return runAction(async () => {
    const ctx = await requireParent();
    const { error } = await ctx.supabase
      .from("household_members")
      .update({ feedback_prompt_dismissed_at: new Date().toISOString() })
      .eq("household_id", ctx.household.id)
      .eq("user_id", ctx.user.id);
    if (error) throw error;
    revalidatePath("/admin/approvals");
  });
}
