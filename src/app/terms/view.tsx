import type { Metadata } from "next";
import { fillParts } from "@/components/i18n/fillParts";
import Link from "next/link";
import { TakedownForm } from "@/components/posts/TakedownForm";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { powKey } from "@/server/services/proofOfWork";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/terms, served by src/middleware.ts).

export function termsMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "foot.terms")} · ${SITE_NAME}`,
    description: translate(lang, "terms.description", { name: SITE_NAME }),
    alternates: { canonical: "/terms" },
  };
}

const h2 = "font-display text-2xl font-bold tracking-tight";

/** Terms of use and the takedown form (G9, B1). Plain words, short. */
export function TermsView({ lang }: { lang: Lang }) {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-6 [&_p]:max-w-prose">
      <SiteNav lang={lang} />
      <header className="flex flex-col gap-3">
        {/* The drafts say the English terms are the ones that count. */}
        {lang !== "en" && (
          <p className="text-sm text-stone-600 dark:text-stone-400">{t("terms.draftNote")}</p>
        )}
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
          {t("foot.terms")}
        </h1>
        <p className="text-lg">{t("terms.lead", { name: SITE_NAME })}</p>
      </header>

      <section aria-labelledby="use" className="flex flex-col gap-2">
        <h2 id="use" className={h2}>
          {t("terms.useTitle")}
        </h2>
        <p>{t("terms.use")}</p>
      </section>

      <section aria-labelledby="posts" className="flex flex-col gap-2">
        <h2 id="posts" className={h2}>
          {t("terms.postsTitle")}
        </h2>
        <p>{t("terms.posts")}</p>
      </section>

      <section aria-labelledby="data" className="flex flex-col gap-2">
        <h2 id="data" className={h2}>
          {t("terms.dataTitle")}
        </h2>
        <p>
          {fillParts(t("terms.data"), {
            about: (
              <Link href="/about" className="underline">
                {t("terms.aboutLink")}
              </Link>
            ),
          })}
        </p>
      </section>

      <section aria-labelledby="takedown" className="flex flex-col gap-3">
        <h2 id="takedown" className={h2}>
          {t("foot.takedown")}
        </h2>
        <p>{t("terms.takedownText")}</p>
        <TakedownForm open={powKey() !== null} />
      </section>
      <SiteFooter lang={lang} />
    </main>
  );
}
