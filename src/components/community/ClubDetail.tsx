"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import type { PowPayload } from "@/components/posts/postClient";
import { ShareButtons } from "@/components/site/ShareButtons";
import { canActOnClubMember, canClub, type ClubSeat } from "@/lib/community/roles";
import type { ClubMemberAction } from "@/lib/community/schemas";
import { clubInviteText } from "@/lib/community/shareText";
import type { ClubMemberRow, ClubPublic, ClubView } from "@/lib/community/views";
import { localeOf } from "@/lib/langs";
import { GroupRideCard } from "./Cards";
import { ClubForm } from "./ClubForm";
import { NicknamePrompt, useRider } from "./RiderGate";
import { communityFetch, startProofOfWork } from "./riderSession";
import {
  card,
  dangerButton,
  errorText,
  field,
  hint,
  label,
  linkButton,
  muted,
  primaryButton,
  secondaryButton,
  softButton,
} from "./ui";

/** The buttons an owner or admin gets on one member or request. */
function memberActions(me: ClubSeat | null, m: ClubMemberRow, self: boolean): ClubMemberAction[] {
  if (!canActOnClubMember(me, m, self)) return [];
  if (m.status === "pending") return ["approve", "decline", "block"];
  if (m.status === "blocked") return ["unblock"];
  const roles: ClubMemberAction[] = canClub(me, "set_admins")
    ? m.role === "admin"
      ? ["make_member", "make_owner"]
      : ["make_admin", "make_owner"]
    : [];
  return [...roles, "remove", "block"];
}

