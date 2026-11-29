"use client";

import { useT } from "@/components/i18n/LangProvider";
import Link from "next/link";
import { formatDuration } from "@/lib/format";
import type { LngLat } from "@/lib/geo";
import { MAX_DAYS, RIDE_HOURS, type DayLeg, type RideHours } from "@/lib/multiDay";
import { telLink } from "@/lib/safety";
import { RetryAlert } from "@/components/ui/RetryAlert";
import type { DayPlanState } from "./useDayPlan";

interface Props {
  state: DayPlanState;
  /** Days shown: the rider's pick, or what the route needs. */
  days: number;
  suggestedDays: number;
  hoursPerDay: RideHours;
  destination: string;
  onHoursChange: (hours: RideHours) => void;
  /** Null goes back to the days the route needs. */
  onDaysChange: (days: number | null) => void;
  /** Makes a night's town a via stop; null when the trip has no room for another stop. */
  onStopHere?: ((town: { name: string; location: LngLat }) => void) | null;
  /** Whether a place is already one of the trip's stops. */
  isStop?: (location: LngLat) => boolean;
  /** Opens a stay's details in the planner; without it the stay links to its page. */
  onOpenStay?: (slug: string) => void;
}

function HoursSelect({ value, onChange }: { value: RideHours; onChange: (h: RideHours) => void }) {
  const t = useT();
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{t("days.hoursLabel")}</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as RideHours)}
        className="min-h-11 rounded-lg border bg-stone-100 px-2 text-base md:min-h-9 md:text-sm dark:bg-stone-800"
      >
        {RIDE_HOURS.map((h) => (
          <option key={h} value={h}>
            {t("days.hoursADay", { h })}
          </option>
        ))}
      </select>
    </label>
  );
}

function endLabel(leg: DayLeg, destination: string, t: ReturnType<typeof useT>): string {
  if (leg.end.kind === "destination") return t("days.arrive", { place: destination });
  if (leg.end.name) return t("days.night", { place: leg.end.name });
  return t("days.nightRoad", { km: Math.round(leg.end.kmFromStart) });
}

const stepButton =
  "inline-flex h-11 w-11 items-center justify-center rounded-lg bg-stone-100 text-lg font-bold disabled:opacity-40 md:h-9 md:w-9 dark:bg-stone-800";

/**
 * "Over N days": the route cut into days of riding, each night in a town on the road with the
 * nearest stays (tap to call). A route that fits in a day shows one line with "Split over 2 days".
 */
