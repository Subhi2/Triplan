"use client";

import { Fragment, useEffect, useRef } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { useCrown } from "@/components/motion/useCrown";
import type { ListTurn } from "@/lib/listTurn";
import { isInSeason } from "@/lib/months";
import type { PlaceAlong } from "@/lib/places";
import { PlaceRow, placeRowId } from "./PlaceRow";

interface Props {
  places: PlaceAlong[]; // already filtered, ordered by km
  activeId: string | null;
  hoverId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  pickedIds: ReadonlySet<string>;
  onPickedChange: (place: PlaceAlong, picked: boolean) => void;
  /** Nights of a multi-day split, in km order: the list shows where each day ends. */
  nights?: { km: number; label: string }[];
  /** The way the list came in after the last switch of route or filter (docs/08 "Motion"). */
  turn?: ListTurn | null;
}

export function PlaceList(props: Props) {
  const { places, activeId, hoverId, onSelect, onHover, nights = [] } = props;
  const list = useRef<HTMLOListElement>(null);
  const t = useT();
  // "In season" only tells something when some places are not: in November nearly all are.
  const month = new Date().getMonth() + 1;
  const markSeason = places.some((p) => !isInSeason(p.bestMonths, month));
  // Rows near the mouse slide aside and grow a teal rail.
  useCrown(list, "[data-place-row]", { axis: "y", radius: 90, lift: 6, shift: 5, rail: 3 });
  // Bring the active place into view, e.g. after its marker was clicked on the map.
  useEffect(() => {
    if (activeId) {
      document
        .getElementById(placeRowId(activeId))
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [activeId]);

  return (
    <ol ref={list} aria-label={t("pd.alongLabel")} className="flex flex-col">
      {places.map((p, i) => {
        // The nights passed between the previous place and this one.
        const prevKm = i > 0 ? places[i - 1]!.kmFromStart : -Infinity;
        const passed = nights.filter((n) => n.km >= prevKm && n.km < p.kmFromStart);
        return (
          <Fragment key={p.id}>
            {passed.map((n) => (
              <li
                key={`night-${n.km}`}
                className="font-display flex items-center gap-2 py-2 text-xs font-bold tracking-wider text-stone-600 uppercase dark:text-stone-400"
              >
                <span aria-hidden className="h-px flex-1 bg-stone-300 dark:bg-stone-700" />
                {n.label}
                <span aria-hidden className="h-px flex-1 bg-stone-300 dark:bg-stone-700" />
              </li>
            ))}
            <PlaceRow
              place={p}
              index={i}
              turn={props.turn}
              active={p.id === activeId}
              highlighted={p.id === hoverId}
              onSelect={() => onSelect(p.id)}
              onHover={(h) => onHover(h ? p.id : null)}
              picked={props.pickedIds.has(p.id)}
              onPickedChange={(picked) => props.onPickedChange(p, picked)}
              markSeason={markSeason}
            />
          </Fragment>
        );
      })}
    </ol>
  );
}
