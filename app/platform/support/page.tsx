import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/auth/platform";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTestMessage, RATING_FACES } from "@/lib/feedback";
import { brand } from "@/lib/brand";
import { Badge, Card } from "@/components/ui";
import { StatusButtons } from "./StatusButtons";

export const metadata = { title: "Support inbox" };
export const dynamic = "force-dynamic";

const KINDS = ["feedback", "feature", "bug", "question", "other"] as const;
type Kind = (typeof KINDS)[number];
const KIND_LABEL: Record<Kind, string> = { feedback: "⭐ Feedback", feature: "💡 Idea", bug: "🐞 Bug", question: "❓ Question", other: "💬 Other" };
const SHOW = ["open", "done", "all"] as const;
type Show = (typeof SHOW)[number];
const SHOW_LABEL: Record<Show, string> = { open: "Open", done: "Done", all: "All" };

type Params = { kind?: string; show?: string; tests?: string };

export default async function SupportInboxPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const kind = KINDS.find((k) => k === params.kind) ?? null;
  const show: Show = SHOW.find((s) => s === params.show) ?? "open";
  const withTests = params.tests === "1";

  const admin = createAdminClient();
  const [{ data: messages, error }, { data: households }] = await Promise.all([
    admin.from("support_messages").select("*").order("created_at", { ascending: false }).limit(1000),
    admin.from("households").select("id, name"),
  ]);
  if (error) throw error;
  const homeName = new Map((households ?? []).map((h) => [h.id, h.name]));

  const all = messages ?? [];
  const real = all.filter((m) => !isTestMessage(m.email));
  const testCount = all.length - real.length;
  const pool = withTests ? all : real;
  const rows = pool.filter((m) => (!kind || m.kind === kind) && (show === "all" || (show === "done" ? m.status === "done" : m.status !== "done")));

  const rated = real.filter((m) => m.rating != null);
  const average = rated.length ? rated.reduce((sum, m) => sum + (m.rating ?? 0), 0) / rated.length : null;
  const newCount = real.filter((m) => m.status === "new").length;

  const href = (next: Partial<{ kind: Kind | null; show: Show; tests: boolean }>) => {
    const k = next.kind === undefined ? kind : next.kind;
    const s = next.show ?? show;
    const t = next.tests ?? withTests;
    const qs = new URLSearchParams();
    if (k) qs.set("kind", k);
    if (s !== "open") qs.set("show", s);
    if (t) qs.set("tests", "1");
    const q = qs.toString();
    return q ? `/platform/support?${q}` : "/platform/support";
  };
  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-line ${active ? "bg-maple text-white ring-maple" : "bg-card hover:bg-paper"}`;
  const when = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">{brand.name} · Support inbox</h1>
        <Link href="/platform" className="font-bold text-maple">← Platform</Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ["New", String(newCount)],
          ["Messages", String(real.length)],
          ["Ratings", String(rated.length)],
          ["Average rating", average == null ? "—" : `${average.toFixed(1)} / 5`],
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="text-xs font-bold text-ink-soft uppercase">{label}</p>
            <p className="font-display text-2xl font-bold">{value}</p>
          </Card>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {SHOW.map((s) => (
          <Link key={s} href={href({ show: s })} className={chip(show === s)}>{SHOW_LABEL[s]}</Link>
        ))}
        <span className="mx-1 self-center text-ink-soft">·</span>
        <Link href={href({ kind: null })} className={chip(!kind)}>Every kind</Link>
        {KINDS.map((k) => (
          <Link key={k} href={href({ kind: k })} className={chip(kind === k)}>{KIND_LABEL[k]}</Link>
        ))}
      </div>
      <p className="mb-5 text-sm text-ink-soft">
        {rows.length} shown ·{" "}
        <Link href={href({ tests: !withTests })} className="font-bold text-maple">
          {withTests ? "Hide" : "Show"} {testCount} automated test message{testCount === 1 ? "" : "s"}
        </Link>
      </p>

      {rows.length === 0 ? (
        <Card><p className="text-ink-soft">Nothing here.</p></Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((m) => (
            <li key={m.id} className="rounded-2xl bg-card p-4 ring-1 ring-line">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <b>{KIND_LABEL[m.kind as Kind] ?? m.kind}</b>
                {m.rating ? <span title={`${m.rating}/5`}>{RATING_FACES[m.rating - 1]} {m.rating}/5</span> : null}
                <Badge tone={m.status === "new" ? "warn" : m.status === "done" ? "good" : "neutral"}>{m.status}</Badge>
                {isTestMessage(m.email) ? <Badge>test</Badge> : null}
                <span className="text-ink-soft">{when(m.created_at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap">{m.message}</p>
              <p className="mt-2 text-sm text-ink-soft">
                {m.email ? <a className="font-bold text-maple" href={`mailto:${m.email}`}>{m.email}</a> : "Unknown sender"}
                {" · "}
                {m.household_id ? <Link className="font-bold text-maple" href={`/platform?view=${m.household_id}`}>{homeName.get(m.household_id) ?? "home"}</Link> : "home deleted"}
                {m.page ? ` · ${m.page}` : ""}
              </p>
              {m.user_agent ? <p className="mt-1 text-xs break-all text-ink-soft">{m.user_agent}</p> : null}
              <div className="mt-3"><StatusButtons messageId={m.id} status={m.status as "new" | "read" | "done"} /></div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
