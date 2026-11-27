"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { StoreBadges } from "@/components/StoreBadges";
import { detectStore, inInstalledApp, storeCopy, storeUrl } from "@/lib/stores";

const HINT: Record<string, string> = {
  en: "On your phone or tablet, search “First Payday” in the store, or tap a button below.",
  fr: "Sur votre téléphone ou tablette, cherchez « First Payday » dans le magasin d'applications, ou touchez un bouton ci-dessous.",
  es: "En tu teléfono o tableta, busca “First Payday” en la tienda, o toca un botón abajo.",
  pt: "No seu celular ou tablet, procure “First Payday” na loja, ou toque em um botão abaixo.",
};

const BUTTON: Record<string, string> = { en: "Download app", fr: "Télécharger l'app", es: "Descargar app", pt: "Baixar app" };

/**
 * "📲 Download app": opens the App Store on iPhone/iPad, Google Play on Android, and on a
 * computer a small sheet with both store badges. Hidden inside the installed or native app.
 */
export function InstallApp({ lang = "en", compact = false }: { lang?: string; compact?: boolean }) {
  const label = BUTTON[lang] ?? BUTTON.en!;
  const t = storeCopy(lang);
  const [installed, setInstalled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => setInstalled(inInstalledApp()), []);

  if (installed) return null;

  const click = () => {
    const store = detectStore(navigator.userAgent, navigator.maxTouchPoints);
    if (store) window.open(storeUrl(store), "_blank", "noopener");
    else setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={click}
        aria-label={label}
        data-testid="install-app"
        className={`inline-flex items-center gap-1.5 rounded-full bg-card font-bold text-ink ring-1 ring-line whitespace-nowrap hover:bg-paper-deep ${compact ? "px-2.5 py-1.5 text-sm sm:px-3" : "px-4 py-2 text-sm"}`}
      >
        <span aria-hidden>📲</span>
        <span className={compact ? "hidden sm:inline" : ""}>{label}</span>
      </button>
      {/* Portaled to <body>: the sticky, blurred header would otherwise trap a fixed overlay inside it. */}
      {open
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.getApp}
              className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center"
              onClick={() => setOpen(false)}
            >
              <div className="w-full max-w-md rounded-3xl bg-paper p-6 text-left shadow-[var(--shadow-pop)]" onClick={(e) => e.stopPropagation()}>
                <h2 className="font-display text-2xl font-bold text-ink">📲 {t.getApp}</h2>
                <p className="mt-3 text-ink-soft">{HINT[lang] ?? HINT.en}</p>
                <StoreBadges lang={lang} size="lg" className="mt-5 justify-center" />
                <button type="button" onClick={() => setOpen(false)} className="mt-6 min-h-12 w-full rounded-full bg-card font-black text-ink ring-1 ring-line">
                  {t.close}
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
