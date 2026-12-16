"use client";

import { useId, useRef } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { DRAFT_LANGS, LANG_COOKIE, LANG_NAMES, LANGS, type Lang } from "@/lib/i18n";

/** Keeps the chosen language for a year and shows the page in it (G12). */
function chooseLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${365 * 24 * 3600}; samesite=lax`;
  window.location.reload();
}

/** The six languages as buttons, each in its own script, and the draft note (G12). */
export function LangChoices() {
  const lang = useLang();
  const t = useT();
  return (
    <>
      <ul className="flex flex-wrap gap-1 py-1" aria-label={t("menu.language")}>
        {LANGS.map((l) => (
          <li key={l}>
            <button
              type="button"
              lang={l}
              aria-pressed={l === lang}
              onClick={() => chooseLang(l)}
              className={`inline-flex min-h-11 items-center rounded-full px-3 text-sm md:min-h-8 ${
                l === lang
                  ? "bg-stone-900 font-bold text-white dark:bg-stone-100 dark:text-stone-900"
                  : "hover:bg-stone-100 dark:hover:bg-stone-800"
              }`}
            >
              {LANG_NAMES[l]}
            </button>
          </li>
        ))}
      </ul>
      {DRAFT_LANGS.has(lang) && (
        <p className="pb-1 text-xs text-stone-600 dark:text-stone-400">{t("menu.draft")}</p>
      )}
    </>
  );
}

/**
 * The language in view, as a button that opens the choices: for the content pages' wide bar,
 * which shows its links in full and so has no Menu. A native popover like the Menu (top layer,
 * closed by Escape or a tap outside), placed under the button as it opens.
 */
export function LangButton({ className = "" }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);

  /** Left-aligned under the button, and no taller than the screen below it. */
  function placeUnderButton(panel: HTMLElement) {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const top = r.bottom + 4;
    panel.style.top = `${top}px`;
    panel.style.left = `${Math.max(8, r.left)}px`;
    panel.style.maxHeight = `calc(100dvh - ${top + 8}px)`;
  }

  return (
    <div className={className}>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-controls={id}
        aria-label={`${t("menu.language")}: ${LANG_NAMES[lang]}`}
        className="text-brand-dark inline-flex min-h-11 items-center justify-center gap-1 rounded-lg px-2 text-sm font-bold hover:bg-stone-200/60 dark:text-teal-300 dark:hover:bg-stone-800"
      >
        <span lang={lang}>{LANG_NAMES[lang]}</span>
        <span aria-hidden>▾</span>
      </button>
      <div
        id={id}
        popover="auto"
        onBeforeToggle={(e) => {
          if (e.newState === "open") placeUnderButton(e.currentTarget);
        }}
        // The browser's popover style centres it with a border; this replaces it.
        className="fixed inset-auto m-0 w-64 overflow-y-auto overscroll-contain rounded-xl border border-stone-200 bg-(--surface) px-4 pt-2 pb-1 text-(--foreground) shadow-lg dark:border-stone-700"
      >
        <p className="text-xs font-bold text-stone-600 dark:text-stone-400">
          {t("menu.language")}
        </p>
        <LangChoices />
      </div>
    </div>
  );
}
