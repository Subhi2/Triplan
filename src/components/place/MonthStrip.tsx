import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import { avoidNow, monthRatings, type MonthRating, type PlaceGuide } from "@/lib/placeDetail";
import { NotKnown } from "./NotKnown";
import { monthLetter, monthLong, monthRanges, monthShort } from "./placeText";

// A bar per month, tallest in the best months, so the good season reads at a glance
// (docs/08-design.md). Colours differ in lightness too, not only in hue.
const RATING_STYLE: Record<
  NonNullable<MonthRating>,
  { label: MessageKey; bar: string; now: MessageKey }
> = {
  best: { label: "pd.best", bar: "h-10 bg-brand", now: "pd.bestNow" },
  ok: { label: "pd.ok", bar: "h-7 bg-brand-soft dark:bg-teal-700", now: "pd.okNow" },
  avoid: { label: "pd.avoid", bar: "h-3 bg-ghat", now: "pd.avoidNow" },
};
const UNKNOWN_BAR = "h-2 bg-stone-200 dark:bg-stone-700";
/** For estimated months: the same scale, said less firmly. */
const ESTIMATED_NOW: Record<NonNullable<MonthRating>, MessageKey> = {
  best: "pd.estBestNow",
  ok: "pd.estOkNow",
  avoid: "pd.estAvoidNow",
};

interface Props {
  guide: Pick<PlaceGuide, "bestMonths" | "okMonths" | "avoidMonths"> | null;
  /** The current month (1–12), outlined. */
  month: number;
  /** The months are estimated (src/lib/guideDefaults.ts): softer words, lighter bars. */
  estimated?: boolean;
  lang?: Lang;
}

const AVOID_REASON = {
  monsoon: "pd.monsoon",
  heat: "pd.heat",
} as const;

/**
 * A warning near the top of the place page in one of its avoid months (G9, A11), so a rider
 * planning for today sees it before the photos. Estimated months say so.
 */
export function AvoidNowNotice({ guide, month, estimated = false, lang = "en" }: Props) {
  const now = avoidNow(guide, month);
  if (!now) return null;
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  return (
    <div
      role="note"
      className="border-ghat/40 bg-ghat/10 text-ghat-dark flex flex-col gap-0.5 rounded-2xl border px-4 py-3 text-sm dark:border-orange-400/40 dark:bg-orange-950/40 dark:text-orange-200"
    >
      <p className="font-bold">
        {t(estimated ? "pd.estAvoidIn" : "pd.avoidIn", { month: monthLong(lang, month) })}
      </p>
      <p>
        {now.reason ? `${t(AVOID_REASON[now.reason])} ` : ""}
        {now.nextGood ? t("pd.goodAgain", { month: monthLong(lang, now.nextGood) }) : ""}
        {estimated ? ` ${t("pd.estimatedHere")}` : ""}
      </p>
    </div>
  );
}

/** Twelve bars, January to December, marked best / ok / avoid, with the ranges in words. */
export function MonthStrip({ guide, month, estimated = false, lang = "en" }: Props) {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const ratings = monthRatings(guide);
  if (ratings.every((r) => r === null)) return <NotKnown lang={lang} />;

  const summary = (["best", "ok", "avoid"] as const)
    .map((r) => {
      const months = ratings.flatMap((x, i) => (x === r ? [i + 1] : []));
      return months.length > 0 ? `${t(RATING_STYLE[r].label)} ${monthRanges(lang, months)}` : null;
    })
    .filter(Boolean)
    .join(" · ");
  const nowRating = ratings[month - 1] ?? null;

  return (
    <div className="space-y-2">
      {nowRating && (
        <p
          className={`text-sm font-bold ${
            nowRating === "avoid"
              ? "text-ghat-dark dark:text-orange-300"
              : "text-brand-dark dark:text-teal-300"
          }`}
        >
          {t("pd.nowIn", {
            now: t(estimated ? ESTIMATED_NOW[nowRating] : RATING_STYLE[nowRating].now),
            month: monthLong(lang, month),
          })}
        </p>
      )}
      <ol
        className={`grid grid-cols-12 items-end gap-1 ${estimated ? "opacity-70" : ""}`}
        aria-label={t(estimated ? "pd.monthsLabelEst" : "pd.monthsLabel")}
      >
        {ratings.map((r, i) => {
          const name = monthShort(lang, i + 1);
          const label = t(r ? RATING_STYLE[r].label : "pd.notKnownShort");
          const current = i + 1 === month;
          return (
            <li key={i} title={`${name}: ${label}`} className="flex flex-col items-center gap-1">
              <span
                aria-hidden
                className={`animate-grow-up block w-full origin-bottom rounded-md ${
                  r ? RATING_STYLE[r].bar : UNKNOWN_BAR
                } ${current ? "ring-2 ring-stone-900 ring-offset-2 ring-offset-(--surface) dark:ring-stone-100" : ""}`}
                style={{ animationDelay: `${120 + i * 30}ms` }}
              />
              <span
                aria-hidden
                className={`font-mono text-[11px] ${
                  current ? "font-semibold" : "text-stone-600 dark:text-stone-400"
                }`}
              >
                {monthLetter(lang, i + 1)}
              </span>
              <span className="sr-only">
                {name}: {label}
                {current ? ` ${t("pd.thisMonth")}` : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-stone-600 dark:text-stone-400">{summary}</p>
    </div>
  );
}
