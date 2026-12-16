import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubForm } from "@/components/community/ClubForm";
import { RiderProvider } from "@/components/community/RiderGate";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { communityEnabled } from "@/lib/community/enabled";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/clubs/new, served by src/middleware.ts).

export function newClubMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "club.newTitle")} · ${SITE_NAME}`,
    robots: { index: false, follow: true },
  };
}

/** Start a club: live at once, owned by the rider who starts it. */
export function NewClubView({ lang }: { lang: Lang }) {
  if (!communityEnabled) notFound();
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <SiteNav current="/clubs" lang={lang} />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {translate(lang, "club.newTitle")}
        </h1>
        <p className="text-stone-600 dark:text-stone-400">{translate(lang, "club.newIntro")}</p>
      </header>
      <RiderProvider>
        <ClubForm />
      </RiderProvider>
      <SiteFooter lang={lang} />
    </main>
  );
}
