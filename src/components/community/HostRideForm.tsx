"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { issueText } from "@/lib/errorText";
import type { PowPayload } from "@/components/posts/postClient";
import { formatDuration, formatKm } from "@/lib/format";
import { canClub } from "@/lib/community/roles";
import {
  COMMUNITY_VEHICLES,
  groupRideInputSchema,
  RIDE_ABOUT_MAX,
  RIDE_JOIN_POLICIES,
  RIDE_NEEDS,
  RIDE_PACES,
  RIDE_SEATS_MAX,
  RIDE_TITLE_MAX,
  RIDE_VISIBILITIES,
  type GroupRideInput,
  type RideNeed,
} from "@/lib/community/schemas";
import type { ClubPublic, ClubView } from "@/lib/community/views";
import type { SavedTrip, TripSummary } from "@/lib/savedTrip";
import { trackEvent } from "@/lib/track";
import { deviceTripIds } from "@/lib/tripTokens";
import { NicknamePrompt, useRider } from "./RiderGate";
import { communityFetch, startProofOfWork } from "./riderSession";
import { fillParts } from "@/components/i18n/fillParts";
import {
  card,
  chip,
  chipOff,
  chipOn,
  errorText,
  field,
  hint,
  label,
  muted,
  primaryButton,
} from "./ui";

/** "2026-11-15T05:30" for a datetime-local input, in the browser's time. */
function localInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Next Saturday at 5:30 am: when most group rides leave. */
function nextSaturdayMorning(now = new Date()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(5, 30, 0, 0);
  return d;
}

