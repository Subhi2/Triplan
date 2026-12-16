import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubBrowser } from "@/components/community/ClubBrowser";
import { PageLang } from "@/server/PageLang";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { communityEnabled } from "@/lib/community/enabled";
import { translate } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { langFromCookie } from "@/server/lang";
import { listClubs } from "@/server/services/clubService";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await langFromCookie();
  return {
    title: `${translate(lang, "club.listTitle")} · ${SITE_NAME}`,
    description: translate(lang, "club.listDesc"),
    alternates: { canonical: "/clubs" },
  };
}

/** Riding clubs (docs/02, "Community (G6)"): the biggest first, with search and near me. */
export default async function ClubsPage() {
  if (!communityEnabled) notFound();
  const clubs = await listClubs({}).catch(() => []);
  const lang = await langFromCookie();
  return (
    <PageLang lang={lang}>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/clubs" lang={lang} />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            {translate(lang, "club.listTitle")}
          </h1>
          <p className="max-w-2xl text-stone-600 dark:text-stone-400">
            {translate(lang, "club.listIntro")}
          </p>
        </header>
        <ClubBrowser initial={clubs} />
        <SiteFooter lang={lang} />
      </main>
    </PageLang>
  );
}
