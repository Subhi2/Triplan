import { formatRideTime } from "@/lib/community/shareText";
import { localeOf, type Lang } from "@/lib/langs";

// Helpers for the community screens' words in the rider's language (G12). No hooks: the server
// pages use them too.

const rideTimes = new Map<Lang, Intl.DateTimeFormat>();

/** A ride's start in India's time: "Sun, 15 Nov, 5:30 am" in English, the same parts in others. */
export function rideTimeIn(lang: Lang, iso: string): string {
  if (lang === "en") return formatRideTime(iso);
  let format = rideTimes.get(lang);
  if (!format) {
    format = new Intl.DateTimeFormat(localeOf(lang), {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
    rideTimes.set(lang, format);
  }
  return format.format(new Date(iso));
}
