"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { dismissFeedbackPrompt } from "@/app/actions/support";
import { Card } from "@/components/ui";
import { RATING_FACES } from "@/lib/feedback";
import { useParentT } from "@/lib/i18n/parent/client";

/** "How is First Payday working for your family?" One tap opens the feedback form with that rating picked. */
export function FeedbackPrompt() {
  const t = useParentT();
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;
  return (
    <section className="mb-6" data-testid="feedback-prompt">
    <Card>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold">{t("b.fbPrompt.title")}</h2>
          <p className="mt-1 text-sm text-ink-soft">{t("b.fbPrompt.body")}</p>
        </div>
        <button
          type="button"
          className="min-h-10 shrink-0 rounded-xl px-3 text-sm font-bold text-ink-soft hover:bg-paper"
          onClick={() => {
            setHidden(true);
            start(async () => {
              await dismissFeedbackPrompt();
            });
          }}
        >
          {t("b.fbPrompt.notNow")}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {RATING_FACES.map((face, i) => {
          const label = t(`b.support.rating.${i + 1}` as "b.support.rating.1");
          return (
            <Link
              key={face}
              href={`/admin/support?kind=feedback&rating=${i + 1}`}
              aria-label={label}
              title={label}
              data-testid={`prompt-rating-${i + 1}`}
              className="flex min-h-14 min-w-14 items-center justify-center rounded-2xl bg-paper text-3xl ring-1 ring-line hover:bg-maple/10"
            >
              <span aria-hidden>{face}</span>
            </Link>
          );
        })}
      </div>
    </Card>
    </section>
  );
}
