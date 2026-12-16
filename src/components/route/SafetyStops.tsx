"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import type { MessageKey } from "@/lib/i18n";
import {
  helplines,
  SAFETY_KINDS,
  SAFETY_STYLE,
  telLink,
  type PositionContext,
  type SafetyKind,
} from "@/lib/safety";
import { RetryAlert } from "@/components/ui/RetryAlert";
import { SendPosition } from "./SendPosition";
import type { SafetyState } from "./useSafetyAlong";

interface Props {
  state: SafetyState;
  /** The kind whose stops are listed and pinned on the map, or null. */
  selected: SafetyKind | null;
  onSelect: (kind: SafetyKind | null) => void;
  /** National-highway km on the route (its road mix), or null when unknown: 1033 shows with any. */
  nationalKm: number | null;
  /** The trip, so "Send my position" can say the town and km (G10). */
  position?: PositionContext;
}

/** Stops listed before "Show all". */
const LISTED = 8;

/** Each kind's words, one and many (SAFETY_STYLE's English in the screen's language). */
export const SAFETY_KIND_KEYS = {
  hospital: ["ui.safety.hospital", "ui.safety.hospitals"],
  police: ["ui.safety.policeStation", "ui.safety.police"],
  atm: ["ui.safety.atm", "ui.safety.atms"],
  tyre: ["ui.safety.punctureShop", "ui.safety.punctureShops"],
  repair: ["ui.safety.repairShop", "ui.safety.repairShops"],
} as const satisfies Record<SafetyKind, readonly [MessageKey, MessageKey]>;

/** 112, and 1033 on national highways: always there, whatever the stops do. */
function Helplines({
  nationalKm,
  position,
}: {
  nationalKm: number | null;
  position?: PositionContext;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1.5">
      <ul className="flex flex-wrap gap-1.5" aria-label={t("help.list")}>
        {helplines(nationalKm).map((h) => (
          <li key={h.number}>
            <a
              href={`tel:${h.number}`}
              title={t(h.number === "112" ? "help.emergencyWhat" : "help.highwayWhat")}
              className="text-brand-dark inline-flex min-h-11 items-center gap-1.5 rounded-full border border-stone-300 px-3 text-sm hover:bg-stone-100 md:min-h-9 dark:border-stone-600 dark:text-teal-300 dark:hover:bg-stone-800"
            >
              <span className="tabular font-mono font-bold">{h.number}</span>
              <span>{t(h.number === "112" ? "help.emergency" : "help.highway")}</span>
            </a>
          </li>
        ))}
      </ul>
      <SendPosition context={position} />
    </div>
  );
}

/**
 * "Safety on the way": the helplines, then how many hospitals, police stations, ATMs, puncture
 * and repair shops are near the road, per 50 km. A tap on a kind lists them (with tap to call)
 * and pins them on the map.
 */
