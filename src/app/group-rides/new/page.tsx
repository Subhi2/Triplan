import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HostRideForm } from "@/components/community/HostRideForm";
import { RiderProvider } from "@/components/community/RiderGate";
import { PageLang } from "@/server/PageLang";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { communityEnabled } from "@/lib/community/enabled";
import { clubSlugSchema } from "@/lib/community/schemas";
import { translate } from "@/lib/i18n";
import { tripIdSchema } from "@/lib/savedTrip";
import { SITE_NAME } from "@/lib/site";
import { langFromCookie } from "@/server/lang";
import { clubBySlug } from "@/server/services/clubService";
import { getTrip } from "@/server/services/tripService";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `${translate(await langFromCookie(), "grp.newTitle")} · ${SITE_NAME}`,
    robots: { index: false, follow: false },
  };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** /group-rides/new?trip=<id>&club=<slug>: host a ride on a saved trip, maybe for a club. */
export default async function NewGroupRidePage({ searchParams }: Props) {
  if (!communityEnabled) notFound();
  const q = await searchParams;
  const tripId = tripIdSchema.safeParse(one(q.trip));
  const clubSlug = clubSlugSchema.safeParse(one(q.club));
  const [trip, club] = await Promise.all([
    tripId.success ? getTrip(tripId.data) : null,
    clubSlug.success ? clubBySlug(clubSlug.data) : null,
  ]);
  const lang = await langFromCookie();
  return (
    <PageLang lang={lang}>
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/group-rides" lang={lang} />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {translate(lang, "grp.newTitle")}
          </h1>
          <p className="text-stone-600 dark:text-stone-400">{translate(lang, "grp.newIntro")}</p>
        </header>
        <RiderProvider>
          <HostRideForm trip={trip} club={club} />
        </RiderProvider>
        <SiteFooter lang={lang} />
      </main>
    </PageLang>
  );
}
