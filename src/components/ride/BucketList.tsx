"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { NicknamePrompt, RiderProvider } from "@/components/community/RiderGate";
import { DynamicMapLibreView } from "@/components/map/DynamicMapView";
import { INDIA_BOUNDS, type MapFrame, type MapRidePreview } from "@/components/map/types";
import { useRideMarks } from "@/components/community/useRideMarks";
import { card, chip, chipOff, chipOn, muted, secondaryButton } from "@/components/community/ui";
import { useT } from "@/components/i18n/LangProvider";
import { badgesFor } from "@/lib/badges";
import type { MessageKey } from "@/lib/i18n";
import {
  rideArea,
  RIDE_AREAS,
  type GalleryPreview,
  type RideArea,
  type RideSummary,
} from "@/lib/rides";
import { CountUp } from "@/components/motion/CountUp";
import { rideInList, type RideListKey } from "@/lib/rideLists";
import { badgeWords, rideAreaWords } from "@/lib/rideWords";
import { fillParts } from "@/components/i18n/fillParts";
import { RideListChips } from "./RideListChips";
import { RideGalleryCarousel } from "./RideGalleryCarousel";

/** The map opens on India (the same box the planner starts with). */
const INDIA_FRAME: MapFrame = { key: "india", points: [...INDIA_BOUNDS] };

type Show = "all" | "pending" | "done" | "legend";
const SHOWS: { key: Show; label: MessageKey }[] = [
  { key: "all", label: "rides.showEvery" },
  { key: "pending", label: "rides.wantToRide" },
  { key: "done", label: "rides.done" },
  { key: "legend", label: "rides.legends" },
];

/** Every famous ride with the rider's own Done / Want-to-ride marks and how far they have got. */
export function BucketList({
  rides,
  photoPreviews = {},
}: {
  rides: RideSummary[];
  /** The same first photo and gallery size per ride as the famous rides page. */
  photoPreviews?: Record<string, GalleryPreview>;
}) {
  return (
    <RiderProvider>
      <BucketListBody rides={rides} photoPreviews={photoPreviews} />
    </RiderProvider>
  );
}