export function DaySplit({
  state,
  days,
  suggestedDays,
  hoursPerDay,
  destination,
  onHoursChange,
  onDaysChange,
  onStopHere = null,
  isStop = () => false,
  onOpenStay,
}: Props) {
  const t = useT();
  if (days === 1) {
    return (
      <section
        aria-label={t("days.label")}
        className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600 dark:text-stone-400"
      >
        <span className="inline-flex items-center gap-2">
          {t("days.oneDay")} <HoursSelect value={hoursPerDay} onChange={onHoursChange} />
        </span>
        <button
          type="button"
          onClick={() => onDaysChange(2)}
          className="text-brand-dark min-h-11 font-bold hover:underline md:min-h-0 dark:text-teal-300"
        >
          {t("days.split")}
        </button>
      </section>
    );
  }

  const legs = state.status === "ok" ? state.plan.legs : [];
  return (
    <section aria-labelledby="days-heading" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="days-heading" className="font-display text-[17px] font-bold tracking-tight">
          {t("days.over", { n: days })}
        </h3>
        <div className="flex items-center gap-1.5">
          <div role="group" aria-label={t("days.label")} className="flex items-center gap-1">
            <button
              type="button"
              aria-label={t("days.fewer")}
              disabled={days <= 1}
              onClick={() => onDaysChange(days - 1 === suggestedDays ? null : days - 1)}
              className={stepButton}
            >
              −
            </button>
            <span className="tabular w-6 text-center font-mono text-sm">{days}</span>
            <button
              type="button"
              aria-label={t("days.more")}
              disabled={days >= MAX_DAYS}
              onClick={() => onDaysChange(days + 1 === suggestedDays ? null : days + 1)}
              className={stepButton}
            >
              +
            </button>
          </div>
          <HoursSelect value={hoursPerDay} onChange={onHoursChange} />
        </div>
      </div>
      {state.status === "loading" && <div aria-hidden className="shimmer h-24 rounded-xl" />}
      {state.status === "error" && (
        <RetryAlert quiet message={t("days.failed")} onRetry={state.retry} />
      )}
      {legs.length > 0 && (
        <ol aria-label={t("days.list")} className="flex flex-col">
          {legs.map((leg) => (
            <li
              key={leg.day}
              className="relative border-l-2 border-stone-300 pb-3 pl-4 last:pb-0 dark:border-stone-700"
            >
              <span
                aria-hidden
                className="bg-brand absolute top-1.5 -left-[7px] h-3 w-3 rounded-full border-2 border-(--background)"
              />
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-bold">{t("days.day", { n: leg.day })}</span>
                <span className="tabular font-mono text-xs text-stone-600 dark:text-stone-400">
                  km {Math.round(leg.fromKm)}–{Math.round(leg.toKm)} · {formatDuration(leg.rideMin)}{" "}
                  {t("days.riding")}
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-x-1 text-sm">
                <span>{endLabel(leg, destination, t)}</span>
                {leg.end.stayCount > 0 && (
                  <span className="text-stone-600 dark:text-stone-400">
                    {" "}
                    · <span className="tabular font-mono">{leg.end.stayCount}</span>{" "}
                    {leg.end.stayCount === 1 ? t("days.oneStay") : t("days.stays")}
                  </span>
                )}
                {onStopHere &&
                  leg.end.name &&
                  leg.end.kind !== "destination" &&
                  leg.end.kind !== "road" &&
                  !isStop(leg.end.location) && (
                    <button
                      type="button"
                      onClick={() =>
                        onStopHere({ name: leg.end.name!, location: leg.end.location })
                      }
                      className="text-brand-dark inline-flex min-h-11 items-center px-1 font-bold hover:underline md:min-h-0 dark:text-teal-300"
                    >
                      {t("days.stopHere")}
                    </button>
                  )}
              </p>
              {leg.end.stays.length > 0 && (
                <ul
                  aria-label={t("days.staysNear", {
                    place: leg.end.name ?? `km ${Math.round(leg.end.kmFromStart)}`,
                  })}
                  className="mt-1 flex flex-col"
                >
                  {leg.end.stays.map((s) => {
                    const tel = s.phone ? telLink(s.phone) : null;
                    return (
                      <li
                        key={s.id}
                        className="flex min-h-11 items-center gap-2 text-sm md:min-h-8"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {s.slug && onOpenStay ? (
                            <button
                              type="button"
                              onClick={() => onOpenStay(s.slug!)}
                              className="font-bold hover:underline"
                            >
                              {s.name}
                            </button>
                          ) : s.slug ? (
                            <Link href={`/place/${s.slug}`} className="font-bold hover:underline">
                              {s.name}
                            </Link>
                          ) : (
                            s.name
                          )}
                        </span>
                        <span className="tabular shrink-0 font-mono text-xs text-stone-600 dark:text-stone-400">
                          {s.distanceKm.toFixed(1)} km
                        </span>
                        {tel && (
                          <a
                            href={tel}
                            className="text-brand-dark inline-flex min-h-11 shrink-0 items-center px-1 font-bold hover:underline md:min-h-0 dark:text-teal-300"
                          >
                            {t("safety.call")}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-stone-600 dark:text-stone-400">
        {t("days.note")}
        {days !== suggestedDays &&
          ` ${t(suggestedDays > 1 ? "days.needs" : "days.needsOne", { h: hoursPerDay, n: suggestedDays })}`}{" "}
        {t("days.staysFrom")}
      </p>
    </section>
  );
}
