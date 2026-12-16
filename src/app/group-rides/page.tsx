import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupRideBrowser } from "@/components/community/GroupRideBrowser";
import { PageLang } from "@/server/PageLang";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { communityEnabled } from "@/lib/community/enabled";
import { translate } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { langFromCookie } from "@/server/lang";
import { listGroupRides } from "@/server/services/groupRideService";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await langFromCookie();
  return {
    title: `${translate(lang, "grp.listTitle")} · ${SITE_NAME}`,
    description: translate(lang, "grp.listDesc"),
    alternates: { canonical: "/group-rides" },
  };
}

/** Upcoming public group rides, soonest first (docs/02, "Community (G6)"). */
export default async function GroupRidesPage() {
  if (!communityEnabled) notFound();
  const rides = await listGroupRides({}).catch(() => []);
  const lang = await langFromCookie();
  return (
    <PageLang lang={lang}>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/group-rides" lang={lang} />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            {translate(lang, "grp.listTitle")}
          </h1>
          <p className="max-w-2xl text-stone-600 dark:text-stone-400">
            {translate(lang, "grp.listIntro")}
          </p>
        </header>
        <GroupRideBrowser initial={rides} />
        <SiteFooter lang={lang} />
      </main>
    </PageLang>
  );
}