function MemberList({
  title,
  rows,
  seat,
  myId,
  busy,
  onAct,
}: {
  title: string;
  rows: ClubMemberRow[];
  seat: ClubSeat | null;
  myId: string | null;
  busy: boolean;
  onAct: (m: ClubMemberRow, a: ClubMemberAction) => void;
}) {
  const t = useT();
  const lang = useLang();
  const since = useMemo(
    () =>
      new Intl.DateTimeFormat(localeOf(lang), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
    [lang],
  );
  if (rows.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-bold">
        {title} <span className="tabular font-mono text-sm font-normal">{rows.length}</span>
      </h2>
      <ul className="flex flex-col divide-y divide-stone-200 dark:divide-stone-700">
        {rows.map((m) => {
          const actions = memberActions(seat, m, m.riderId === myId);
          return (
            <li key={m.riderId} data-member={m.nickname} className="flex flex-col gap-2 py-2">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">{m.nickname}</span>
                {m.status === "active" && m.role !== "member" && (
                  <span className="text-brand-dark text-xs font-bold uppercase dark:text-teal-300">
                    {t(`club.role.${m.role}`)}
                  </span>
                )}
                {m.riderId === myId && <span className={`text-xs ${muted}`}>{t("club.you")}</span>}
                <span className={`text-xs ${muted}`}>
                  {t("club.since", { date: since.format(new Date(m.at)) })}
                </span>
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
                          : a === "block" || a === "remove"
                            ? dangerButton
                            : secondaryButton
                      }
                    >
                      {t(`club.act.${a}`)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A club page's own part for this viewer (docs/02, "Community (G6)"): join or ask to join, the
 * WhatsApp link and members for members, and for owners and admins the requests, roles, invite
 * link and the club's details. Loaded in the browser; the server renders the public header.
 */
export function ClubDetail({ initial, invite }: { initial: ClubPublic; invite: string | null }) {
  const t = useT();
  const { me, loading } = useRider();
  const [view, setView] = useState<ClubView | null>(null);
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const pow = useRef<Promise<PowPayload> | null>(null);
  const slug = initial.slug;

  const reload = useCallback(async () => {
    try {
      setView(await communityFetch<ClubView>(`/api/clubs/${slug}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("club.loadOneFailed"));
    }
  }, [slug, t]);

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

  const join = () =>
    run(async () => {
      pow.current ??= startProofOfWork();
      const proof = await pow.current;
      pow.current = null;
      await communityFetch(`/api/clubs/${slug}/members`, {
        method: "POST",
        body: { note, invite, pow: proof },
      });
      setAsking(false);
    });

  const act = (m: ClubMemberRow, action: ClubMemberAction) => {
    if (
      action === "make_owner" &&
      !window.confirm(t("club.makeOwnerConfirm", { name: m.nickname }))
    )
      return;
    if (action === "block" && !window.confirm(t("club.blockConfirm", { name: m.nickname }))) return;
    void run(() =>
      communityFetch(`/api/clubs/${slug}/members/${m.riderId}`, {
        method: "POST",
        body: { action },
      }),
    );
  };

  const seat = view?.me?.seat ?? null;
  const club = view?.club ?? initial;
  const isMember = seat?.status === "active";
  const canManage = canClub(seat, "manage_members");
  const directJoin = club.joinPolicy === "open" || Boolean(invite);

  function startAsking() {
    setAsking(true);
    pow.current ??= startProofOfWork();
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t("club.membership")} className={`${card} flex flex-col gap-3`}>
        {loading || !view ? (
          <p className={muted}>{t("club.loading")}</p>
        ) : seat?.status === "blocked" ? (
          <p className={muted}>{t("club.cantJoin")}</p>
        ) : seat?.status === "pending" ? (
          <>
            <p className="font-bold">{t("club.asked")}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(() => communityFetch(`/api/clubs/${slug}/members`, { method: "DELETE" }))
              }
              className={`${secondaryButton} self-start`}
            >
              {t("club.takeBack")}
            </button>
          </>
        ) : isMember ? (
          <>
            <p className="font-bold">
              {seat.role === "member"
                ? t("club.youreMember")
                : seat.role === "owner"
                  ? t("club.youreOwner")
                  : t("club.youreAdmin")}
            </p>
            {view.whatsappUrl && (
              <a
                href={view.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${softButton} self-start`}
              >
                {t("club.openWhatsApp")}
              </a>
            )}
            <div className="flex flex-wrap gap-2">
              {canClub(seat, "host_ride") && (
                <Link href={`/group-rides/new?club=${slug}`} className={primaryButton}>
                  {t("club.hostRide")}
                </Link>
              )}
              {seat.role !== "owner" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(t("club.leaveConfirm"))) {
                      void run(() =>
                        communityFetch(`/api/clubs/${slug}/members`, { method: "DELETE" }),
                      );
                    }
                  }}
                  className={secondaryButton}
                >
                  {t("club.leave")}
                </button>
              )}
            </div>
          </>
        ) : club.joinPolicy === "invite" && !invite ? (
          <p className={muted}>{t("club.inviteOnly")}</p>
        ) : !me ? (
          asking ? (
            <NicknamePrompt
              why={t("club.whyJoin")}
              onReady={() => {}}
              onCancel={() => setAsking(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className={`${primaryButton} self-start`}
            >
              {directJoin ? t("club.joinClub") : t("club.ask")}
            </button>
          )
        ) : asking ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void join();
            }}
            className="flex flex-col gap-2"
          >
            {!directJoin && (
              <label className={label}>
                {t("club.noteLabel")}
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={300}
                  rows={2}
                  className={`${field} py-2`}
                  placeholder={t("club.notePlaceholder")}
                />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy
                  ? t("club.sending")
                  : directJoin
                    ? t("club.joinShort")
                    : t("club.sendRequest")}
              </button>
              <button type="button" onClick={() => setAsking(false)} className={secondaryButton}>
                {t("club.cancel")}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={startAsking} className={`${primaryButton} self-start`}>
            {directJoin ? t("club.joinClub") : t("club.ask")}
          </button>
        )}
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
      </section>

      <section aria-label={t("club.coming")} className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold">{t("club.coming")}</h2>
        {(view?.rides ?? []).length === 0 ? (
          <p className={muted}>{t("club.noRides")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {view!.rides!.map((r) => (
              <li key={r.id}>
                <GroupRideCard ride={r} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && view && (
        <section aria-label={t("club.run")} className={`${card} flex flex-col gap-4`}>
          <h2 className="font-display text-xl font-bold">{t("club.run")}</h2>
          <MemberList
            title={t("club.askingTitle")}
            rows={view.requests ?? []}
            seat={seat}
            myId={me?.id ?? null}
            busy={busy}
            onAct={act}
          />
          {(view.requests ?? []).length === 0 && (
            <p className={`text-sm ${muted}`}>{t("club.noRequests")}</p>
          )}
          <div className="flex flex-col gap-2">
            <h3 className="font-bold">{t("club.inviteLink")}</h3>
            <p className={`text-sm ${muted}`}>
              {t("club.inviteHelp")}
              {view.hasInvite && !inviteLink && ` ${t("club.inviteSet")}`}
            </p>
            {inviteLink ? (
              <div className="flex flex-col gap-1">
                <input
                  readOnly
                  value={inviteLink}
                  aria-label={t("club.inviteLink")}
                  className={field}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <span className={hint}>{t("club.shownOnce")}</span>
                <ShareButtons
                  title={club.name}
                  text={clubInviteText(club.name)}
                  path={inviteLink.replace(window.location.origin, "")}
                  linkClassName={linkButton}
                />
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const { token } = await communityFetch<{ token: string }>(
                      `/api/clubs/${slug}/invite`,
                      { method: "POST" },
                    );
                    setInviteLink(`${window.location.origin}/clubs/${slug}?invite=${token}`);
                  })
                }
                className={`${secondaryButton} self-start`}
              >
                {view.hasInvite ? t("club.newInvite") : t("club.makeInvite")}
              </button>
            )}
          </div>
          {editing ? (
            <ClubForm
              slug={slug}
              initial={{ ...club, whatsappUrl: view.whatsappUrl ?? null }}
              onSaved={() => {
                setEditing(false);
                window.location.reload();
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditing(true)} className={secondaryButton}>
                {t("club.edit")}
              </button>
              {canClub(seat, "delete") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(t("club.deleteConfirm", { name: club.name }))) {
                      void run(async () => {
                        await communityFetch(`/api/clubs/${slug}`, { method: "DELETE" });
                        window.location.assign("/clubs");
                      });
                    }
                  }}
                  className={dangerButton}
                >
                  {t("club.delete")}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {view?.members && (
        <MemberList
          title={t("club.membersTitle")}
          rows={view.members}
          seat={seat}
          myId={me?.id ?? null}
          busy={busy}
          onAct={act}
        />
      )}
      {canManage && view?.blocked && (
        <MemberList
          title={t("club.blockedTitle")}
          rows={view.blocked}
          seat={seat}
          myId={me?.id ?? null}
          busy={busy}
          onAct={act}
        />
      )}
    </div>
  );
}
