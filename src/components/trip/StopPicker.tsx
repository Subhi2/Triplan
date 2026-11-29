"use client";

import { useT } from "@/components/i18n/LangProvider";
import type { MessageKey } from "@/lib/i18n";
import { formatDuration } from "@/lib/format";
import { STOP_BUDGETS_MIN, type StopBudgetMin } from "@/lib/pickStops";
import { chipOff, chipOn } from "@/components/ui/chips";

interface Props {
  /** The time chosen, or null. */
  budget: StopBudgetMin | null;
  /** What the last pick ticked, for the line under the choices. */
  result: { count: number; minutes: number } | null;
  onPick: (budget: StopBudgetMin | null) => void;
}

const LABELS: Record<StopBudgetMin, MessageKey> = {
  30: "near.chip30",
  60: "near.chip60",
  120: "near.chip120",
  240: "near.chip240",
};

const chip =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap md:min-h-8 md:text-[13px]";

/**
 * "Time for stops": the rider picks how long they have, and the most worthwhile sights that fit
 * are ticked (src/lib/pickStops.ts), so the GPX and Google Maps take them. A second tap clears it.
 */
export function StopPicker({ budget, result, onPick }: Props) {
  const t = useT();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span id="stop-time-label" className="mr-1 text-sm font-bold">
          {t("stops.time")}
        </span>
        <div role="group" aria-labelledby="stop-time-label" className="flex flex-wrap gap-1.5">
          {STOP_BUDGETS_MIN.map((b) => {
            const on = budget === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={on}
                onClick={() => onPick(on ? null : b)}
                className={`${chip} ${on ? chipOn : chipOff}`}
              >
                {t(LABELS[b])}
              </button>
            );
          })}
        </div>
      </div>
      {budget !== null && result && (
        <p role="status" className="text-xs text-stone-600 dark:text-stone-400">
          {result.count === 0
            ? t("stops.none", { time: t(LABELS[budget]) })
            : t(result.count === 1 ? "stops.one" : "stops.many", {
                n: result.count,
                time: t(LABELS[budget]),
                total: formatDuration(result.minutes),
              })}
        </p>
      )}
    </div>
  );
}
