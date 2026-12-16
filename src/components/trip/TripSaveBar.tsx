"use client";

import { useT } from "@/components/i18n/LangProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShareButtons } from "@/components/site/ShareButtons";
import { communityEnabled } from "@/lib/community/enabled";
import { isSavedPlan, type CreatedTrip, type SavedTrip, type TripPlan } from "@/lib/savedTrip";
import { tripHeadline } from "@/lib/site";
import { trackEvent } from "@/lib/track";
import { rememberTrip, tripToken } from "@/lib/tripTokens";

interface Props {
  /** The saved trip open in the planner, if any. */
  saved: SavedTrip | null;
  /** The trip as the planner shows it now; null until a route is shown. */
  plan: TripPlan | null;
  defaultTitle: string;
  onSaved: (trip: SavedTrip) => void;
}

type Mode = "idle" | "naming" | "renaming";

class NotYoursError extends Error {}

async function send(
  url: string,
  method: "POST" | "PATCH",
  body: object,
  token?: string | null,
): Promise<Partial<CreatedTrip> & { trip: SavedTrip }> {
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<CreatedTrip> & { error?: string };
  const message = data.error ?? `HTTP ${res.status}`;
  if (res.status === 401 || res.status === 403) throw new NotYoursError(message);
  if (!res.ok || !data.trip) throw new Error(message);
  return { ...data, trip: data.trip };
}

const primary =
  "bg-brand hover:bg-brand-dark inline-flex min-h-11 shrink-0 items-center rounded-md px-3 font-medium whitespace-nowrap md:min-h-0 md:py-1 text-white disabled:cursor-not-allowed disabled:opacity-50";
const link =
  "text-brand dark:text-teal-300 inline-flex min-h-11 items-center font-medium hover:underline md:min-h-0 disabled:text-stone-400 disabled:no-underline";

/**
 * Save the trip, rename it, save changes to it or save it as a new trip, and share its link:
 * the phone's share sheet on phones, WhatsApp and "Copy link" elsewhere. An unsaved trip shares
 * the planner link, which holds the whole trip in its query string.
 * No sign-in: the device that saved a trip keeps its edit token and may change it; anyone else
 * with the link can open it and save a copy. Every trip opened here joins this device's list.
 */
export function TripSaveBar({ saved, plan, defaultTitle, onSaved }: Props) {
  const tr = useT();
  const [mode, setMode] = useState<Mode>("idle");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const changed = saved !== null && plan !== null && !isSavedPlan(saved, plan);

  // Whether this device saved the trip (holds its edit token). Read after mounting: the server
  // does not know the browser's storage.
  const [canEdit, setCanEdit] = useState(false);
  useEffect(() => {
    if (!saved) return;
    rememberTrip(saved.id);
    setCanEdit(tripToken(saved.id) !== null);
  }, [saved]);

  async function run(action: () => ReturnType<typeof send>, done: string) {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const { trip, editToken } = await action();
      if (editToken) {
        trackEvent("trip_saved");
        rememberTrip(trip.id, editToken);
        setCanEdit(true);
      }
      onSaved(trip);
      setMode("idle");
      setNotice(done);
    } catch (err) {
      if (err instanceof NotYoursError) setCanEdit(false);
      setError(err instanceof Error ? err.message : tr("save.failed"));
    } finally {
      setBusy(false);
    }
  }

  function startNaming(next: Mode, initial: string) {
    setTitle(initial);
    setError(null);
    setNotice("");
    setMode(next);
  }

  function submitTitle(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    if (mode === "renaming" && saved) {
      void run(
        () => send(`/api/trips/${saved.id}`, "PATCH", { title: t }, tripToken(saved.id)),
        tr("save.renamed"),
      );
    } else if (plan) {
      void run(() => send("/api/trips", "POST", { title: t, ...plan }), tr("save.savedNote"));
    }
  }

  const shareButtons = (
    <ShareButtons
      title={saved?.title ?? defaultTitle}
      text={`${tripHeadline((plan?.stops ?? saved?.stops ?? []).map((s) => s.label))} · ${tr("save.placesAlong")}`}
      // Before saving (or with changes), the planner link, which holds the whole trip.
      path={saved && !changed ? `/trips/${saved.id}` : undefined}
      linkClassName={link}
      onNotice={setNotice}
    />
  );

  return (
    <section
      aria-label={tr("save.savedTrip")}
      className="space-y-2 rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-700"
    >
      {mode !== "idle" ? (
        <form onSubmit={submitTitle} className="flex flex-wrap items-center gap-2">
          <input
            aria-label={tr("save.tripName")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            autoFocus
            className="min-h-11 min-w-40 flex-1 rounded-md border border-stone-300 bg-white px-2 text-base md:min-h-0 md:py-1 md:text-sm dark:border-stone-700 dark:bg-stone-900"
          />
          <button type="submit" disabled={busy || !title.trim()} className={primary}>
            {busy ? tr("save.saving") : mode === "renaming" ? tr("save.rename") : tr("save.save")}
          </button>
          <button type="button" onClick={() => setMode("idle")} className={link}>
            {tr("near.cancel")}
          </button>
          {mode === "naming" && (
            <p className="w-full text-xs text-stone-600 dark:text-stone-400">
              {tr("save.anyoneNote")}
            </p>
          )}
        </form>
      ) : saved ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="min-w-0">
              <span className="text-stone-600 dark:text-stone-400">
                {tr("save.savedTripLabel")}{" "}
              </span>
              <span className="font-semibold">{saved.title}</span>
            </p>
            <div className="flex gap-3">
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => startNaming("renaming", saved.title)}
                  className={link}
                >
                  {tr("save.rename")}
                </button>
              ) : (
                !changed && (
                  <button
                    type="button"
                    onClick={() => startNaming("naming", saved.title)}
                    className={link}
                  >
                    {tr("save.copy")}
                  </button>
                )
              )}
              {shareButtons}
              {communityEnabled && !changed && (
                <Link href={`/group-rides/new?trip=${saved.id}`} className={link}>
                  {tr("save.host")}
                </Link>
              )}
            </div>
          </div>
          {changed && !canEdit && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-amber-800 dark:text-amber-400">{tr("save.otherDevice")}</span>
              <button
                type="button"
                onClick={() => startNaming("naming", saved.title)}
                className={primary}
              >
                {tr("save.asMine")}
              </button>
            </div>
          )}
          {changed && canEdit && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-amber-800 dark:text-amber-400">{tr("save.notSaved")}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => send(`/api/trips/${saved.id}`, "PATCH", { plan }, tripToken(saved.id)),
                    tr("save.changesSaved"),
                  )
                }
                className={primary}
              >
                {busy ? tr("save.saving") : tr("save.saveChanges")}
              </button>
              <button
                type="button"
                onClick={() => startNaming("naming", saved.title)}
                className={link}
              >
                {tr("save.asNew")}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-stone-600 dark:text-stone-400">{tr("save.keep")}</span>
          {/* Wraps where the words are long (Tamil, Malayalam) rather than widening the column. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {plan && shareButtons}
            <button
              type="button"
              disabled={!plan}
              onClick={() => startNaming("naming", defaultTitle)}
              className={primary}
            >
              {tr("save.trip")}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {/* Always rendered: a live region added at the same time as its text is often not read. */}
      <p role="status" className="text-brand dark:text-teal-300">
        {notice}
      </p>
    </section>
  );
}
