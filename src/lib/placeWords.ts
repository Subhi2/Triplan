// A place's category, detour and best months in the reader's language, for the planner and Near me
// (G12, "Languages"). The plain helpers in categories.ts, places.ts and months.ts stay English:
// place pages, share cards and the tests read them.
import { CARRY_ITEMS, type CarrySlug } from "./carryItems";
import { categoryStyle, isCategorySlug } from "./categories";
import { basisZone, type ClimateZone } from "./guideDefaults";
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

const CARRY_KEYS = {
  raincoat: "ui.carry.raincoat",
  leech_socks: "ui.carry.leech_socks",
  cash: "ui.carry.cash",
  torch: "ui.carry.torch",
  jacket: "ui.carry.jacket",
  gloves: "ui.carry.gloves",
  water_2l: "ui.carry.water_2l",
  cap: "ui.carry.cap",
  trekking_shoes: "ui.carry.trekking_shoes",
  grip_shoes: "ui.carry.grip_shoes",
  socks_hot_rock: "ui.carry.socks_hot_rock",
  modest_clothing: "ui.carry.modest_clothing",
  traditional_attire: "ui.carry.traditional_attire",
  snacks: "ui.carry.snacks",
  dry_bag: "ui.carry.dry_bag",
  spare_clothes: "ui.carry.spare_clothes",
  power_bank: "ui.carry.power_bank",
  first_aid: "ui.carry.first_aid",
  forest_permit: "ui.carry.forest_permit",
} as const satisfies Record<CarrySlug, MessageKey>;

/**
 * An item to carry, "Raincoat" or "ರೇನ್‌ಕೋಟ್", by its slug: the name stored with it (or sent by
 * the server) stays as it is for English and for an item we have no words for.
 */
export function carryWords(t: T, slug: string, name: string): string {
  return slug in CARRY_ITEMS ? t(CARRY_KEYS[slug as CarrySlug]) : name;
}

const ZONE_KEYS = {
  "west-coast": "ui.zone.westCoast",
  deccan: "ui.zone.deccan",
  "south-east": "ui.zone.southEast",
  "north-plains": "ui.zone.northPlains",
  thar: "ui.zone.thar",
  "north-east": "ui.zone.northEast",
  himalaya: "ui.zone.himalaya",
  "high-himalaya": "ui.zone.highHimalaya",
} as const satisfies Record<ClimateZone, MessageKey>;

/**
 * "Typical for waterfalls in the Western Ghats and the west coast" (an estimate's basis) in the
 * reader's language; English, or a basis we cannot read, stays as the server sent it.
 */
export function estimateBasisWords(t: T, lang: Lang, category: string, basis: string): string {
  if (lang === "en") return basis;
  const zone = basisZone(category, basis);
  return zone
    ? t("ui.estimateBasis", { what: categoryWords(t, category), where: t(ZONE_KEYS[zone]) })
    : basis;
}
