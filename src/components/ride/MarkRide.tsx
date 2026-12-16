"use client";

import Link from "next/link";
import { useState } from "react";
import { NicknamePrompt, RiderProvider } from "@/components/community/RiderGate";
import { useT } from "@/components/i18n/LangProvider";
import { useRideMarks } from "@/components/community/useRideMarks";
import {
  card,
  errorText,
  field,
  label,
  muted,
  primaryButton,
  secondaryButton,
  softButton,
} from "@/components/community/ui";
import { RIDE_MARK_NOTE_MAX } from "@/lib/community/schemas";

/**
 * "Want to ride" and "I've ridden it" on a famous ride: the rider's own bucket list. Needs a rider
 * account (a nickname on this device); the first tap asks for the nickname.
 */
export function MarkRide({ rideSlug }: { rideSlug: string }) {
  return (
    <RiderProvider>
      <MarkRideBody rideSlug={rideSlug} />
    </RiderProvider>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function MarkRideBody({ rideSlug }: { rideSlug: string }) {
  const t = useT();
  const { me, marks, loading, save, remove } = useRideMarks();
  const mark = marks[rideSlug];
  const [asking, setAsking] = useState<null | "pending" | "done">(null);
  const [editing, setEditing] = useState(false);
  const [doneOn, setDoneOn] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await job();
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("rides.saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  const choose = (status: "pending" | "done") => {
    if (!me) return setAsking(status);
    if (status === "pending") return void run(() => save({ rideSlug, status }));
    setDoneOn(today());
    setNote("");
    setEditing(true);
  };

  if (asking && !me) {
    return (
      <section aria-label={t("rides.yourList")} className={`${card} flex flex-col gap-2`}>
        <NicknamePrompt
          why={t("rides.why")}
          onCancel={() => setAsking(null)}
          onReady={() => {
            // The rider exists now; carry on with what they tapped.
            const status = asking;
            setAsking(null);
            if (status === "pending") void run(() => save({ rideSlug, status }));
            else {
              setDoneOn(today());
              setNote("");
              setEditing(true);
            }
          }}
        />
      </section>
    );
  }

  if (editing) {
    return (
      <form
        aria-label={t("rides.markDoneForm")}
        className={`${card} flex flex-col gap-3`}
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => save({ rideSlug, status: "done", doneOn: doneOn || null, note }));
        }}
      >
        <label className={label}>
          {t("rides.whenRode")}
          <input
            type="date"
            value={doneOn}
            max={today()}
            onChange={(e) => setDoneOn(e.target.value)}
            className={field}
          />
        </label>
        <label className={label}>
          {t("rides.note")}
          <textarea
            value={note}
            maxLength={RIDE_MARK_NOTE_MAX}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            className={`${field} py-2`}
          />
        </label>
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? t("save.saving") : t("rides.saveDone")}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={secondaryButton}>
            {t("rides.cancel")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <section aria-label={t("rides.yourList")} className={`${card} flex flex-col gap-3`}>
      {loading ? (
        <p className={muted}>{t("rides.loadingList")}</p>
      ) : mark?.status === "done" ? (
        <>
          <p className="font-bold">
            <span aria-hidden>✓ </span>
            {t("rides.rodeThis")}
            {mark.doneOn && <span className="tabular font-mono"> · {mark.doneOn}</span>}
          </p>
          {mark.note && <p className="text-sm">{mark.note}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setDoneOn(mark.doneOn ?? today());
                setNote(mark.note);
                setEditing(true);
              }}
              className={secondaryButton}
            >
              {t("rides.edit")}
            </button>
            <a
              href={`/og/done?ride=${rideSlug}${mark.doneOn ? `&on=${mark.doneOn}` : ""}`}
              target="_blank"
              rel="noopener"
              className={secondaryButton}
            >
              {t("rides.shareCard")}
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => remove(rideSlug))}
              className={secondaryButton}
            >
              {t("rides.removeFromList")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="font-bold">
            {t(mark?.status === "pending" ? "rides.onList" : "rides.toRemember")}
          </p>
          <div className="flex flex-wrap gap-2">
            {mark?.status !== "pending" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => choose("pending")}
                className={softButton}
              >
                {t("rides.wantToRide")}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => choose("done")}
              className={primaryButton}
            >
              {t("rides.ridden")}
            </button>
            {mark?.status === "pending" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => remove(rideSlug))}
                className={secondaryButton}
              >
                {t("rides.remove")}
              </button>
            )}
          </div>
        </>
      )}
      {error && !editing && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      {me && (
        <Link href="/me" className={`${muted} text-xs underline`}>
          {t("rides.yourRides")}
        </Link>
      )}
    </section>
  );
}
