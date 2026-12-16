import type { Metadata } from "next";
import Link from "next/link";
import { LastTrip, SavedPacks } from "@/components/offline/SavedPacks";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { DeviceTrips } from "@/components/trip/DeviceTrips";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";

// The page's body, shared by the English page and its copies in each language
// (src/app/lang/[lang]/trips, served by src/middleware.ts).

export function tripsMetadata(lang: Lang): Metadata {
  return {
    title: `${translate(lang, "trips.title")} · ${SITE_NAME}`,
    // Each device's own list: nothing here for search engines.
    robots: { index: false, follow: true },
  };
}

/** The trips saved or opened on this device. Each trip's link opens it for anyone. */
export function TripsView({ lang }: { lang: Lang }) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
      <SiteNav current="/trips" lang={lang} />
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            {translate(lang, "trips.title")}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {translate(lang, "trips.intro")}
          </p>
        </div>
        <Link
          href="/"
          className="bg-brand hover:bg-brand-dark inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-white md:min-h-0 md:py-1.5"
        >
          {translate(lang, "trips.plan")}
        </Link>
      </header>
      <SavedPacks />
      <LastTrip />
      <DeviceTrips />
      <SiteFooter lang={lang} />
    </main>
  );
}
