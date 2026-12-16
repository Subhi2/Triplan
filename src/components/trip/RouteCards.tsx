"use client";

import { useT } from "@/components/i18n/LangProvider";
import { useRef } from "react";
import { CountUp } from "@/components/motion/CountUp";
import { useCrown } from "@/components/motion/useCrown";
import type { RouteCurvature, TwistLabel } from "@/lib/curvature";
import type { MessageKey } from "@/lib/i18n";
import { formatDuration, formatKm } from "@/lib/format";
import type { LngLat } from "@/lib/geo";
import { routeDiffs, scenicTellsApart } from "@/lib/routeCompare";
import { scenicRouteId, type RouteScenic } from "@/lib/scenic";
import type { RouteOption } from "@/lib/trip";
import { RoadMixBar } from "./RoadMixBar";

interface Props {
  routes: RouteOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Total climb of each route (from its elevation profile), once loaded. */
  climbM?: Record<string, number>;
  /**
   * Makes a town on the selected route a via stop, so the trip keeps to that road. Left out (or
   * null) when the trip has no room for another stop.
   */
  onRideThrough?: ((town: { name: string; location: LngLat }) => void) | null;
  /** Whether a town is already one of the trip's stops. */
  isStop?: (location: LngLat) => boolean;
}

/**
 * The route options: the picked one raised on a white card, the others quieter. The numbers
 * count up as the cards rise, and the cards lean towards the mouse (docs/08 "Motion").
 */
export function RouteCards({
  routes,
  selectedId,
  onSelect,
  climbM = {},
  onRideThrough = null,
  isStop = () => false,
}: Props) {
  const tr = useT();
  const list = useRef<HTMLUListElement>(null);
  useCrown(list, "[data-route-card]", { axis: "y", radius: 130, lift: 5, shift: 4, grow: 0.012 });
  const picked = routes.find((r) => r.id === selectedId);
  // The most scenic option, when it is not the fastest and scores clearly more.
  const scenicId = scenicRouteId(routes);
  // How each option differs from the fastest; the scenic score only where it differs.
  const diffs = routeDiffs(routes);
  const showScenic = scenicTellsApart(routes);
  return (
    <>
      <ul ref={list} className="flex flex-col gap-2" aria-label={tr("ui.routes.options")}>
        {routes.map((r, i) => {
          const selected = r.id === selectedId;
          return (
            <li key={r.id} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
              <button
                type="button"
                data-route-card
                aria-pressed={selected}
                onClick={() => onSelect(r.id)}
                className={`crown w-full rounded-2xl text-left ${
                  selected
                    ? "border-brand border-2 bg-(--surface) p-3.5 shadow-sm"
                    : "border border-stone-200 px-3.5 py-3 hover:border-stone-400 hover:bg-(--surface) dark:border-stone-700"
                }`}
              >
                {/* The time drops under the name, still on the right, when both do not fit:
                    in the narrow laptop panel the name broke as "via / Chikkamagaluru". */}
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className={`font-bold ${selected ? "text-base" : "text-[15px]"}`}>
                    {r.viaLabel.startsWith("via ")
                      ? tr("card.via", { towns: r.viaLabel.slice(4) })
                      : r.viaLabel}
                    {r.id === scenicId && (
                      <span className="bg-ghat-dark ml-2 inline-block rounded-full px-2 py-0.5 align-middle text-xs font-bold text-white dark:bg-orange-300 dark:text-stone-900">
                        {tr("card.scenic")}
                      </span>
                    )}
                  </span>
                  <span
                    className={`tabular ml-auto font-mono text-sm font-semibold whitespace-nowrap ${
                      selected ? "" : "text-stone-600 dark:text-stone-300"
                    }`}
                  >
                    <CountUp value={r.durationMin} unit="duration" delayMs={i * 60} />
                    {diffs[r.id] && diffs[r.id]!.slowerMin > 0 && (
                      <span className="text-ghat-dark ml-1.5 text-xs dark:text-orange-300">
                        +{formatDuration(diffs[r.id]!.slowerMin)}
                      </span>
                    )}
                    {diffs[r.id] && diffs[r.id]!.slowerMin === 0 && (
                      <span className="text-brand-dark ml-1.5 text-xs dark:text-teal-300">
                        {tr("card.fastest")}
                      </span>
                    )}
                  </span>
                </span>
                <span className="mt-1 block text-sm text-stone-600 dark:text-stone-300">
                  <CountUp
                    value={r.distanceKm}
                    unit="km"
                    delayMs={i * 60}
                    className="tabular font-mono"
                  />
                  {diffs[r.id] && diffs[r.id]!.longerKm !== 0 && (
                    <span className="tabular font-mono text-xs">
                      {" "}
                      ({diffs[r.id]!.longerKm > 0 ? "+" : "−"}
                      {formatKm(Math.abs(diffs[r.id]!.longerKm) * 1000)})
                    </span>
                  )}
                  {r.towns.length > 0 && <> · {r.towns.join(" · ")}</>}
                </span>
                <RouteFacts
                  curvature={r.curvature}
                  scenic={showScenic ? (r.scenic ?? null) : null}
                  climbM={climbM[r.id]}
                  delayMs={i * 60}
                />
                {r.roadMix && <RoadMixBar mix={r.roadMix} compact={!selected} words={tr} />}
              </button>
            </li>
          );
        })}
      </ul>
      {picked && onRideThrough && (
        <RideThrough
          towns={(picked.townStops ?? []).filter((t) => !isStop(t.location))}
          onPick={onRideThrough}
        />
      )}
    </>
  );
}

