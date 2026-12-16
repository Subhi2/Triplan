"use client";

import Link from "next/link";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { formatDuration, formatKm } from "@/lib/format";
import type { ClubRole, ClubStatus, RideRole, RideStatus } from "@/lib/community/roles";
import type { ClubSummary, GroupRideState, GroupRideSummary } from "@/lib/community/views";
import { card, muted } from "./ui";
import { rideTimeIn } from "./words";
import { fillParts } from "@/components/i18n/fillParts";

/** "Seats open" in teal, "Full" and "Called off" in the warning colour. */
export function RideStateChip({ state, seatsLeft }: { state: GroupRideState; seatsLeft: number }) {
  const t = useT();
  const tone =
    state === "open"
      ? "bg-brand-tint text-brand-dark dark:bg-teal-950 dark:text-teal-200"
      : state === "past"
        ? "bg-stone-100 dark:bg-stone-800"
        : "bg-marigold-tint text-ghat-dark dark:bg-orange-950 dark:text-orange-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}
    >
      {state === "open" ? (
        <>
          <span className="tabular mr-1 font-mono">{seatsLeft}</span>
          {seatsLeft === 1 ? t("grp.seatLeft") : t("grp.seatsLeft")}
        </>
      ) : (
        t(`grp.state.${state}`)
      )}
    </span>
  );
}

/** A group ride in a list: when, where from, the road, seats, and the viewer's place on it. */
export function GroupRideCard({
  ride,
  seat,
}: {
  ride: GroupRideSummary;
  seat?: { role: RideRole; status: RideStatus };
}) {
  const t = useT();
  const lang = useLang();
  return (
    <Link
      href={`/group-rides/${ride.id}`}
      data-group-ride={ride.id}
      className={`${card} group flex flex-col gap-2 hover:border-stone-400`}
    >
      <span className="tabular text-brand-dark font-mono text-sm font-semibold dark:text-teal-300">
        {rideTimeIn(lang, ride.startsAt)}
      </span>
      <span className="font-display text-lg leading-tight font-bold group-hover:underline">
        {ride.title}
      </span>
      <span className={`text-sm ${muted}`}>
        {ride.from} → {ride.to} · {t("grp.meetIn", { place: ride.meetLabel })}
      </span>
      <span className="tabular flex flex-wrap gap-x-3 font-mono text-sm">
        {ride.distanceKm !== null && <span>{formatKm(ride.distanceKm * 1000)}</span>}
        {ride.durationMin !== null && <span>{formatDuration(ride.durationMin)}</span>}
      </span>
      <span className={`text-sm ${muted}`}>
        {t(`club.vehicle.${ride.vehicle}`)} ·{" "}
        {t("grp.paceOf", { pace: t(`grp.pace.${ride.pace}`) })} ·{" "}
        {fillParts(t("grp.hostedByLower"), {
          host: <span className="font-bold text-stone-900 dark:text-stone-100">{ride.host}</span>,
        })}
        {ride.club && <> · {ride.club.name}</>}
      </span>
      <span className="mt-auto flex flex-wrap items-center gap-2">
        <RideStateChip state={ride.state} seatsLeft={ride.seatsLeft} />
        {seat && (
          <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-bold text-white dark:bg-stone-100 dark:text-stone-900">
            {seat.role === "rider" ? t(`grp.seat.${seat.status}`) : t(`grp.role.${seat.role}`)}
          </span>
        )}
      </span>
    </Link>
  );
}

/** A club in a list: name, home, who it is for, members and coming rides. */
export function ClubCard({
  club,
  seat,
}: {
  club: ClubSummary;
  seat?: { role: ClubRole; status: ClubStatus };
}) {
  const t = useT();
  return (
    <Link
      href={`/clubs/${club.slug}`}
      data-club={club.slug}
      className={`${card} group flex flex-col gap-1.5 hover:border-stone-400`}
    >
      <span className="font-display text-lg leading-tight font-bold group-hover:underline">
        {club.name}
      </span>
      <span className={`text-sm ${muted}`}>
        {club.homeLabel} · {t(`club.vehicle.${club.vehicle}`)} · {t(`club.join.${club.joinPolicy}`)}
      </span>
      <span className="tabular flex flex-wrap gap-x-3 font-mono text-sm">
        <span>
          {club.members === 1 ? t("club.oneMember") : t("club.nMembers", { n: club.members })}
        </span>
        <span>
          {club.upcomingRides === 1
            ? t("club.oneRideComing")
            : t("club.nRidesComing", { n: club.upcomingRides })}
        </span>
      </span>
      {seat && (
        <span className="mt-1 self-start rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-bold text-white dark:bg-stone-100 dark:text-stone-900">
          {seat.status === "active" ? t(`club.role.${seat.role}`) : t(`club.status.${seat.status}`)}
        </span>
      )}
    </Link>
  );
}
