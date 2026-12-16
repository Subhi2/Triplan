"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { badgesFor, type BadgeRide } from "@/lib/badges";
import { badgeWords } from "@/lib/rideWords";
import { card, muted, primaryButton } from "./ui";
import { useRideMarks } from "./useRideMarks";
import { fillParts } from "@/components/i18n/fillParts";

/**
 * The rider's bucket-list progress on Me: how many famous rides are done and wanted, the badges
 * earned, and the next one to work towards. Hidden when there are no rides to count.
 */
export function RideProgress({ rides }: { rides: BadgeRide[] }) {
  const t = useT();
  const { marks, loading } = useRideMarks();
  const known = useMemo(() => new Set(rides.map((r) => r.slug)), [rides]);
  const done = Object.values(marks).filter((m) => m.status === "done" && known.has(m.rideSlug));
  const wanted = Object.values(marks).filter(
    (m) => m.status === "pending" && known.has(m.rideSlug),
  ).length;
  const badges = useMemo(
    () =>
      badgesFor(
        rides,
        done.map((m) => m.rideSlug),
      ),
    [rides, done],
  );
  if (rides.length === 0) return null;

  const earned = badges.filter((b) => b.earned);
  // The closest badge not yet earned: the one with the most done towards it.
  const next = badges.filter((b) => !b.earned).sort((a, b) => b.have / b.need - a.have / a.need)[0];

  return (
    <section aria-label={t("grp.bucketTitle")} className={`${card} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{t("grp.bucketTitle")}</h2>
        <Link href="/bucket-list" className={primaryButton}>
          {t("grp.bucketOpen")}
        </Link>
      </div>
      {loading ? (
        <p className={muted}>{t("club.loading")}</p>
      ) : (
        <>
          <p>
            {fillParts(t("grp.bucketDone"), {
              done: <span className="tabular font-mono text-lg font-bold">{done.length}</span>,
              total: <span className="tabular font-mono text-lg font-bold">{rides.length}</span>,
            })}
            {wanted > 0 && (
              <>
                {" · "}
                {fillParts(t("grp.bucketToRide"), {
                  n: <span className="tabular font-mono font-bold">{wanted}</span>,
                })}
              </>
            )}
          </p>
          {earned.length > 0 ? (
            <ul aria-label={t("grp.badgesLabel")} className="flex flex-wrap gap-2">
              {earned.map((b) => (
                <li
                  key={b.id}
                  title={badgeWords(t, b).description}
                  className="bg-marigold-tint rounded-full px-3 py-1 text-sm font-bold text-stone-900 dark:bg-amber-950 dark:text-amber-100"
                >
                  <span aria-hidden>★ </span>
                  {badgeWords(t, b).title}
                </li>
              ))}
            </ul>
          ) : (
            <p className={muted}>{t("grp.firstBadge")}</p>
          )}
          {next && (
            <p className={`${muted} text-sm`}>
              {fillParts(t("grp.nextBadge"), {
                title: badgeWords(t, next).title,
                have: <span className="tabular font-mono">{next.have}</span>,
                need: <span className="tabular font-mono">{next.need}</span>,
              })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
