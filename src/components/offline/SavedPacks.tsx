"use client";

import { useEffect, useMemo, useState } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { localeOf } from "@/lib/i18n";
import { deletePack, getPack, LAST_TRIP_ID, listPacks, type SavedPack } from "./packStore";

const mb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/** "Saved for offline" on /trips: the packs on this phone, to open with no signal or delete. */
/** "12 Dec" in the screen's language. */
function useSavedOn() {
  const lang = useLang();
  return useMemo(
    () => new Intl.DateTimeFormat(localeOf(lang), { day: "numeric", month: "short" }),
    [lang],
  );
}

export function SavedPacks() {
  const [packs, setPacks] = useState<SavedPack[] | null>(null);
  const t = useT();
  const savedOn = useSavedOn();
  useEffect(() => {
    listPacks()
      .then(setPacks)
      .catch(() => setPacks([]));
  }, []);
  if (!packs || packs.length === 0) return null;

  return (
    <section aria-labelledby="packs-heading" className="flex flex-col gap-2">
      <h2 id="packs-heading" className="font-display text-xl font-bold tracking-tight">
        {t("trips.packs")}
      </h2>
      <ul className="flex flex-col divide-y divide-stone-200 dark:divide-stone-800">
        {packs.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
            {/* A full page load: the planner reads the pack from the address once. */}
            <a
              href={`/?${p.query}&pack=${p.id}`}
              className="text-brand-dark min-h-11 min-w-0 flex-1 font-bold hover:underline md:min-h-0 dark:text-teal-300"
            >
              {p.title}
            </a>
            <span className="tabular font-mono text-xs text-stone-600 dark:text-stone-400">
              {Math.round(p.route.distanceKm)} km · {mb(p.bytes)} ·{" "}
              {savedOn.format(new Date(p.savedAt))}
            </span>
            <button
              type="button"
              onClick={async () => {
                await deletePack(p.id).catch(() => undefined);
                setPacks((all) => all?.filter((x) => x.id !== p.id) ?? null);
              }}
              className="inline-flex min-h-11 items-center rounded-full border border-stone-300 px-3 text-sm hover:border-stone-500 md:min-h-8 dark:border-stone-600"
              aria-label={t("trips.deleteNamed", { title: p.title })}
            >
              {t("trips.delete")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Your last trip": the last trip planned on this phone, to open with no signal (G4 F2). */
export function LastTrip() {
  const [trip, setTrip] = useState<SavedPack | null>(null);
  const t = useT();
  const savedOn = useSavedOn();
  useEffect(() => {
    getPack(LAST_TRIP_ID)
      .then(setTrip)
      .catch(() => setTrip(null));
  }, []);
  if (!trip) return null;
  return (
    <section aria-labelledby="last-trip-heading" className="flex flex-col gap-1">
      <h2 id="last-trip-heading" className="font-display text-xl font-bold tracking-tight">
        {t("trips.last")}
      </h2>
      {/* A full page load: the planner reads the trip from the address once. */}
      <a
        href={`/?${trip.query}&pack=${LAST_TRIP_ID}`}
        className="text-brand-dark inline-flex min-h-11 items-center font-bold hover:underline md:min-h-0 dark:text-teal-300"
      >
        {trip.title}
      </a>
      <p className="text-xs text-stone-600 dark:text-stone-400">
        {t("trips.lastNote", { date: savedOn.format(new Date(trip.savedAt)) })}
      </p>
    </section>
  );
}
