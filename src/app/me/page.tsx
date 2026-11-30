import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MePanel } from "@/components/community/MePanel";
import { RiderProvider } from "@/components/community/RiderGate";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { LangProvider } from "@/components/i18n/LangProvider";
import { communityEnabled } from "@/lib/community/enabled";
import { translate } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { langFromCookie } from "@/server/lang";
import { rideBadgeData } from "@/server/services/rideService";

export const metadata: Metadata = {
  title: `Me · ${SITE_NAME}`,
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The rider's own page: nickname, clubs, rides and account (docs/02, "Community (G6)"). */
export default async function MePage({ searchParams }: Props) {
  if (!communityEnabled) notFound();
  const linkFailed = (await searchParams).link === "failed";
  // Badges need every ride's region and tier; without the database the summary just hides.
  const badgeRides = await rideBadgeData().catch(() => []);
  const lang = await langFromCookie();
  return (
    // The whole page, so the top bar's Menu (a client component) is in the language too.
    <LangProvider lang={lang}>
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/me" lang={lang} />
        <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
          {translate(lang, "me.title")}
        </h1>
        <RiderProvider>
          <MePanel linkFailed={linkFailed} badgeRides={badgeRides} />
        </RiderProvider>
        <SiteFooter lang={lang} />
      </main>
    </LangProvider>
  );
}
