import type { Metadata } from "next";
import { ContributeForm } from "@/components/posts/ContributeForm";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { powKey } from "@/server/services/proofOfWork";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/contribute, served by src/middleware.ts).

export function contributeMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "foot.add")} · ${SITE_NAME}`,
    description: translate(lang, "contrib.description", { name: SITE_NAME }),
    alternates: { canonical: "/contribute" },
  };
}

/** "Add a place" (G11, A9): a rider pins a place we do not have; an admin checks it. */
export function ContributeView({ lang }: { lang: Lang }) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
      <SiteNav lang={lang} />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
          {translate(lang, "foot.add")}
        </h1>
        <p className="text-lg">{translate(lang, "contrib.lead")}</p>
      </header>
      <ContributeForm open={powKey() !== null} />
      <SiteFooter lang={lang} />
    </main>
  );
}
