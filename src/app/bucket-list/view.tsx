import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BucketList } from "@/components/ride/BucketList";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { communityEnabled } from "@/lib/community/enabled";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { listRides, rideGalleries } from "@/server/services/rideService";
import { PageBoundary } from "@/components/ui/PageBoundary";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/bucket-list, served by src/middleware.ts).

export function bucketListMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "rides.bucketTitle")} · ${SITE_NAME}`,
    description: translate(lang, "rides.bucketMeta"),
    robots: { index: false, follow: false },
  };
}

export async function BucketListView({ lang }: { lang: Lang }) {
  if (!communityEnabled) notFound();
  const [rides, photos] = await Promise.all([
    listRides().catch(() => []),
    // Photos are a nicety: without them the cards keep their route sketches.
    rideGalleries().catch(() => ({})),
  ]);
  return (
    <PageBoundary>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
        <SiteNav current="/bucket-list" lang={lang} />
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-4xl leading-none font-extrabold tracking-tight md:text-6xl">
            {translate(lang, "rides.bucketTitle")}
          </h1>
          <p className="max-w-2xl text-stone-600 dark:text-stone-400">
            {translate(lang, "rides.bucketIntro")}
          </p>
        </header>
        {rides.length === 0 ? (
          <p className="text-stone-600 dark:text-stone-400">{translate(lang, "rides.none")}</p>
        ) : (
          <BucketList rides={rides} photos={photos} />
        )}
        <SiteFooter lang={lang} />
      </main>
    </PageBoundary>
  );
}
