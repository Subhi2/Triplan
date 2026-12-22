"use client";

import Link from "next/link";
import { useT } from "@/components/i18n/LangProvider";
import { CountUp } from "@/components/motion/CountUp";
import { CrownList } from "@/components/motion/CrownList";
import {
  FAMOUS_STRIP_COUNT,
  ridePlannerUrl,
  type GalleryPreview,
  type RideSummary,
} from "@/lib/rides";
import { RideGalleryCarousel } from "./RideGalleryCarousel";

/**
 * "Try a famous ride" on the empty planner: rides that open in the planner with one tap, so a
 * first-time visitor sees what the app does.
 */
export function FamousRidesStrip({
  rides,
  previews = {},
}: {
  rides: RideSummary[];
  /** Each shown ride's first photo and gallery size, where we have photos of our own. */
  previews?: Record<string, GalleryPreview>;
}) {
  const t = useT();
  if (rides.length === 0) return null;
  return (
    <section aria-labelledby="try-a-ride" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="try-a-ride" className="font-display text-[17px] font-bold tracking-tight">
          {t("rides.try")}
        </h2>
        <Link
          href="/rides"
          className="text-brand-dark inline-flex min-h-11 items-center text-sm font-bold hover:underline md:min-h-0 dark:text-teal-300"
        >
          {t("rides.allRides")}
        </Link>
      </div>
      <CrownList
        className="-mx-1 flex snap-x scroll-px-1 gap-2 overflow-x-auto px-1 pt-2 pb-1"
        selector="[data-ride]"
        config={{ axis: "x", radius: 170, lift: 6, shift: 8, grow: 0.04, glow: 0.6 }}
      >
        {rides.slice(0, FAMOUS_STRIP_COUNT).map((r) => (
          <li key={r.slug} className="w-40 shrink-0 snap-start">
            {/* A full page load: the planner reads its trip from the address once. */}
            <a
              href={ridePlannerUrl(r)}
              data-ride={r.slug}
              className="crown crown-glow flex h-full flex-col gap-1.5 rounded-xl border border-stone-200 bg-(--surface) p-2 hover:border-stone-400 dark:border-stone-700"
            >
              <RideGalleryCarousel
                slug={r.slug}
                preview={previews[r.slug]}
                line={r.line}
                size="compact"
                swipe={false}
              />
              <span className="line-clamp-2 text-sm leading-tight font-bold">{r.title}</span>
              <span className="tabular mt-auto font-mono text-xs text-stone-600 dark:text-stone-400">
                <CountUp value={r.distanceKm} unit="km" fromServer />
                {r.hairpins > 0 && (
                  <>
                    {" · "}
                    <CountUp value={r.hairpins} fromServer /> {t("card.hairpins")}
                  </>
                )}
              </span>
            </a>
          </li>
        ))}
      </CrownList>
    </section>
  );
}
