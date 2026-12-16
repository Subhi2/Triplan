"use client";

import Link from "next/link";
import { CookieLangProvider, useLang, useT } from "@/components/i18n/LangProvider";
import { LastTrip, SavedPacks } from "@/components/offline/SavedPacks";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";

// The 404, error and offline pages are cached once for everyone, with no copy per language: they
// draw in English, then in the rider's language from the `lang` cookie once the page runs (G12).
// A 404 inside a language copy is already in that copy's language.

function InLang({ children }: { children: React.ReactNode }) {
  const outer = useLang();
  return outer !== "en" ? children : <CookieLangProvider>{children}</CookieLangProvider>;
}

function NotFoundBody() {
  const t = useT();
  const lang = useLang();
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-6">
      <SiteNav lang={lang} />
      <section className="flex flex-col gap-3 py-10">
        <p className="tabular font-mono text-sm text-stone-600 dark:text-stone-400">404</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {t("err.notFoundTitle")}
        </h1>
        <p className="text-stone-600 dark:text-stone-400">{t("err.notFoundText")}</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="bg-brand inline-flex min-h-12 items-center rounded-xl px-5 font-bold text-white md:min-h-11"
          >
            {t("nav.plan")}
          </Link>
          <Link
            href="/rides"
            className="inline-flex min-h-12 items-center rounded-xl border border-stone-300 px-5 font-bold md:min-h-11 dark:border-stone-600"
          >
            {t("nav.rides")}
          </Link>
        </div>
      </section>
      <SiteFooter lang={lang} />
    </main>
  );
}

/** Any address that is not a page: a way back onto the road. */
export function NotFoundContent() {
  return (
    <InLang>
      <NotFoundBody />
    </InLang>
  );
}

function ErrorBody({ digest, reset }: { digest?: string; reset: () => void }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-4 px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{t("err.title")}</h1>
      <p className="text-stone-600 dark:text-stone-400">
        {t("err.text")}
        {digest && (
          <span className="tabular block font-mono text-xs">{t("err.ref", { digest })}</span>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={reset}
          className="bg-brand inline-flex min-h-12 items-center rounded-xl px-5 font-bold text-white md:min-h-11"
        >
          {t("trips.tryAgain")}
        </button>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-xl border border-stone-300 px-5 font-bold md:min-h-11 dark:border-stone-600"
        >
          {t("err.back")}
        </Link>
      </div>
    </main>
  );
}

/** Something broke while showing a page: say so plainly and offer a retry. */
export function ErrorContent(props: { digest?: string; reset: () => void }) {
  return (
    <InLang>
      <ErrorBody {...props} />
    </InLang>
  );
}

function OfflineBody() {
  const t = useT();
  const lang = useLang();
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
      <SiteNav lang={lang} />
      <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
        {t("off.title")}
      </h1>
      <p className="text-stone-700 dark:text-stone-300">{t("off.text")}</p>
      <p className="text-stone-700 dark:text-stone-300">{t("off.tip")}</p>
      {/* Read from this phone: trips saved for offline and the last trip planned open here. */}
      <SavedPacks />
      <LastTrip />
      <Link
        href="/"
        className="bg-brand hover:bg-brand-dark inline-flex min-h-11 w-fit items-center rounded-md px-3 text-sm font-medium text-white md:min-h-0 md:py-1.5"
      >
        {t("trips.tryAgain")}
      </Link>
    </main>
  );
}

/**
 * Shown by the service worker for a page it cannot load without a connection (src/app/sw.ts):
 * often on a ghat with no signal.
 */
export function OfflineContent() {
  return (
    <InLang>
      <OfflineBody />
    </InLang>
  );
}
