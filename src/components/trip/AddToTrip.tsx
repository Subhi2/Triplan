"use client";

import { useT } from "@/components/i18n/LangProvider";
import { MAX_VIA_STOPS } from "@/lib/trip";

/** Where a place stands in the trip: not in it, a via stop, the start or destination. */
export type PlaceInTrip =
  | { kind: "add" }
  | { kind: "full" }
  | { kind: "via"; stopNumber: number }
  | { kind: "start" }
  | { kind: "end" };

interface Props {
  status: PlaceInTrip;
  onAdd: () => void;
  onRemove: () => void;
}

const button =
  "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold md:min-h-10 disabled:cursor-not-allowed disabled:opacity-50";

function Check() {
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** "Add to trip" on a place: adds it as a via stop in route order, or removes it again. */
export function AddToTrip({ status, onAdd, onRemove }: Props) {
  const t = useT();
  switch (status.kind) {
    case "add":
    case "full":
      return (
        <>
          <button
            type="button"
            onClick={onAdd}
            disabled={status.kind === "full"}
            className={`${button} bg-brand hover:bg-brand-dark text-white shadow-sm`}
          >
            <svg
              aria-hidden
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            {t("ui.trip.add")}
          </button>
          {status.kind === "full" && (
            <span className="text-xs text-stone-600 dark:text-stone-400">
              {t("ui.trip.full", { n: MAX_VIA_STOPS })}
            </span>
          )}
        </>
      );
    case "via":
      return (
        <>
          <span
            role="status"
            className="animate-rise text-brand-dark inline-flex items-center gap-1 text-sm font-bold dark:text-teal-300"
          >
            <Check /> {t("ui.trip.inTrip", { n: status.stopNumber })}
          </span>
          <button
            type="button"
            onClick={onRemove}
            className={`${button} border border-stone-300 hover:border-stone-500 dark:border-stone-700`}
          >
            {t("ui.trip.remove")}
          </button>
        </>
      );
    case "start":
    case "end":
      return (
        <span className="text-brand-dark inline-flex items-center gap-1 text-sm font-bold dark:text-teal-300">
          <Check /> {t(status.kind === "start" ? "ui.trip.isStart" : "ui.trip.isEnd")}
        </span>
      );
  }
}