export function SafetyStops({ state, selected, onSelect, nationalKm, position }: Props) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState(false);
  if (state.status === "idle") return null;
  const heading = (
    <h3 id="safety-heading" className="font-display text-[17px] font-bold tracking-tight">
      {t("safety.title")}
    </h3>
  );
  if (state.status !== "ok") {
    return (
      <section aria-labelledby="safety-heading" className="flex flex-col gap-2">
        {heading}
        <Helplines nationalKm={nationalKm} position={position} />
        {state.status === "error" ? (
          <RetryAlert quiet message={t("safety.loadFailed")} onRetry={state.retry} />
        ) : (
          <div aria-hidden className="shimmer h-10 rounded-xl" />
        )}
      </section>
    );
  }
  const { summary } = state;
  const total = SAFETY_KINDS.reduce((n, k) => n + summary.counts[k], 0);
  if (total === 0) {
    return (
      <section aria-labelledby="safety-heading" className="flex flex-col gap-2">
        {heading}
        <Helplines nationalKm={nationalKm} position={position} />
        <p className="text-xs text-stone-600 dark:text-stone-400">{t("safety.none")}</p>
      </section>
    );
  }
  const points = selected ? summary.points.filter((p) => p.kind === selected) : [];
  const shown = showAll ? points : points.slice(0, LISTED);
  // The kinds stay folded until asked for, so the places lead; a picked kind keeps them open.
  const expanded = open || selected !== null;

  return (
    <section aria-labelledby="safety-heading" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <h3 id="safety-heading" className="font-display text-[17px] font-bold tracking-tight">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="safety-kinds"
            onClick={() => {
              if (expanded) onSelect(null);
              setOpen(!expanded);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-left hover:underline md:min-h-9"
          >
            <span
              aria-hidden
              className={`inline-block text-sm transition-transform motion-reduce:transition-none ${expanded ? "rotate-90" : ""}`}
            >
              ›
            </span>
            {t("safety.title")}
            {/* The fact a rider needs, not a total: how far the road goes without a hospital. */}
            <span className="text-xs font-normal text-stone-600 dark:text-stone-400">
              {summary.counts.hospital > 0 ? (
                <>
                  {t("safety.hospitalGap")}{" "}
                  <span className="tabular font-mono">
                    {Math.round(summary.longestGap.hospital.km)} km
                  </span>
                </>
              ) : (
                t("safety.noHospital")
              )}
            </span>
          </button>
        </h3>
        <Helplines nationalKm={nationalKm} position={position} />
      </div>
      {expanded && (
        <div
          id="safety-kinds"
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("ui.safety.kinds")}
        >
          {SAFETY_KINDS.filter((k) => summary.counts[k] > 0).map((k) => {
            const on = selected === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                data-kind={k}
                title={t("ui.safety.kindTitle", {
                  n: summary.perFiftyKm[k],
                  km: Math.round(summary.longestGap[k].km),
                })}
                onClick={() => {
                  setShowAll(false);
                  onSelect(on ? null : k);
                }}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm md:min-h-9 ${
                  on
                    ? "bg-stone-900 font-bold text-white dark:bg-stone-100 dark:text-stone-900"
                    : "bg-stone-100 dark:bg-stone-800"
                }`}
              >
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ background: SAFETY_STYLE[k].color }}
                />
                <span className="tabular font-mono">{summary.counts[k]}</span>{" "}
                {t(SAFETY_KIND_KEYS[k][summary.counts[k] === 1 ? 0 : 1])}
              </button>
            );
          })}
        </div>
      )}
      {selected && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t("ui.safety.kindLine", {
              n: summary.perFiftyKm[selected],
              km: Math.round(summary.longestGap[selected].km),
              from: Math.round(summary.longestGap[selected].fromKm),
              to: Math.round(summary.longestGap[selected].toKm),
            })}
          </p>
          <ul
            className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800"
            aria-label={t(SAFETY_KIND_KEYS[selected][1])}
          >
            {shown.map((p) => {
              const tel = p.phone ? telLink(p.phone) : null;
              return (
                <li key={p.id} className="flex min-h-11 items-center gap-3 py-1.5 text-sm">
                  <span className="tabular w-14 shrink-0 font-mono text-stone-600 dark:text-stone-400">
                    km {Math.round(p.kmFromStart)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">
                      {p.name ?? t(SAFETY_KIND_KEYS[p.kind][0])}
                    </span>
                    <span className="text-xs text-stone-600 dark:text-stone-400">
                      {p.detourKm <= 0.5
                        ? t("safety.onTheRoad")
                        : t("safety.offTheRoad", { km: p.detourKm.toFixed(1) })}
                    </span>
                  </span>
                  {tel && (
                    <a
                      href={tel}
                      className="text-brand-dark inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 font-bold hover:underline md:min-h-0 dark:text-teal-300"
                    >
                      {t("safety.call")}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          {points.length > LISTED && !showAll && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="text-brand-dark min-h-11 self-start text-sm font-bold hover:underline md:min-h-0 dark:text-teal-300"
            >
              {t("safety.showMore", { n: points.length - LISTED })}
            </button>
          )}
          <p className="text-xs text-stone-600 dark:text-stone-400">{t("safety.note")}</p>
        </div>
      )}
    </section>
  );
}
