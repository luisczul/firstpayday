import { storeCopy, storeUrl, type Store } from "@/lib/stores";

// Icon paths: Simple Icons (CC0). The Play mark is split in four for its colors.
export function AppleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

export function PlayMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path fill="#FBBC04" d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594z" />
      <path fill="#4285F4" d="M1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924z" />
      <path fill="#34A853" d="M13.544 10.989l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973z" />
      <path fill="#EA4335" d="M13.544 13.056l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z" />
    </svg>
  );
}

/** One black store badge ("Download on the App Store" / "GET IT ON Google Play"). */
export function StoreBadge({ store, lang, size = "md" }: { store: Store; lang?: string; size?: "sm" | "md" | "lg" }) {
  const [small, big] = storeCopy(lang)[store];
  const box = { sm: "h-10 gap-2 px-3", md: "h-12 gap-2.5 px-4", lg: "h-14 gap-3 px-5" }[size];
  const icon = { sm: "h-5 w-5", md: "h-6 w-6", lg: "h-7 w-7" }[size];
  const bigText = { sm: "text-base", md: "text-lg", lg: "text-xl" }[size];
  return (
    <a
      href={storeUrl(store)}
      target="_blank"
      rel="noopener"
      aria-label={`${small} ${big}`.replace("' ", "'")}
      data-store={store}
      className={`inline-flex shrink-0 items-center rounded-xl bg-black text-white ring-1 ring-white/25 transition hover:bg-neutral-800 ${box}`}
    >
      {store === "apple" ? <AppleMark className={icon} /> : <PlayMark className={icon} />}
      <span className="flex flex-col items-start leading-none">
        <span className={`font-semibold ${store === "google" ? "text-[0.6rem] tracking-wide" : "text-[0.65rem]"}`}>{small}</span>
        <span className={`mt-0.5 font-bold tracking-tight ${bigText}`}>{big}</span>
      </span>
    </a>
  );
}

/** Both badges side by side (wrap on narrow screens). */
export function StoreBadges({
  lang,
  size = "md",
  className = "",
}: {
  lang?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <StoreBadge store="apple" lang={lang} size={size} />
      <StoreBadge store="google" lang={lang} size={size} />
    </div>
  );
}
