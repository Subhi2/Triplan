"use client";

import { useT } from "@/components/i18n/LangProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import type { BadgeRide } from "@/lib/badges";
import { COMMUNITY_LOCAL_AUTH } from "@/lib/community/enabled";
import { NICKNAME_MAX, nicknameSchema } from "@/lib/community/schemas";
import type { MeOverview } from "@/lib/community/views";
import { ClubCard, GroupRideCard } from "./Cards";
import { MyRides } from "./MyRides";
import { PushToggle } from "./PushToggle";
import { RideProgress } from "./RideProgress";
import { NicknamePrompt, useRider } from "./RiderGate";
import {
  communityFetch,
  keepWithEmail,
  markUpdatesSeen,
  sendSignInLink,
  signOut,
} from "./riderSession";
import {
  card,
  dangerButton,
  errorText,
  field,
  hint,
  label,
  muted,
  primaryButton,
  secondaryButton,
} from "./ui";

function EmailForm({
  title,
  help,
  button,
  onSend,
}: {
  title: string;
  help: string;
  button: string;
  onSend: (email: string) => Promise<void>;
}) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | { error: string }>("idle");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = z.email().safeParse(email.trim());
        if (!parsed.success) return setState({ error: t("me.typeEmail") });
        setState("sending");
        try {
          await onSend(parsed.data);
          setState("sent");
        } catch (err) {
          setState({ error: err instanceof Error ? err.message : t("me.sendFailed") });
        }
      }}
      className="flex flex-col gap-2"
    >
      <label className={label}>
        {title}
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={field}
        />
        <span className={hint}>{help}</span>
      </label>
      <button
        type="submit"
        disabled={state === "sending"}
        className={`${secondaryButton} self-start`}
      >
        {state === "sending" ? t("me.sending") : button}
      </button>
      {state === "sent" && (
        <p role="status" className="text-brand-dark text-sm font-bold dark:text-teal-300">
          {t("me.checkEmail")}
        </p>
      )}
      {typeof state === "object" && (
        <p role="alert" className={errorText}>
          {state.error}
        </p>
      )}
    </form>
  );
}

/**
 * "Me" (docs/02, "Community (G6)"): the rider's nickname, their clubs and rides, keeping the device
 * account with an email (or signing in to a kept one), and deleting it.
 */
export function MePanel({
  linkFailed,
  badgeRides = [],
}: {
  linkFailed: boolean;
  badgeRides?: BadgeRide[];
}) {
  const t = useT();
  const { me, loading, setMe } = useRider();
  const [overview, setOverview] = useState<MeOverview | null>(null);
  const [rename, setRename] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    markUpdatesSeen();
    communityFetch<MeOverview>("/api/me")
      .then(setOverview)
      .catch((err) => setError(err instanceof Error ? err.message : t("me.loadFailed")));
  }, [me, t]);

  if (loading) return <p className={muted}>{t("me.loading")}</p>;

  if (!me) {
    return (
      <div className="flex flex-col gap-6">
        {linkFailed && (
          <p role="alert" className={errorText}>
            {t("me.linkFailed")}
          </p>
        )}
        <section className={`${card} flex flex-col gap-3`}>
          <h2 className="font-display text-xl font-bold">{t("me.rideWithOthers")}</h2>
          <p className={muted}>{t("me.pickNickname")}</p>
          <NicknamePrompt why="" onReady={() => {}} />
        </section>
        {!COMMUNITY_LOCAL_AUTH && (
          <section className={`${card} flex flex-col gap-3`}>
            <EmailForm
              title={t("me.signInTitle")}
              help={t("me.signInHelp")}
              button={t("me.sendSignIn")}
              onSend={sendSignInLink}
            />
          </section>
        )}
      </div>
    );
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const parsed = nicknameSchema.safeParse(rename);
    if (!parsed.success) return setError(t("me.nicknameRule"));
    setBusy(true);
    try {
      const { me: next } = await communityFetch<{ me: typeof me }>("/api/me", {
        method: "POST",
        body: { nickname: parsed.data },
      });
      setMe(next);
      setRename("");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("me.saveNameFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm(t("me.deleteConfirm"))) return;
    setBusy(true);
    try {
      await communityFetch("/api/me", { method: "DELETE" });
      await signOut();
      setMe(null);
      setOverview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("me.deleteFailed"));
    } finally {
      setBusy(false);
    }
  }

  const hosting = overview?.rides.filter((r) => r.role !== "rider") ?? [];
  const joined = overview?.rides.filter((r) => r.role === "rider") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t("me.yourNickname")} className={`${card} flex flex-col gap-3`}>
        <p>
          {t("me.ridingAs")} <span className="font-display text-xl font-bold">{me.nickname}</span>
        </p>
        <form onSubmit={saveName} className="flex flex-wrap items-end gap-2">
          <label className={`${label} min-w-48 flex-1`}>
            {t("me.newNickname")}
            <input
              value={rename}
              onChange={(e) => setRename(e.target.value)}
              maxLength={NICKNAME_MAX}
              className={field}
            />
          </label>
          <button type="submit" disabled={busy || !rename.trim()} className={secondaryButton}>
            {t("me.change")}
          </button>
        </form>
      </section>

      <RideProgress rides={badgeRides} />
      <MyRides />
      <PushToggle />

      <section aria-label={t("me.hosting")} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">{t("me.hosting")}</h2>
          <Link href="/group-rides/new" className={primaryButton}>
            {t("me.hostRide")}
          </Link>
        </div>
        {hosting.length === 0 ? (
          <p className={muted}>{t("me.noneYet")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {hosting.map((r) => (
              <li key={r.id}>
                <GroupRideCard ride={r} seat={{ role: r.role, status: r.status }} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("me.joinedLabel")} className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold">{t("me.joined")}</h2>
        {joined.length === 0 ? (
          <p className={muted}>
            {t("me.noneYet")}{" "}
            <Link href="/group-rides" className="font-bold underline">
              {t("me.findRide")}
            </Link>
            .
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {joined.map((r) => (
              <li key={r.id}>
                <GroupRideCard ride={r} seat={{ role: r.role, status: r.status }} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("me.clubs")} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">{t("me.clubs")}</h2>
          <Link href="/clubs/new" className={secondaryButton}>
            {t("me.startClub")}
          </Link>
        </div>
        {(overview?.clubs ?? []).length === 0 ? (
          <p className={muted}>
            {t("me.noneYet")}{" "}
            <Link href="/clubs" className="font-bold underline">
              {t("me.findClub")}
            </Link>
            .
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {overview!.clubs.map((c) => (
              <li key={c.slug}>
                <ClubCard club={c} seat={{ role: c.role, status: c.status }} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("me.account")} className={`${card} flex flex-col gap-4`}>
        <h2 className="font-display text-xl font-bold">{t("me.account")}</h2>
        {me.isAnonymous && !COMMUNITY_LOCAL_AUTH ? (
          <EmailForm
            title={t("me.keepTitle")}
            help={t("me.keepHelp")}
            button={t("me.sendLink")}
            onSend={keepWithEmail}
          />
        ) : !me.isAnonymous ? (
          <>
            <p className={muted}>{t("me.keptWithEmail")}</p>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                setMe(null);
              }}
              className={`${secondaryButton} self-start`}
            >
              {t("me.signOut")}
            </button>
          </>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={deleteAccount}
          className={`${dangerButton} self-start`}
        >
          {t("me.delete")}
        </button>
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
