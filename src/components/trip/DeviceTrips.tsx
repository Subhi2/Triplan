"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { formatDuration, formatKm } from "@/lib/format";
import type { TripSummary } from "@/lib/savedTrip";
import { localeOf } from "@/lib/i18n";
import { deviceTripIds, forgetTrip, ownTripIds } from "@/lib/tripTokens";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; trips: TripSummary[]; own: Set<string> };

/** The trips saved or opened on this device (ids in localStorage), loaded from our API. */
export function DeviceTrips() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const t = useT();
  const lang = useLang();
  const updated = useMemo(
    () =>
      new Intl.DateTimeFormat(localeOf(lang), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
    [lang],
  );

  useEffect(() => {
    const ids = deviceTripIds();
    if (ids.length === 0) {
      setState({ kind: "ready", trips: [], own: new Set() });
      return;
    }
    let live = true;
    setState({ kind: "loading" });
    fetch(`/api/trips?ids=${ids.join(",")}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ trips: TripSummary[] }>) : null))
      .then((data) => {
        if (!live) return;
        if (!data) return setState({ kind: "error" });
        // Trips deleted from the database since: drop them from this device's list.
        const found = new Set(data.trips.map((t) => t.id));
        for (const id of ids) if (!found.has(id)) forgetTrip(id);
        setState({ kind: "ready", trips: data.trips, own: ownTripIds() });
      })
      .catch(() => live && setState({ kind: "error" }));
    return () => {
      live = false;
    };
  }, [attempt]);

  if (state.kind === "loading") {
    return <p className="text-sm text-stone-600 dark:text-stone-400">{t("trips.loading")}</p>;
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-sm">
        {t("trips.loadFailed")}{" "}
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand dark:text-teal-300 inline-flex min-h-11 items-center font-medium hover:underline md:min-h-0"
        >
          {t("trips.tryAgain")}
        </button>
      </p>
    );
  }
  if (state.trips.length === 0) {
    return (
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {t("trips.none")}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-stone-200 dark:divide-stone-800" aria-label={t("trips.title")}>
      {state.trips.map((trip) => (
        <li key={trip.id}>
          <Link
            href={`/trips/${trip.id}`}
            className="block rounded-md px-2 py-3 hover:bg-stone-100 dark:hover:bg-stone-900"
          >
            <span className="block font-semibold">{trip.title}</span>
            <span className="block text-sm">
              {trip.from} → {trip.to}
              {trip.viaCount > 0 &&
                ` · ${trip.viaCount === 1 ? t("trips.oneStop") : t("trips.stops", { n: trip.viaCount })}`}
            </span>
            <span className="block text-xs text-stone-600 dark:text-stone-400">
              {[
                trip.viaLabel,
                trip.distanceKm !== null && formatKm(trip.distanceKm * 1000),
                trip.durationMin !== null && formatDuration(trip.durationMin),
                t(trip.vehicle === "bike" ? "trip.bike" : "trip.car"),
                `${t(state.own.has(trip.id) ? "trips.savedHere" : "trips.opened")} · ${updated.format(new Date(trip.updatedAt))}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