function Chips<T extends string>({
  legend,
  options,
  labelOf,
  value,
  onChange,
}: {
  legend: string;
  options: readonly T[];
  labelOf: (option: T) => string;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={`${chip} ${value === o ? chipOn : chipOff}`}
          >
            {labelOf(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** With no trip in the link: the trips on this device to pick from, or the planner. */
function PickTrip({ club }: { club: ClubPublic | null }) {
  const t = useT();
  const [trips, setTrips] = useState<TripSummary[] | null>(null);
  useEffect(() => {
    const ids = deviceTripIds();
    if (ids.length === 0) return setTrips([]);
    fetch(`/api/trips?ids=${ids.join(",")}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ trips: TripSummary[] }>) : { trips: [] }))
      .then((d) => setTrips(d.trips))
      .catch(() => setTrips([]));
  }, []);
  const clubParam = club ? `&club=${club.slug}` : "";
  return (
    <section aria-label={t("grp.pickTrip")} className="flex flex-col gap-3">
      <p>{t("grp.pickTripText")}</p>
      {trips === null ? (
        <p className={muted}>{t("grp.loadingTrips")}</p>
      ) : trips.length === 0 ? (
        <p className={muted}>{t("grp.noTrips")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {trips.map((trip) => (
            <li key={trip.id}>
              <Link
                href={`/group-rides/new?trip=${trip.id}${clubParam}`}
                className={`${card} flex flex-col gap-1 hover:border-stone-400`}
              >
                <span className="font-bold">{trip.title}</span>
                <span className={`text-sm ${muted}`}>
                  {trip.from} → {trip.to}
                  {trip.distanceKm !== null && <> · {formatKm(trip.distanceKm * 1000)}</>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/" className={`${primaryButton} self-start`}>
        {t("grp.planTrip")}
      </Link>
    </section>
  );
}

/**
 * Host a group ride on a saved trip (docs/02, "Community (G6)"). Live at once; the host decides who
 * rides, or lets riders in while seats last. The exact meeting point and the WhatsApp link go only
 * to riders who are in.
 */
export function HostRideForm({ trip, club }: { trip: SavedTrip | null; club: ClubPublic | null }) {
  const t = useT();
  const router = useRouter();
  const { me, loading } = useRider();
  const start = trip?.stops[0];
  const [title, setTitle] = useState(trip?.title ?? "");
  const [about, setAbout] = useState("");
  const [when, setWhen] = useState("");
  const [meetLabel, setMeetLabel] = useState(start?.label.split(",")[0]?.trim().slice(0, 60) ?? "");
  const [meetNote, setMeetNote] = useState("");
  const [meetAtStart, setMeetAtStart] = useState(true);
  const [seats, setSeats] = useState(8);
  const [vehicle, setVehicle] = useState<GroupRideInput["vehicle"]>(trip?.vehicle ?? "bike");
  const [pace, setPace] = useState<GroupRideInput["pace"]>("steady");
  const [needs, setNeeds] = useState<RideNeed[]>(["own_vehicle", "helmet"]);
  const [visibility, setVisibility] = useState<GroupRideInput["visibility"]>("public");
  const [joinPolicy, setJoinPolicy] = useState<GroupRideInput["joinPolicy"]>("approval");
  const [whatsapp, setWhatsapp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clubOk, setClubOk] = useState<boolean | null>(club ? null : true);
  const pow = useRef<Promise<PowPayload> | null>(null);

  useEffect(() => setWhen(localInput(nextSaturdayMorning())), []);
  useEffect(() => {
    if (me && trip) pow.current ??= startProofOfWork();
  }, [me, trip]);
  // Only a club's owner and admins host its rides.
  useEffect(() => {
    if (!club || !me) return;
    communityFetch<ClubView>(`/api/clubs/${club.slug}`)
      .then((v) => setClubOk(canClub(v.me?.seat ?? null, "host_ride")))
      .catch(() => setClubOk(false));
  }, [club, me]);

  if (loading) return null;
  if (!me) return <NicknamePrompt why={t("grp.whyHost")} onReady={() => {}} />;
  if (!trip) return <PickTrip club={club} />;
  if (club && clubOk === false) {
    return (
      <p className={muted}>
        {fillParts(t("grp.clubOnly"), {
          club: club.name,
          link: (
            <Link href="/group-rides/new" className="font-bold underline">
              {t("grp.hostOwn")}
            </Link>
          ),
        })}
      </p>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const startsAt = when ? new Date(when) : null;
    const parsed = groupRideInputSchema.safeParse({
      tripId: trip!.id,
      clubId: club?.id ?? null,
      title,
      about,
      startsAt: startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt.toISOString() : "",
      meetLabel,
      meetNote,
      meetPoint: meetAtStart && start ? start.location : null,
      seats,
      vehicle,
      pace,
      needs,
      visibility,
      joinPolicy,
      whatsappUrl: whatsapp,
    });
    if (!parsed.success) {
      const path = parsed.error.issues[0]?.path[0];
      setError(
        path === "title"
          ? t("grp.nameRule")
          : path === "startsAt"
            ? t("grp.timeRule")
            : path === "meetLabel"
              ? t("grp.meetRule")
              : parsed.error.issues[0]
                ? issueText(t, parsed.error.issues[0].message)
                : t("club.checkForm"),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      pow.current ??= startProofOfWork();
      const proof = await pow.current;
      pow.current = null;
      const { id } = await communityFetch<{ id: string }>("/api/group-rides", {
        method: "POST",
        body: { ride: parsed.data, pow: proof },
      });
      trackEvent("ride_hosted");
      router.push(`/group-rides/${id}`);
    } catch (err) {
      pow.current = null;
      setError(err instanceof Error ? err.message : t("grp.saveFailed"));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" aria-label={t("grp.newTitle")}>
      <div className={`${card} flex flex-col gap-1`}>
        <span className="text-xs font-bold tracking-wide text-stone-600 uppercase dark:text-stone-400">
          {t("grp.road")}
        </span>
        <span className="font-bold">{trip.title}</span>
        <span className={`tabular font-mono text-sm`}>
          {trip.stops[0]?.label} → {trip.stops.at(-1)?.label}
          {trip.distanceKm !== null && <> · {formatKm(trip.distanceKm * 1000)}</>}
          {trip.durationMin !== null && <> · {formatDuration(trip.durationMin)}</>}
        </span>
        {club && <span className={`text-sm ${muted}`}>{t("grp.ofClub", { club: club.name })}</span>}
      </div>
      <label className={label}>
        {t("grp.name")}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={RIDE_TITLE_MAX}
          required
          className={field}
        />
      </label>
      <label className={label}>
        {t("grp.leaving")}
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          required
          className={field}
        />
      </label>
      <label className={label}>
        {t("grp.meetingIn")}
        <input
          value={meetLabel}
          onChange={(e) => setMeetLabel(e.target.value)}
          maxLength={60}
          required
          className={field}
          placeholder={t("grp.meetPlaceholder")}
        />
      </label>
      <label className={label}>
        {t("grp.exactPoint")}
        <input
          value={meetNote}
          onChange={(e) => setMeetNote(e.target.value)}
          maxLength={200}
          className={field}
          placeholder={t("grp.exactPlaceholder")}
        />
      </label>
      <label className="-mt-3 inline-flex min-h-11 items-center gap-2 text-sm md:min-h-0">
        <input
          type="checkbox"
          checked={meetAtStart}
          onChange={(e) => setMeetAtStart(e.target.checked)}
          className="h-5 w-5"
        />
        {t("grp.pinStart")}
      </label>
      <label className={label}>
        {t("grp.seatsFor")}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={RIDE_SEATS_MAX}
          value={seats}
          onChange={(e) =>
            setSeats(Math.max(1, Math.min(RIDE_SEATS_MAX, Number(e.target.value) || 1)))
          }
          className={`${field} tabular max-w-32 font-mono`}
        />
        <span className={hint}>{t("grp.pillionHint")}</span>
      </label>
      <Chips
        legend={t("club.whoRides")}
        options={COMMUNITY_VEHICLES}
        labelOf={(v) => t(`club.vehicle.${v}`)}
        value={vehicle}
        onChange={setVehicle}
      />
      <Chips
        legend={t("grp.paceLabel")}
        options={RIDE_PACES}
        labelOf={(p) => t(`grp.pace.${p}`)}
        value={pace}
        onChange={setPace}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-bold">{t("grp.needsLegend")}</legend>
        <div className="flex flex-wrap gap-2">
          {RIDE_NEEDS.map((n) => {
            const on = needs.includes(n);
            return (
              <button
                key={n}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setNeeds((list) => (on ? list.filter((x) => x !== n) : [...list, n]))
                }
                className={`${chip} ${on ? chipOn : chipOff}`}
              >
                {t(`grp.need.${n}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Chips
        legend={t("grp.whoSees")}
        options={club ? RIDE_VISIBILITIES : RIDE_VISIBILITIES.filter((v) => v !== "club")}
        labelOf={(v) => t(`grp.vis.${v}`)}
        value={visibility}
        onChange={setVisibility}
      />
      <Chips
        legend={t("club.joining")}
        options={RIDE_JOIN_POLICIES}
        labelOf={(p) => t(`grp.join.${p}`)}
        value={joinPolicy}
        onChange={setJoinPolicy}
      />
      <label className={label}>
        {t("grp.aboutLabel")}
        <textarea
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          maxLength={RIDE_ABOUT_MAX}
          rows={4}
          className={`${field} py-2`}
          placeholder={t("grp.aboutPlaceholder")}
        />
      </label>
      <label className={label}>
        {t("club.whatsapp")}
        <input
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          inputMode="url"
          placeholder="https://chat.whatsapp.com/…"
          className={field}
        />
        <span className={hint}>{t("grp.whatsappHint")}</span>
      </label>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${primaryButton} self-start`}>
        {busy ? t("grp.putting") : t("grp.putUp")}
      </button>
    </form>
  );
}