/**
 * "Scenic 7/10 · 20 hairpins · 54.6 km twisty · ↑ 1,662 m" under the towns. Hairpins and twisty
 * km only on roads with real bends; the climb once the route's profile has loaded.
 */
function RouteFacts({
  curvature,
  scenic,
  climbM,
  delayMs,
}: {
  curvature: RouteCurvature | null;
  scenic: RouteScenic | null;
  climbM: number | undefined;
  delayMs: number;
}) {
  const tr = useT();
  const hairpins = curvature?.hairpins ?? 0;
  const twistyKm = curvature?.twistyKm ?? 0;
  const showClimb = climbM !== undefined && climbM >= 100;
  if (!scenic && hairpins === 0 && twistyKm < 5 && !showClimb) return null;
  return (
    <span
      className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm"
      data-hairpins={hairpins}
      title={
        curvature
          ? tr("ui.routes.bendsTitle", { label: tr(TWIST_KEYS[curvature.label]) })
          : undefined
      }
    >
      {scenic && (
        <span
          className="font-semibold"
          data-scenic={scenic.score}
          title={tr("ui.routes.scenicTitle", { n: scenic.sights })}
        >
          {tr("card.scenic")} <span className="tabular font-mono">{scenic.score}</span>
          <span className="text-stone-500 dark:text-stone-400">/10</span>
        </span>
      )}
      {hairpins > 0 && (
        <span className="text-ghat-dark inline-flex items-center gap-1 font-bold dark:text-orange-300">
          {scenic && (
            <span aria-hidden className="font-normal text-stone-500 dark:text-stone-400">
              ·{" "}
            </span>
          )}
          <HairpinIcon />
          <CountUp value={hairpins} delayMs={delayMs} className="tabular font-mono" />{" "}
          {hairpins === 1 ? tr("card.oneHairpin") : tr("card.hairpins")}
        </span>
      )}
      {twistyKm >= 5 && (
        <span className="text-stone-600 dark:text-stone-300">
          {(scenic || hairpins > 0) && <span aria-hidden>· </span>}
          <CountUp
            value={twistyKm}
            unit="km"
            delayMs={delayMs}
            className="tabular font-mono"
          />{" "}
          {tr("card.twisty")}
        </span>
      )}
      {showClimb && (
        <span
          className="text-stone-600 dark:text-stone-300"
          title={tr("prof.climb")}
          data-climb={climbM}
        >
          {(scenic || hairpins > 0 || twistyKm >= 5) && <span aria-hidden>· </span>}
          <span className="tabular font-mono">
            ↑ <CountUp value={climbM} unit="metres" />
          </span>
          <span className="sr-only"> {tr("card.ofClimbing")}</span>
        </span>
      )}
    </span>
  );
}

/** The twist label (stored in English on the route) in the screen's language. */
const TWIST_KEYS = {
  Straight: "ui.routes.straight",
  "Some bends": "ui.routes.someBends",
  Twisty: "ui.routes.twisty",
  "Very twisty": "ui.routes.veryTwisty",
} as const satisfies Record<TwistLabel, MessageKey>;

function HairpinIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden fill="none" stroke="currentColor">
      <path d="M4 15V6a4 4 0 0 1 8 0v9" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** "Ride through: Hassan · Sakleshpur": a tap makes the town a stop and keeps the trip on this road. */
function RideThrough({
  towns,
  onPick,
}: {
  towns: { name: string; location: LngLat }[];
  onPick: (town: { name: string; location: LngLat }) => void;
}) {
  const tr = useT();
  if (towns.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 px-1 text-sm">
      <span className="text-stone-600 dark:text-stone-400">{tr("card.rideThrough")}</span>
      {towns.map((t) => (
        <button
          key={t.name}
          type="button"
          onClick={() => onPick(t)}
          title={tr("card.addStop", { place: t.name })}
          className="inline-flex min-h-11 items-center rounded-full border border-stone-300 px-3 font-bold hover:border-stone-500 md:min-h-8 dark:border-stone-600"
        >
          {t.name}
        </button>
      ))}
    </div>
  );
}
