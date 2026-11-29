// A place's category, detour and best months in the reader's language, for the planner and Near me
// (G12, "Languages"). The plain helpers in categories.ts, places.ts and months.ts stay English:
// place pages, share cards and the tests read them.
import { categoryStyle, isCategorySlug } from "./categories";
import type { Lang, MessageKey } from "./i18n";
import { formatMonthRanges, MONTH_SHORT } from "./months";
import { ON_ROUTE_MAX_KM } from "./places";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** "Temple", "ದೇವಾಲಯ": an unknown slug keeps its English form. */
export function categoryWords(t: T, slug: string): string {
  return isCategorySlug(slug) ? t(`cat.${slug}`) : categoryStyle(slug).name;
}

/** "On route" or "+2.6 km detour". */
export function detourWords(t: T, detourKm: number): string {
  return detourKm <= ON_ROUTE_MAX_KM
    ? t("place.onRoute")
    : t("place.detour", { km: detourKm.toFixed(1) });
}

/** "Usually best Oct–Feb", with month names in the reader's language. */
export function bestTimeWords(t: T, lang: Lang, bestMonths: number[], estimated = false): string {
  const valid = new Set(bestMonths.filter((m) => Number.isInteger(m) && m >= 1 && m <= 12));
  if (valid.size === 0) return t("time.unknown");
  if (valid.size === 12) return t("time.allYear");
  const monthName =
    lang === "en"
      ? (m: number) => MONTH_SHORT[m - 1]!
      : (m: number) =>
          new Intl.DateTimeFormat(`${lang}-IN`, { month: "short" }).format(
            new Date(2000, m - 1, 1),
          );
  const ranges = formatMonthRanges([...valid], monthName);
  return t(estimated ? "time.usually" : "time.best", { months: ranges });
}