function BucketListBody({
  rides,
  photoPreviews,
}: {
  rides: RideSummary[];
  photoPreviews: Record<string, GalleryPreview>;
}) {
  const t = useT();
  const { me, marks, loading, save, remove } = useRideMarks();
  const router = useRouter();
  const [show, setShow] = useState<Show>("all");
  const [area, setArea] = useState<RideArea | null>(null);
  const [list, setList] = useState<RideListKey | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const areas = useMemo(
    () => RIDE_AREAS.filter((a) => rides.some((r) => rideArea(r.region) === a)),
    [rides],
  );
  const done = rides.filter((r) => marks[r.slug]?.status === "done").length;
  const badges = useMemo(
    () =>
      badgesFor(
        rides,
        Object.values(marks)
          .filter((m) => m.status === "done")
          .map((m) => m.rideSlug),
      ),
    [rides, marks],
  );
  const pct = rides.length ? Math.round((done / rides.length) * 100) : 0;
  const shown = rides.filter(
    (r) =>
      (show === "all" ||
        (show === "legend" ? r.tier === "legend" : marks[r.slug]?.status === show)) &&
      (area === null || rideArea(r.region) === area) &&
      (list === null || rideInList(r, list)),
  );

  // The map draws the rides that match the filters: done in teal, wanted in amber, the rest faded.
  // Rebuilt only when the set or a mark changes, so the map does not redraw on every keystroke.
  const previewKey = shown.map((r) => `${r.slug}:${marks[r.slug]?.status ?? "none"}`).join(",");
  const previews = useMemo<MapRidePreview[]>(
    () =>
      previewKey
        ? previewKey.split(",").map((entry) => {
            const [slug, state] = entry.split(":") as [string, "done" | "pending" | "none"];
            return { slug, line: rides.find((r) => r.slug === slug)?.line ?? [], state };
          })
        : [],
    [previewKey, rides],
  );
  const wanted = rides.filter((r) => marks[r.slug]?.status === "pending").length;

  async function toggle(slug: string, status: "pending" | "done") {
    setError(null);
    try {
      if (marks[slug]?.status === status) await remove(slug);
      else await save({ rideSlug: slug, status, doneOn: null, note: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("rides.saveFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-label={t("rides.progress")} className={`${card} flex flex-col gap-2`}>
        <p className="font-display text-xl font-bold">
          {fillParts(t("rides.doneOf"), {
            done: <span className="tabular font-mono">{done}</span>,
            total: <span className="tabular font-mono">{rides.length}</span>,
          })}
        </p>
        <div
          role="progressbar"
          aria-label={t("rides.ridesDone")}
          aria-valuemin={0}
          aria-valuemax={rides.length}
          aria-valuenow={done}
          className="h-3 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        >
          <div className="bg-brand h-full rounded-full" style={{ width: `${pct}%` }} />
        </div>
        {me && (
          <ul aria-label={t("rides.badges")} className="flex flex-wrap gap-2 pt-1">
            {badges.map((b) => (
              <li
                key={b.id}
                title={badgeWords(t, b).description}
                className={`rounded-full px-3 py-1 text-sm ${
                  b.earned
                    ? "bg-marigold-tint font-bold text-stone-900 dark:bg-amber-950 dark:text-amber-100"
                    : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400"
                }`}
              >
                {b.earned && <span aria-hidden>★ </span>}
                {badgeWords(t, b).title}
                {!b.earned && (
                  <span className="tabular font-mono">
                    {" "}
                    {b.have}/{b.need}
                  </span>
                )}
                <span className="sr-only">{t(b.earned ? "rides.earned" : "rides.notYet")}</span>
              </li>
            ))}
          </ul>
        )}
        {!me && !loading && (
          <div className="flex flex-col gap-2">
            <p className={muted}>{t("rides.needNickname")}</p>
            {asking ? (
              <NicknamePrompt
                why={t("rides.why")}
                onCancel={() => setAsking(false)}
                onReady={() => setAsking(false)}
              />
            ) : (
              <button type="button" onClick={() => setAsking(true)} className={secondaryButton}>
                {t("rides.startList")}
              </button>
            )}
          </div>
        )}
      </section>

      <section aria-label={t("rides.mapLabel")} className="flex flex-col gap-2">
        <div className="h-72 w-full overflow-hidden rounded-2xl border border-stone-200 md:h-[26rem] dark:border-stone-700">
          <DynamicMapLibreView
            routes={[]}
            selectedRouteId={null}
            onSelectRoute={() => {}}
            stops={[]}
            places={[]}
            activePlaceId={null}
            hoverPlaceId={null}
            onSelectPlace={() => {}}
            onHoverPlace={() => {}}
            frame={INDIA_FRAME}
            ridePreviews={previews}
            onSelectRidePreview={(slug) => router.push(`/rides/${slug}`)}
          />
        </div>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {fillParts(t("rides.mapKey"), {
            teal: (
              <span className="font-bold text-teal-700 dark:text-teal-300">{t("rides.teal")}</span>
            ),
            done: <span className="tabular font-mono">{done}</span>,
            amber: (
              <span className="font-bold text-amber-800 dark:text-amber-400">
                {t("rides.amber")}
              </span>
            ),
            wanted: <span className="tabular font-mono">{wanted}</span>,
          })}
        </p>
      </section>

      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("rides.filter")}
      >
        {SHOWS.map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={show === s.key}
            onClick={() => setShow(s.key)}
            className={`${chip} ${show === s.key ? chipOn : chipOff}`}
          >
            {t(s.label)}
          </button>
        ))}
        {[null, ...areas].map((a) => (
          <button
            key={a ?? "all-india"}
            type="button"
            aria-pressed={area === a}
            onClick={() => setArea(a)}
            className={`${chip} ${area === a ? chipOn : chipOff}`}
          >
            {a ? rideAreaWords(t, a) : t("rides.allIndia")}
          </button>
        ))}
      </div>

      <RideListChips rides={rides} value={list} onChange={setList} />

      {error && (
        <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {shown.length === 0 ? (
        <p className={muted}>
          {t(
            show === "done"
              ? "rides.noneDone"
              : show === "pending"
                ? "rides.noneWanted"
                : "rides.noneHere",
          )}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((r) => {
            const status = marks[r.slug]?.status;
            return (
              <li key={r.slug} className={`${card} flex min-w-0 flex-col gap-2 p-3`}>
                <RideGalleryCarousel
                  slug={r.slug}
                  preview={photoPreviews[r.slug]}
                  line={r.line}
                  size="card"
                  linkCredit
                />
                <Link href={`/rides/${r.slug}`} className="flex min-h-11 items-center">
                  <span className="font-display text-base leading-tight font-bold hover:underline">
                    {status === "done" && <span aria-hidden>✓ </span>}
                    {r.title}
                  </span>
                </Link>
                {r.tier === "legend" && (
                  <span className="text-ghat-dark self-start text-xs font-bold tracking-wide uppercase dark:text-orange-300">
                    {t("rides.legendTag")}
                  </span>
                )}
                <span className={`${muted} text-sm`}>{r.region}</span>
                <span className="tabular flex flex-wrap gap-x-3 gap-y-1 font-mono text-sm">
                  <CountUp value={r.distanceKm} unit="km" fromServer />
                  <CountUp value={r.durationMin} unit="duration" fromServer />
                  {r.hairpins > 0 && (
                    <span className="text-ghat-dark font-semibold dark:text-orange-300">
                      <CountUp value={r.hairpins} fromServer /> {t("card.hairpins")}
                    </span>
                  )}
                </span>
                {me && (
                  <div className="mt-auto flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={status === "pending"}
                      onClick={() => void toggle(r.slug, "pending")}
                      className={`${chip} ${status === "pending" ? chipOn : chipOff}`}
                    >
                      {t("rides.wantToRide")}
                    </button>
                    <button
                      type="button"
                      aria-pressed={status === "done"}
                      onClick={() => void toggle(r.slug, "done")}
                      className={`${chip} ${status === "done" ? chipOn : chipOff}`}
                    >
                      {t("rides.done")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
