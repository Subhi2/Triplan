"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { issueText } from "@/lib/errorText";
import type { PowPayload } from "@/components/posts/postClient";
import type { LngLat } from "@/lib/geo";
import {
  CLUB_ABOUT_MAX,
  CLUB_JOIN_POLICIES,
  CLUB_NAME_MAX,
  clubInputSchema,
  COMMUNITY_VEHICLES,
  type ClubInput,
} from "@/lib/community/schemas";
import type { ClubSummary } from "@/lib/community/views";
import { trackEvent } from "@/lib/track";
import { NicknamePrompt, useRider } from "./RiderGate";
import { communityFetch, startProofOfWork } from "./riderSession";
import { fillParts } from "@/components/i18n/fillParts";
import {
  chip,
  chipOff,
  chipOn,
  errorText,
  field,
  hint,
  label,
  primaryButton,
  secondaryButton,
} from "./ui";

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Start a club, or (with `slug` and `initial`) change one. A new club is live at once, owned by
 * the rider who starts it. The home point is optional: it puts the club in "clubs near me".
 */
export function ClubForm({
  slug,
  initial,
  onSaved,
  onCancel,
}: {
  slug?: string;
  initial?: Partial<ClubInput>;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { me, loading } = useRider();
  const [name, setName] = useState(initial?.name ?? "");
  const [about, setAbout] = useState(initial?.about ?? "");
  const [homeLabel, setHomeLabel] = useState(initial?.homeLabel ?? "");
  const [homePoint, setHomePoint] = useState<LngLat | null>(initial?.homePoint ?? null);
  const [vehicle, setVehicle] = useState<ClubInput["vehicle"]>(initial?.vehicle ?? "any");
  const [joinPolicy, setJoinPolicy] = useState<ClubInput["joinPolicy"]>(
    initial?.joinPolicy ?? "approval",
  );
  const [whatsapp, setWhatsapp] = useState(initial?.whatsappUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pow = useRef<Promise<PowPayload> | null>(null);

  useEffect(() => {
    if (!slug && me) pow.current ??= startProofOfWork();
  }, [slug, me]);

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      (p) => setHomePoint([round3(p.coords.longitude), round3(p.coords.latitude)]),
      () => setError(t("club.noLocationForm")),
      { maximumAge: 600_000, timeout: 15_000 },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = clubInputSchema.safeParse({
      name,
      about,
      homeLabel,
      homePoint,
      vehicle,
      joinPolicy,
      whatsappUrl: whatsapp,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(
        issue?.path[0] === "name"
          ? t("club.nameRule")
          : issue?.path[0] === "homeLabel"
            ? t("club.homeRule")
            : issue
              ? issueText(t, issue.message)
              : t("club.checkForm"),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (slug) {
        await communityFetch(`/api/clubs/${slug}`, {
          method: "PATCH",
          body: { club: parsed.data },
        });
        onSaved?.();
      } else {
        pow.current ??= startProofOfWork();
        const proof = await pow.current;
        pow.current = null;
        const { club } = await communityFetch<{ club: ClubSummary }>("/api/clubs", {
          method: "POST",
          body: { club: parsed.data, pow: proof },
        });
        trackEvent("club_created");
        router.push(`/clubs/${club.slug}`);
      }
    } catch (err) {
      pow.current = null;
      setError(err instanceof Error ? err.message : t("club.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return null;
  if (!me && !slug) return <NicknamePrompt why={t("club.whyOwner")} onReady={() => {}} />;

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-label={slug ? t("club.editLabel") : t("club.newTitle")}
    >
      <label className={label}>
        {t("club.name")}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={CLUB_NAME_MAX}
          required
          className={field}
        />
      </label>
      <div className="flex flex-col gap-1">
        <label className={label}>
          {t("club.ridesFrom")}
          <input
            value={homeLabel}
            onChange={(e) => setHomeLabel(e.target.value)}
            maxLength={60}
            placeholder={t("club.ridesFromPlaceholder")}
            required
            className={field}
          />
        </label>
        {/* Outside the label: a button inside it would join the input's name. */}
        <p className={hint}>
          {homePoint ? (
            <>
              {t("club.shownNear")}{" "}
              <button
                type="button"
                onClick={() => setHomePoint(null)}
                className="inline-flex min-h-11 items-center font-bold underline md:min-h-0"
              >
                {t("club.removeLocation")}
              </button>
            </>
          ) : (
            fillParts(t("club.useLocationHint"), {
              button: (
                <button
                  type="button"
                  onClick={locate}
                  className="inline-flex min-h-11 items-center font-bold underline md:min-h-0"
                >
                  {t("club.useLocation")}
                </button>
              ),
            })
          )}
        </p>
      </div>
      <label className={label}>
        {t("club.about")}
        <textarea
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          maxLength={CLUB_ABOUT_MAX}
          rows={4}
          className={`${field} py-2`}
          placeholder={t("club.aboutPlaceholder")}
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-bold">{t("club.whoRides")}</legend>
        <div className="flex flex-wrap gap-2">
          {COMMUNITY_VEHICLES.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={vehicle === v}
              onClick={() => setVehicle(v)}
              className={`${chip} ${vehicle === v ? chipOn : chipOff}`}
            >
              {t(`club.vehicle.${v}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-bold">{t("club.joining")}</legend>
        <div className="flex flex-wrap gap-2">
          {CLUB_JOIN_POLICIES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={joinPolicy === p}
              onClick={() => setJoinPolicy(p)}
              className={`${chip} ${joinPolicy === p ? chipOn : chipOff}`}
            >
              {t(`club.join.${p}`)}
            </button>
          ))}
        </div>
        <span className={hint}>{t(`club.joinHint.${joinPolicy}`)}</span>
      </fieldset>
      <label className={label}>
        {t("club.whatsapp")}
        <input
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          inputMode="url"
          placeholder="https://chat.whatsapp.com/…"
          className={field}
        />
        <span className={hint}>{t("club.whatsappHint")}</span>
      </label>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? t("club.saving") : slug ? t("club.saveChanges") : t("club.startIt")}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>
            {t("club.cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
