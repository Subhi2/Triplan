"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import type { PowPayload } from "@/components/posts/postClient";
import { ShareButtons } from "@/components/site/ShareButtons";
import { AddToCalendar } from "@/components/ui/AddToCalendar";
import { canActOnRideMember, canRide, type RideSeat } from "@/lib/community/roles";
import {
  JOIN_NOTE_MAX,
  RIDE_JOIN_POLICIES,
  RIDE_SEATS_MAX,
  type RideMemberAction,
} from "@/lib/community/schemas";
import { rideApprovedText, rideInviteText, rideJoinedText } from "@/lib/community/shareText";
import type { GroupRidePublic, GroupRideView, RideMemberRow } from "@/lib/community/views";
import { siteUrl, whatsAppUrl } from "@/lib/site";
import { trackEvent } from "@/lib/track";
import { GroupRideCheck } from "./GroupRideCheck";
import { RidePublicInfo } from "./RidePublicInfo";
import { NicknamePrompt, useRider } from "./RiderGate";
import { communityFetch, startProofOfWork } from "./riderSession";
import { fillParts } from "@/components/i18n/fillParts";
import {
  card,
  chip,
  chipOff,
  chipOn,
  dangerButton,
  errorText,
  field,
  label,
  linkButton,
  muted,
  primaryButton,
  secondaryButton,
  softButton,
} from "./ui";

/** The buttons a host or co-host gets on one rider or request. */
function riderActions(me: RideSeat | null, m: RideMemberRow, self: boolean): RideMemberAction[] {
  if (!canActOnRideMember(me, m, self)) return [];
  if (m.status === "pending") return ["approve", "waitlist", "decline"];
  if (m.status === "waitlist") return ["approve", "decline"];
  const roles: RideMemberAction[] = canRide(me, "set_cohosts")
    ? [m.role === "cohost" ? "make_rider" : "make_cohost"]
    : [];
  return [...roles, "remove"];
}

