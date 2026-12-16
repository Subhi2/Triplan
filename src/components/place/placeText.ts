import { localeOf, translate, type Lang } from "@/lib/i18n";
import { formatMonthRanges, MONTH_SHORT } from "@/lib/months";
import type { GuideVehicle } from "@/lib/placeDetail";

// Month and vehicle words on the place details in the reader's language (G12). Plain functions,
// so the server page and the planner's client panel share them. English stays as before.

const VEHICLE_KEYS = {
  bike: "veh.bike",
  car: "veh.car",
  suv_4x4: "pd.veh.suv_4x4",
  on_foot: "pd.veh.on_foot",
  bus: "pd.veh.bus",
} as const;

/** "Bike", "SUV / 4x4", "ಬೈಕ್". */
export function vehicleWord(lang: Lang, vehicle: GuideVehicle): string {
  return translate(lang, VEHICLE_KEYS[vehicle]);
}

/** "Mar" (1–12). */
export function monthShort(lang: Lang, month: number): string {
  return lang === "en"
    ? MONTH_SHORT[month - 1]!
    : new Intl.DateTimeFormat(localeOf(lang), { month: "short" }).format(
        new Date(2000, month - 1, 1),
      );
}

/** "March" (1–12). */
export function monthLong(lang: Lang, month: number): string {
  return new Intl.DateTimeFormat(localeOf(lang), { month: "long" }).format(
    new Date(2000, month - 1, 1),
  );
}

/** One letter for a month's bar: "M". */
export function monthLetter(lang: Lang, month: number): string {
  return lang === "en"
    ? MONTH_SHORT[month - 1]![0]!
    : new Intl.DateTimeFormat(localeOf(lang), { month: "narrow" }).format(
        new Date(2000, month - 1, 1),
      );
}

/** "Oct–Feb", "All year", with month names in the reader's language. */
export function monthRanges(lang: Lang, months: number[]): string {
  const valid = new Set(months.filter((m) => Number.isInteger(m) && m >= 1 && m <= 12));
  if (valid.size === 12) return translate(lang, "time.allYear");
  return formatMonthRanges(months, (m) => monthShort(lang, m));
}
