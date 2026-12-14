// "The kids went quiet" reminders: one after a week without a chore, one more after two.
// Pure so it's unit-testable; lib/reminders/send.ts finds the homes and sends.
import type { Locale } from "@/lib/i18n";
import { escapeHtml } from "@/lib/email/reviewEmail";

const DAY = 86_400_000;

export type IdleStage = 1 | 2;

/**
 * Which reminder is due, if any. `lastActivity` is the newest chore sent by any kid
 * (or the day the home was made). A stored anchor that no longer matches it means the
 * kids did something since the last reminder, so the reminders start over.
 * Homes idle for three weeks or more get nothing: two reminders is the most we send.
 */
export function idleStageDue(input: { lastActivity: Date; storedStage: number; storedAnchor: Date | null; now: Date }): IdleStage | null {
  const idle = input.now.getTime() - input.lastActivity.getTime();
  const sameStretch = input.storedAnchor !== null && input.storedAnchor.getTime() === input.lastActivity.getTime();
  const sent = sameStretch ? input.storedStage : 0;
  if (idle >= 14 * DAY && idle < 21 * DAY && sent < 2) return 2;
  if (idle >= 7 * DAY && idle < 14 * DAY && sent < 1) return 1;
  return null;
}

/** The local hour (0-23) in a time zone; falls back to UTC for an unknown zone. */
export function localHour(now: Date, tz: string): number {
  try {
    const h = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now);
    return Number(h) % 24;
  } catch {
    return now.getUTCHours();
  }
}

const AND: Record<Locale, string> = { en: "and", fr: "et", es: "y", pt: "e" };
const YOUR_KIDS: Record<Locale, string> = { en: "your kids", fr: "vos enfants", es: "tus hijos", pt: "as crianças" };

/** "Liam", "Liam and Emma", "Liam, Emma and Noah"; four or more become "your kids". */
export function kidList(names: string[], locale: Locale): string {
  const n = names.filter(Boolean);
  if (!n.length || n.length > 3) return YOUR_KIDS[locale];
  if (n.length === 1) return n[0]!;
  return `${n.slice(0, -1).join(", ")} ${AND[locale]} ${n[n.length - 1]}`;
}

interface Copy {
  subject: (kids: string) => string;
  firstSubject: (kids: string) => string;
  body: (kids: string) => string;
  tip: string;
  cta: string;
  pushTitle: string;
  pushBody: (kids: string) => string;
}

