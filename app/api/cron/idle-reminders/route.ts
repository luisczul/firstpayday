import { NextResponse } from "next/server";
import { z } from "zod";
import { safeEqual } from "@/lib/crypto";
import { runIdleReminders } from "@/lib/reminders/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Hourly (vercel.json cron): a friendly nudge to parents when no kid has done a chore
 * for a week, and one more after two weeks, at 5 pm local time.
 * `?household=<id>` (with the same Bearer CRON_SECRET) checks just that home at any hour, for testing.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const only = new URL(req.url).searchParams.get("household");
  if (only !== null && !z.uuid().safeParse(only).success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json(await runIdleReminders(new Date(), only ? { only, ignoreHour: true } : {}));
}
