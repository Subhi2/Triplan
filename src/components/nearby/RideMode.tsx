"use client";

import { useT } from "@/components/i18n/LangProvider";
import { useEffect, useRef } from "react";
import { useWakeLock } from "@/components/geo/useWakeLock";
import { Modal } from "@/components/ui/Modal";
import { categoryStyle } from "@/lib/categories";
import type { MessageKey } from "@/lib/i18n";
import { categoryWords } from "@/lib/placeWords";
import { isInSeason } from "@/lib/months";
import { AHEAD_MAX_KM, compassPoint } from "@/lib/rideAhead";
import { useRideAhead } from "./useRideAhead";
import { SendPosition } from "@/components/route/SendPosition";

interface Props {
  month: number;
  onStop: () => void;
}

/** An arrow turned towards the place, relative to the way the rider is going (up = ahead). */
function TurnArrow({ turnDeg }: { turnDeg: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 40 40"
      className="text-brand h-10 w-10 shrink-0 motion-safe:transition-transform motion-safe:duration-300 dark:text-teal-300"
      style={{ transform: `rotate(${Math.round(turnDeg)}deg)` }}
    >
      <circle cx="20" cy="20" r="19" className="fill-brand-tint dark:fill-teal-950" />
      <path d="M20 8 L28 24 L20 20 L12 24 Z" fill="currentColor" />
    </svg>
  );
}

function side(turnDeg: number): MessageKey {
  if (Math.abs(turnDeg) < 10) return "ui.ride.straightAhead";
  return turnDeg > 0 ? "ui.ride.onRight" : "ui.ride.onLeft";
}

/**
 * "Ahead of you": a full-screen, glanceable list of the well-known places coming up in the
 * direction of travel, with the screen kept on. Large type, no small targets but Stop.
 */
export function RideMode({ month, onStop }: Props) {
  const t = useT();
  const ride = useRideAhead(true, month);
  const wakeLock = useWakeLock(true);
  const stopButton = useRef<HTMLButtonElement>(null);

  // Escape is the dialog's own (Modal) and stops, as the Stop button does.
  useEffect(() => {
    stopButton.current?.focus();
  }, []);

  const on = ride.status === "on" ? ride : null;
  const summary =
    ride.status === "starting"
      ? t("ride.gettingPosition")
      : on && on.headingDeg === null
        ? t("ride.startMoving")
        : on
          ? t(on.ahead.length === 1 ? "ride.headingOne" : "ride.headingMany", {
              dir: compassPoint(on.headingDeg!),
              n: on.ahead.length,
              km: AHEAD_MAX_KM,
            })
          : "";

  return (
    <Modal
      labelledBy="ride-heading"
      onClose={onStop}
      className="animate-rise flex-col bg-(--background) px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] open:flex md:px-8"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ride-heading" className="font-display text-3xl font-extrabold tracking-tight">
            {t("ride.ahead")}
          </h2>
          <p aria-live="polite" className="mt-1 text-base text-stone-600 dark:text-stone-400">
            {summary}
          </p>
        </div>
        <button
          ref={stopButton}
          type="button"
          onClick={onStop}
          className="inline-flex min-h-12 shrink-0 items-center rounded-xl bg-stone-900 px-6 text-lg font-bold text-white active:scale-[0.97] dark:bg-stone-100 dark:text-stone-900"
        >
          {t("ride.stop")}
        </button>
      </header>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
        {ride.status === "error" && (
          <p role="alert" className="text-ghat-dark text-lg dark:text-orange-300">
            {ride.message}
          </p>
        )}
        {on?.weakSignal && (
          <p className="bg-marigold-tint mb-3 rounded-xl px-3 py-2 text-sm text-stone-800 dark:bg-amber-950 dark:text-amber-100">
            {t("ride.weakGps")}
          </p>
        )}
        {on && on.headingDeg !== null && on.loaded && on.ahead.length === 0 && (
          <p className="text-lg text-stone-600 dark:text-stone-400">
            {t("ui.ride.nothingAhead", { km: AHEAD_MAX_KM })}
          </p>
        )}
        {on && on.ahead.length > 0 && (
          <ol aria-label={t("ui.placesAhead")} className="flex flex-col">
            {on.ahead.map(({ place, distanceKm, turnDeg }) => {
              const cat = categoryStyle(place.category);
              return (
                <li
                  key={place.id}
                  data-name={place.name}
                  className="flex min-h-20 items-center gap-4 border-b border-stone-200 py-3 last:border-b-0 dark:border-stone-800"
                >
                  <TurnArrow turnDeg={turnDeg} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[22px] leading-tight font-bold">{place.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-stone-600 dark:text-stone-400">
                      <span
                        aria-hidden
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {categoryWords(t, place.category)} · {t(side(turnDeg))}
                      {isInSeason(place.bestMonths, month) && (
                        <span className="bg-brand-tint text-brand-dark rounded-full px-2 text-xs font-bold dark:bg-teal-950 dark:text-teal-200">
                          {t("near.inSeason")}
                        </span>
                      )}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="tabular block font-mono text-[28px] leading-none font-semibold">
                      {distanceKm.toFixed(1)}
                    </span>
                    <span className="font-mono text-[11px] tracking-widest text-stone-600 dark:text-stone-400">
                      KM
                    </span>
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <footer className="mt-3 space-y-1 text-sm text-stone-600 dark:text-stone-400">
        <SendPosition />
        <p className="font-bold">{t("ride.glance")}</p>
        <p>
          {t("ride.straight")}
          {wakeLock === "unavailable" && ` ${t("ride.screenOn")}`}
        </p>
      </footer>
    </Modal>
  );
}