const COPY: Record<Locale, Record<IdleStage, Copy> & { feedback: string; feedbackLink: string; optOut: string }> = {
  en: {
    1: {
      subject: (k) => `It's been a week since ${k} did a chore`,
      firstSubject: (k) => `No chores done yet: let's get ${k} started`,
      body: (k) => `Life gets busy, we get it. Tonight, pick one easy chore and let ${k} earn something before bedtime. One small win is all it takes to get the routine going again.`,
      tip: "Tip: a morning or bedtime routine with steps to tick off is the easiest way to turn chores into a habit.",
      cta: "Open First Payday",
      pushTitle: "Time for a chore? 💪",
      pushBody: (k) => `It's been a week since ${k} earned anything. Pick one easy chore for tonight.`,
    },
    2: {
      subject: () => "Two weeks without chores: time for a fresh start?",
      firstSubject: (k) => `Still no chores for ${k}: want a fresh start?`,
      body: (k) => `Kids love a fresh start. Try a mini challenge with ${k}: three chores, a small bonus if they finish all three, and watch the money grow in their bank. It takes two minutes to set up.`,
      tip: "Tip: put the tablet where the kids see it every day, like the kitchen counter or by the door.",
      cta: "Set up a challenge",
      pushTitle: "Time for a fresh start? 🌟",
      pushBody: () => "Two weeks without chores. Try 3 chores with a small bonus if they finish all of them.",
    },
    feedback: "Not working for your family?",
    feedbackLink: "Tell us why. We read every message.",
    optOut: "You can turn these reminders off in Settings.",
  },
  fr: {
    1: {
      subject: (k) => `Ça fait une semaine sans tâche pour ${k}`,
      firstSubject: (k) => `Aucune tâche faite pour l'instant : on aide ${k} à démarrer?`,
      body: (k) => `La vie va vite, on comprend. Ce soir, choisissez une tâche facile et laissez ${k} gagner quelque chose avant le dodo. Une petite victoire suffit pour relancer la routine.`,
      tip: "Astuce : une routine du matin ou du soir avec des étapes à cocher est la façon la plus simple d'en faire une habitude.",
      cta: "Ouvrir First Payday",
      pushTitle: "Une petite tâche ce soir? 💪",
      pushBody: (k) => `Ça fait une semaine que ${k} n'a rien gagné. Choisissez une tâche facile pour ce soir.`,
    },
    2: {
      subject: () => "Deux semaines sans tâches : on repart à neuf?",
      firstSubject: (k) => `Toujours aucune tâche pour ${k} : on repart à neuf?`,
      body: (k) => `Les enfants adorent repartir à neuf. Essayez un petit défi avec ${k} : trois tâches, un petit bonus s'ils les finissent toutes, et regardez l'argent grossir dans leur banque. Ça se prépare en deux minutes.`,
      tip: "Astuce : placez la tablette là où les enfants la voient chaque jour, comme sur le comptoir de la cuisine ou près de la porte.",
      cta: "Préparer un défi",
      pushTitle: "On repart à neuf? 🌟",
      pushBody: () => "Deux semaines sans tâches. Essayez 3 tâches avec un petit bonus s'ils les finissent toutes.",
    },
    feedback: "Ça ne marche pas pour votre famille?",
    feedbackLink: "Dites-nous pourquoi. On lit chaque message.",
    optOut: "Vous pouvez désactiver ces rappels dans les Réglages.",
  },
  es: {
    1: {
      subject: (k) => `Ya pasó una semana sin tareas para ${k}`,
      firstSubject: (k) => `Todavía no hay tareas hechas: ayudemos a ${k} a empezar`,
      body: (k) => `La vida se complica, lo entendemos. Esta noche, elige una tarea fácil y deja que ${k} gane algo antes de dormir. Un pequeño logro basta para retomar la rutina.`,
      tip: "Consejo: una rutina de la mañana o de la noche con pasos para marcar es la forma más fácil de crear el hábito.",
      cta: "Abrir First Payday",
      pushTitle: "¿Una tarea esta noche? 💪",
      pushBody: (k) => `Ya pasó una semana sin que ${k} ganara nada. Elige una tarea fácil para esta noche.`,
    },
    2: {
      subject: () => "Dos semanas sin tareas: ¿empezamos de nuevo?",
      firstSubject: (k) => `Todavía no hay tareas para ${k}: ¿empezamos de nuevo?`,
      body: (k) => `A los niños les encanta empezar de nuevo. Prueba un mini reto con ${k}: tres tareas, un pequeño bono si terminan las tres, y mira cómo crece el dinero en su banco. Se prepara en dos minutos.`,
      tip: "Consejo: pon la tableta donde los niños la vean todos los días, como en la cocina o junto a la puerta.",
      cta: "Preparar un reto",
      pushTitle: "¿Empezamos de nuevo? 🌟",
      pushBody: () => "Dos semanas sin tareas. Prueba 3 tareas con un pequeño bono si las terminan todas.",
    },
    feedback: "¿No le funciona a tu familia?",
    feedbackLink: "Cuéntanos por qué. Leemos cada mensaje.",
    optOut: "Puedes desactivar estos recordatorios en Ajustes.",
  },
  pt: {
    1: {
      subject: (k) => `Já faz uma semana sem tarefas para ${k}`,
      firstSubject: (k) => `Nenhuma tarefa feita ainda: vamos ajudar ${k} a começar`,
      body: (k) => `A vida fica corrida, a gente entende. Hoje à noite, escolha uma tarefa fácil e deixe ${k} ganhar algo antes de dormir. Uma pequena vitória já basta para retomar a rotina.`,
      tip: "Dica: uma rotina da manhã ou da noite com etapas para marcar é o jeito mais fácil de criar o hábito.",
      cta: "Abrir o First Payday",
      pushTitle: "Que tal uma tarefa hoje? 💪",
      pushBody: (k) => `Já faz uma semana que ${k} não ganha nada. Escolha uma tarefa fácil para hoje à noite.`,
    },
    2: {
      subject: () => "Duas semanas sem tarefas: vamos recomeçar?",
      firstSubject: (k) => `Ainda nenhuma tarefa para ${k}: vamos recomeçar?`,
      body: (k) => `As crianças adoram recomeçar. Experimente um mini desafio com ${k}: três tarefas, um pequeno bônus se terminarem as três, e veja o dinheiro crescer no banco delas. Leva dois minutos para preparar.`,
      tip: "Dica: deixe o tablet onde as crianças o vejam todos os dias, como na bancada da cozinha ou perto da porta.",
      cta: "Preparar um desafio",
      pushTitle: "Vamos recomeçar? 🌟",
      pushBody: () => "Duas semanas sem tarefas. Experimente 3 tarefas com um pequeno bônus se terminarem todas.",
    },
    feedback: "Não está funcionando para sua família?",
    feedbackLink: "Conte para a gente por quê. Lemos cada mensagem.",
    optOut: "Você pode desligar estes lembretes nos Ajustes.",
  },
};

const BUTTON = "display:inline-block;background:#B8431F;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:800";

export interface IdleInput {
  stage: IdleStage;
  locale: Locale;
  kidNames: string[];
  /** No kid has ever sent a chore. */
  neverStarted: boolean;
  appUrl: string;
}

/** Subject + HTML-safe title + inner HTML (wrap with emailLayout). */
export function buildIdleEmail(input: IdleInput): { subject: string; title: string; bodyHtml: string } {
  const all = COPY[input.locale] ?? COPY.en;
  const c = all[input.stage];
  const kids = kidList(input.kidNames, input.locale);
  const subject = input.neverStarted ? c.firstSubject(kids) : c.subject(kids);
  const cta = `${input.appUrl}${input.stage === 2 ? "/admin/chores" : "/admin/approvals"}`;
  const feedback = `${input.appUrl}/admin/support?kind=feedback`;
  return {
    subject,
    title: escapeHtml(subject),
    bodyHtml: `<p>${escapeHtml(c.body(kids))}</p>
<p>${escapeHtml(c.tip)}</p>
<p><a href="${escapeHtml(cta)}" style="${BUTTON}">${escapeHtml(c.cta)}</a></p>
<p style="font-size:14px">${escapeHtml(all.feedback)} <a href="${escapeHtml(feedback)}">${escapeHtml(all.feedbackLink)}</a></p>
<p style="font-size:12px;color:#7A5A48">${escapeHtml(all.optOut)}</p>`,
  };
}

/** What the parent's phone shows. */
export function buildIdlePush(input: Pick<IdleInput, "stage" | "locale" | "kidNames">): { title: string; body: string } {
  const c = (COPY[input.locale] ?? COPY.en)[input.stage];
  return { title: c.pushTitle, body: c.pushBody(kidList(input.kidNames, input.locale)) };
}
