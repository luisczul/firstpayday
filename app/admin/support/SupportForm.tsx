"use client";

import { useState, useTransition } from "react";
import { sendSupportMessage } from "@/app/actions/support";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { useParentT } from "@/lib/i18n/parent/client";
import { RATING_FACES } from "@/lib/feedback";

const KINDS = [
  { k: "feedback", label: "b.support.pick.feedback" },
  { k: "feature", label: "b.support.pick.feature" },
  { k: "bug", label: "b.support.pick.bug" },
  { k: "question", label: "b.support.pick.question" },
  { k: "other", label: "b.support.pick.other" },
] as const;

export type SupportKind = (typeof KINDS)[number]["k"];

export function SupportForm({ email, initialKind = "feedback", initialRating = null }: { email: string; initialKind?: SupportKind; initialRating?: number | null }) {
  const t = useParentT();
  const [kind, setKind] = useState<SupportKind>(initialKind);
  const [rating, setRating] = useState<number | null>(initialRating);
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await sendSupportMessage({
            kind,
            rating: kind === "feedback" ? rating : null,
            message,
            page: document.referrer ? new URL(document.referrer).pathname : null,
            userAgent: navigator.userAgent.slice(0, 400),
          });
          if (!r.ok) return setMsg({ tone: "bad", text: r.message });
          setMessage("");
          setRating(null);
          setMsg({ tone: "good", text: t("b.support.thanks", { email }) });
        });
      }}
    >
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("b.support.typeOfMessage")}>
        {KINDS.map((o) => (
          <button
            key={o.k}
            type="button"
            role="radio"
            aria-checked={kind === o.k}
            onClick={() => setKind(o.k)}
            className={`min-h-11 rounded-full px-4 font-bold ${kind === o.k ? "bg-maple text-white" : "bg-card ring-1 ring-line"}`}
          >
            {t(o.label)}
          </button>
        ))}
      </div>
      {kind === "feedback" ? (
        <fieldset>
          <legend className="mb-2 font-bold">{t("b.support.ratingLabel")}</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("b.support.ratingLabel")}>
            {RATING_FACES.map((face, i) => {
              const n = i + 1;
              const label = t(`b.support.rating.${n}` as "b.support.rating.1");
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={label}
                  title={label}
                  data-testid={`rating-${n}`}
                  onClick={() => setRating(rating === n ? null : n)}
                  className={`flex min-h-14 min-w-14 items-center justify-center rounded-2xl text-3xl transition ${
                    rating === n ? "bg-maple/15 ring-2 ring-maple" : "bg-card ring-1 ring-line hover:bg-paper"
                  }`}
                >
                  <span aria-hidden>{face}</span>
                </button>
              );
            })}
          </div>
          {rating ? <p className="mt-1 text-sm font-bold text-ink-soft">{t(`b.support.rating.${rating}` as "b.support.rating.1")}</p> : null}
        </fieldset>
      ) : null}
      <Field label={t("b.support.yourMessage")} hint={kind === "bug" ? t("b.support.bugHint") : undefined}>
        <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={4000} required={!(kind === "feedback" && rating)} placeholder={kind === "feedback" ? t("b.support.feedbackPlaceholder") : t("b.support.placeholder")} />
      </Field>
      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}
      <div>
        <Button type="submit" size="lg" disabled={pending || (message.trim().length < 3 && !(kind === "feedback" && rating))}>
          {pending ? t("b.support.sending") : t("b.support.send")}
        </Button>
      </div>
    </form>
  );
}
