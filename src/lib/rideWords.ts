// Famous rides' own words in the reader's language (G12, "Languages"): parts of India, curated
// lists, months and badges. The plain helpers in rides.ts, rideLists.ts, months.ts and badges.ts
// stay English: share cards, JSON-LD and the tests read them.
import type { Badge } from "./badges";
import type { Lang, MessageKey } from "./i18n";
import { localeOf } from "./langs";
import { formatMonthRanges, MONTH_SHORT } from "./months";
import { monthRange, RIDE_AREAS, type RideArea } from "./rides";
import { EASY_MAX_KM, HAIRPINS_MIN, HIGH_PASS_M, LONG_MIN_KM, type RideListKey } from "./rideLists";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

const AREA_KEY: Record<RideArea, MessageKey> = {
  South: "rides.areaSouth",
  West: "rides.areaWest",
  Central: "rides.areaCentral",
  "North and Himalaya": "rides.areaNorth",
  "East and North-east": "rides.areaEast",
};

/** "North and Himalaya", "ಉತ್ತರ ಮತ್ತು ಹಿಮಾಲಯ". */
export function rideAreaWords(t: T, area: RideArea): string {
  return t(AREA_KEY[area]);
}

/** A curated list's chip label and the line that explains it. */
export function rideListWords(t: T, key: RideListKey): { label: string; about: string } {
  switch (key) {
    case "himalaya":
      return { label: t("rides.listHimalaya"), about: t("rides.listHimalayaAbout") };
    case "high-passes":
      return {
        label: t("rides.listPasses"),
        about: t("rides.listPassesAbout", { m: HIGH_PASS_M }),
      };
    case "hairpins":
      return {
        label: t("rides.listHairpins"),
        about: t("rides.listHairpinsAbout", { n: HAIRPINS_MIN }),
      };
    case "coast":
      return { label: t("rides.listCoast"), about: t("rides.listCoastAbout") };
    case "easy":
      return { label: t("rides.listEasy"), about: t("rides.listEasyAbout", { km: EASY_MAX_KM }) };
    case "long":
      return { label: t("rides.listLong"), about: t("rides.listLongAbout", { km: LONG_MIN_KM }) };
  }
}

/** A month's short name (1–12): "Oct" in English, the language's own short name otherwise. */
export function monthShortWords(lang: Lang, month: number): string {
  return lang === "en"
    ? MONTH_SHORT[month - 1]!
    : new Intl.DateTimeFormat(localeOf(lang), { month: "short" }).format(
        new Date(2000, month - 1, 1),
      );
}

/** A ride's best months, "Oct–Feb" or "All year", with month names in the reader's language. */
export function rideMonthsWords(t: T, lang: Lang, months: number[]): string {
  if (lang === "en") return monthRange(months);
  if (new Set(months).size === 12) return t("time.allYear");
  return formatMonthRanges(months, (m) => monthShortWords(lang, m));
}

const COUNT_BADGE_KEYS: Record<number, [MessageKey, MessageKey]> = {
  1: ["rides.badge1", "rides.badge1About"],
  5: ["rides.badge5", "rides.badge5About"],
  10: ["rides.badge10", "rides.badge10About"],
  25: ["rides.badge25", "rides.badge25About"],
};

/** The id src/lib/badges.ts gives an area's badge. */
const areaBadgeId = (area: RideArea) => `area-${area.toLowerCase().replace(/[^a-z]+/g, "-")}`;

/** A badge's title and description; a badge this does not know keeps its English words. */
export function badgeWords(t: T, badge: Badge): { title: string; description: string } {
  const count = /^rides-(\d+)$/.exec(badge.id);
  const keys = count ? COUNT_BADGE_KEYS[Number(count[1])] : undefined;
  if (keys) return { title: t(keys[0]), description: t(keys[1]) };
  if (badge.id === "legend-1")
    return { title: t("rides.badgeLegend"), description: t("rides.badgeLegendAbout") };
  if (badge.id === "legend-all")
    return { title: t("rides.badgeAllLegends"), description: t("rides.badgeAllLegendsAbout") };
  if (/^legend-\d+$/.test(badge.id))
    return {
      title: t("rides.badgeLegends", { n: badge.need }),
      description: t("rides.badgeLegendsAbout", { n: badge.need }),
    };
  const area = RIDE_AREAS.find((a) => areaBadgeId(a) === badge.id);
  if (area) {
    const name = rideAreaWords(t, area);
    return {
      title: t("rides.badgeArea", { area: name }),
      description: t("rides.badgeAreaAbout", { n: badge.need, area: name }),
    };
  }
  return { title: badge.title, description: badge.description };
}

/** "photo Aravind K G · CC BY-SA 3.0", the short credit under a thumbnail. */
export function shortCreditWords(t: T, credit: { author: string | null; license: string }): string {
  return `${t("rides.photo")} ${credit.author ?? t("rides.unknown")} · ${credit.license}`;
}