function RiderList({
  title,
  rows,
  seat,
  myId,
  busy,
  onAct,
  ride,
}: {
  title: string;
  rows: RideMemberRow[];
  seat: RideSeat | null;
  myId: string | null;
  busy: boolean;
  onAct: (m: RideMemberRow, a: RideMemberAction) => void;
  ride: GroupRidePublic;
}) {
  const t = useT();
  if (rows.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-bold">
        {title} <span className="tabular font-mono text-sm font-normal">{rows.length}</span>
      </h2>
      <ul className="flex flex-col divide-y divide-stone-200 dark:divide-stone-700">
        {rows.map((m) => {
          const actions = riderActions(seat, m, m.riderId === myId);
          return (
            <li
              key={m.riderId}
              data-rider={m.nickname}
              data-status={m.status}
              className="flex flex-col gap-2 py-2"
            >
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">{m.nickname}</span>
                {m.role !== "rider" && (
                  <span className="text-brand-dark text-xs font-bold uppercase dark:text-teal-300">
                    {t(`grp.role.${m.role}`)}
                  </span>
                )}
                {m.pillion && <span className={`text-xs ${muted}`}>{t("grp.pillion")}</span>}
                {m.status !== "approved" && (
                  <span className={`text-xs ${muted}`}>{t(`grp.status.${m.status}`)}</span>
                )}
                {m.riderId === myId && <span className={`text-xs ${muted}`}>{t("club.you")}</span>}
              </div>
              {m.note && <p className={`text-sm ${muted}`}>“{m.note}”</p>}
              {actions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {actions.map((a) => (
                    <button
                      key={a}
                      type="button"
                      disabled={busy}
                      onClick={() => onAct(m, a)}
                      className={
                        a === "approve"
                          ? softButton
                          : a === "remove" || a === "decline"
                            ? dangerButton
                            : secondaryButton
                      }
                    >
                      {t(`grp.act.${a}`)}
                    </button>
                  ))}
                  {m.status === "approved" && m.role === "rider" && (
                    <a
                      href={whatsAppUrl(rideApprovedText(ride, m.nickname), window.location.href)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkButton}
                    >
                      {t("grp.tellThem")}
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The host's changes: seats, joining, time and the ride being called off. */
function HostSettings({
  ride,
  canCancel,
  busy,
  onSave,
}: {
  ride: GroupRidePublic;
  canCancel: boolean;
  busy: boolean;
  onSave: (update: Record<string, unknown>) => void;
}) {
  const t = useT();
  const [seats, setSeats] = useState(ride.seats);
  const [joinPolicy, setJoinPolicy] = useState(ride.joinPolicy);
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-bold">{t("grp.seatsJoining")}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className={label}>
          {t("grp.seats")}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={RIDE_SEATS_MAX}
            value={seats}
            onChange={(e) =>
              setSeats(Math.max(1, Math.min(RIDE_SEATS_MAX, Number(e.target.value) || 1)))
            }
            className={`${field} tabular w-28 font-mono`}
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("club.joining")}>
          {RIDE_JOIN_POLICIES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={joinPolicy === p}
              onClick={() => setJoinPolicy(p)}
              className={`${chip} ${joinPolicy === p ? chipOn : chipOff}`}
            >
              {t(`grp.join.${p}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy || (seats === ride.seats && joinPolicy === ride.joinPolicy)}
          onClick={() => onSave({ seats, joinPolicy })}
          className={secondaryButton}
        >
          {t("grp.save")}
        </button>
      </div>
      {canCancel && ride.state !== "past" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const off = ride.state !== "cancelled";
            if (!off || window.confirm(t("grp.callOffConfirm"))) onSave({ cancelled: off });
          }}
          className={`${ride.state === "cancelled" ? secondaryButton : dangerButton} self-start`}
        >
          {ride.state === "cancelled" ? t("grp.putBack") : t("grp.callOff")}
        </button>
      )}
    </div>
  );
}

/**
 * A group ride's page for this viewer (docs/02, "Community (G6)"): ask to join, the meeting point,
 * WhatsApp group and ride-together room once in, and for the host and co-hosts the requests and
 * riders. `initial` is the public part the server rendered (null for a members-only ride).
 */
export function GroupRideDetail({ id, initial }: { id: string; initial: GroupRidePublic | null }) {
  const t = useT();
  const { me, loading } = useRider();
  const [view, setView] = useState<GroupRideView | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [pillion, setPillion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const pow = useRef<Promise<PowPayload> | null>(null);

  const reload = useCallback(async () => {
    try {
      setView(await communityFetch<GroupRideView>(`/api/group-rides/${id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("grp.loadOneFailed"));
    }
  }, [id, t]);

  useEffect(() => {
    if (!loading) void reload();
  }, [loading, me, reload]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
    } catch (err) {
      pow.current = null;
      setError(err instanceof Error ? err.message : t("club.failed"));
    } finally {
      setBusy(false);
    }
  }

  const ride = view?.ride ?? initial;
  const seat = view?.me?.seat ?? null;
  const live = seat && ["pending", "approved", "waitlist"].includes(seat.status) ? seat : null;
  const isHost = canRide(seat, "manage_riders");

  if (!ride) {
    // A members-only ride, before or without membership.
    return (
      <section className={`${card} flex flex-col gap-2`}>
        <h1 className="font-display text-2xl font-bold">{t("grp.membersOnly")}</h1>
        {loading || !view ? (
          <p className={muted}>{t("club.loading")}</p>
        ) : (
          <p className={muted}>
            {fillParts(t("grp.membersOnlyText"), {
              club: view.club ? (
                <Link href={`/clubs/${view.club.slug}`} className="font-bold underline">
                  {view.club.name}
                </Link>
              ) : (
                t("grp.itsClub")
              ),
            })}
          </p>
        )}
      </section>
    );
  }

  const send = () =>
    run(async () => {
      pow.current ??= startProofOfWork();
      const proof = await pow.current;
      pow.current = null;
      const { status } = await communityFetch<{ status: string }>(
        `/api/group-rides/${id}/requests`,
        {
          method: "POST",
          body: { request: { note, pillion }, pow: proof },
        },
      );
      trackEvent("ride_requested");
      setAsking(false);
      setNotice(
        status === "approved"
          ? t("grp.inNotice")
          : status === "waitlist"
            ? t("grp.waitlistNotice")
            : t("grp.sentNotice"),
      );
    });

  const act = (m: RideMemberRow, action: RideMemberAction) => {
    if (action === "remove" && !window.confirm(t("grp.removeConfirm", { name: m.nickname })))
      return;
    void run(() =>
      communityFetch(`/api/group-rides/${id}/requests/${m.riderId}`, {
        method: "POST",
        body: { action },
      }),
    );
  };

  const open = ride.state === "open" || ride.state === "full";
  const priv = view?.private;

  return (
    <div className="flex flex-col gap-6">
      <RidePublicInfo ride={ride} />

      <section aria-label={t("grp.yourPlace")} className={`${card} flex flex-col gap-3`}>
        {loading || !view ? (
          <p className={muted}>{t("club.loading")}</p>
        ) : seat?.role === "host" ? (
          <p className="font-bold">{t("grp.hosting")}</p>
        ) : seat?.status === "removed" ? (
          <p className={muted}>{t("grp.removed")}</p>
        ) : live ? (
          <>
            <p className="font-bold">
              {live.status === "approved"
                ? live.role === "cohost"
                  ? t("grp.inCohost")
                  : t("grp.youreIn")
                : live.status === "waitlist"
                  ? t("grp.onWaitlist")
                  : t("grp.asked")}
            </p>
            {open && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      live.status === "approved" ? t("grp.leaveConfirm") : t("grp.takeBackConfirm"),
                    )
                  ) {
                    void run(() =>
                      communityFetch(`/api/group-rides/${id}/requests`, { method: "DELETE" }),
                    );
                  }
                }}
                className={`${secondaryButton} self-start`}
              >
                {live.status === "approved" ? t("grp.leave") : t("club.takeBack")}
              </button>
            )}
          </>
        ) : !open ? (
          <p className={muted}>
            {ride.state === "cancelled" ? t("grp.calledOff") : t("grp.started")}
          </p>
        ) : !asking ? (
          <>
            {seat?.status === "declined" && <p className={muted}>{t("grp.saidNo")}</p>}
            <button
              type="button"
              onClick={() => {
                setAsking(true);
                if (me) pow.current ??= startProofOfWork();
              }}
              className={`${primaryButton} self-start`}
            >
              {ride.joinPolicy === "open" && ride.state === "open"
                ? t("grp.joinRide")
                : ride.state === "full"
                  ? t("grp.joinWaitlist")
                  : t("club.ask")}
            </button>
          </>
        ) : !me ? (
          <NicknamePrompt
            why={t("grp.whyRide")}
            onReady={() => (pow.current ??= startProofOfWork())}
            onCancel={() => setAsking(false)}
          />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex flex-col gap-3"
          >
            <label className={label}>
              {t("grp.noteLabel")}
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={JOIN_NOTE_MAX}
                rows={2}
                className={`${field} py-2`}
                placeholder={t("grp.notePlaceholder")}
              />
            </label>
            {ride.needs.includes("pillion_ok") && (
              <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={pillion}
                  onChange={(e) => setPillion(e.target.checked)}
                  className="h-5 w-5"
                />
                {t("grp.pillionCheck")}
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? t("club.sending") : t("grp.send")}
              </button>
              <button type="button" onClick={() => setAsking(false)} className={secondaryButton}>
                {t("club.cancel")}
              </button>
            </div>
          </form>
        )}
        {notice && (
          <p role="status" className="text-brand-dark text-sm font-bold dark:text-teal-300">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
      </section>

      {/* The road checked for the ride's own day and time, while the ride is still to come. */}
      {open && <GroupRideCheck tripId={ride.tripId} startsAt={ride.startsAt} />}

      {/* The exact meeting point goes in only for riders the host let in (G10). */}
      {open && (
        <AddToCalendar
          className={`${secondaryButton} self-start`}
          event={{
            uid: `group-ride-${id}@triplan`,
            title: ride.title,
            start: new Date(ride.startsAt),
            end: new Date(
              new Date(ride.startsAt).getTime() + ((ride.durationMin ?? 120) + 60) * 60_000,
            ),
            location: priv
              ? `${priv.meetNote || ride.meetLabel}${
                  priv.meetPoint
                    ? ` (${priv.meetPoint[1].toFixed(5)}, ${priv.meetPoint[0].toFixed(5)})`
                    : ""
                }`
              : ride.meetLabel,
            description: t("grp.calDesc", { from: ride.from, to: ride.to, host: ride.host }),
            url: `${siteUrl()}/group-rides/${id}`,
          }}
        />
      )}

      {/* After the ride (G11): its trip asks for reviews of the stops. */}
      {priv && ride.state === "past" && (
        <Link href={`/trips/${ride.tripId}`} className={`${secondaryButton} self-start`}>
          {t("grp.review")}
        </Link>
      )}

      {priv && (
        <section aria-label={t("grp.forRiders")} className={`${card} flex flex-col gap-3`}>
          <h2 className="font-display text-xl font-bold">{t("grp.forRiders")}</h2>
          <p>
            <span className="font-bold">{t("grp.meetingPoint")}</span>{" "}
            {priv.meetNote || ride.meetLabel}
            {priv.meetPoint && (
              <>
                {" · "}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${priv.meetPoint[1]},${priv.meetPoint[0]}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkButton}
                >
                  {t("grp.openPin")}
                </a>
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {priv.whatsappUrl && (
              <a
                href={priv.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={softButton}
              >
                {t("grp.openWhatsApp")}
              </a>
            )}
            <a href={priv.roomPath} target="_blank" rel="noopener" className={secondaryButton}>
              {t("grp.rideTogether")}
            </a>
            {seat?.role !== "host" && (
              <a
                href={whatsAppUrl(rideJoinedText(ride), window.location.href)}
                target="_blank"
                rel="noopener noreferrer"
                className={linkButton}
              >
                {t("grp.tellFamily")}
              </a>
            )}
          </div>
          <p className={`text-xs ${muted}`}>{t("grp.togetherNote")}</p>
          <RiderList
            title={t("grp.ridingTitle")}
            rows={priv.riders}
            seat={seat}
            myId={me?.id ?? null}
            busy={busy}
            onAct={act}
            ride={ride}
          />
        </section>
      )}

      {isHost && view && (
        <section aria-label={t("grp.run")} className={`${card} flex flex-col gap-4`}>
          <h2 className="font-display text-xl font-bold">{t("grp.run")}</h2>
          <div className="flex flex-col gap-1">
            <p className="text-sm">{t("grp.invite")}</p>
            <ShareButtons
              title={ride.title}
              text={rideInviteText(ride)}
              path={`/group-rides/${id}`}
              linkClassName={linkButton}
              onNotice={setNotice}
            />
          </div>
          <RiderList
            title={t("club.askingTitle")}
            rows={(view.requests ?? []).filter((r) => r.status === "pending")}
            seat={seat}
            myId={me?.id ?? null}
            busy={busy}
            onAct={act}
            ride={ride}
          />
          <RiderList
            title={t("grp.waitlistTitle")}
            rows={(view.requests ?? []).filter((r) => r.status === "waitlist")}
            seat={seat}
            myId={me?.id ?? null}
            busy={busy}
            onAct={act}
            ride={ride}
          />
          {(view.requests ?? []).length === 0 && (
            <p className={`text-sm ${muted}`}>{t("club.noRequests")}</p>
          )}
          <HostSettings
            key={`${ride.seats}-${ride.joinPolicy}`}
            ride={ride}
            canCancel={canRide(seat, "cancel")}
            busy={busy}
            onSave={(update) =>
              void run(() =>
                communityFetch(`/api/group-rides/${id}`, { method: "PATCH", body: { update } }),
              )
            }
          />
        </section>
      )}
    </div>
  );
}
