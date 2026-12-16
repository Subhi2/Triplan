import { en, type Messages } from "./messages/en";
import type { Lang } from "./langs";

// Languages (G12, B6): the app's own words in Kannada, Hindi, Tamil, Malayalam and Marathi.
// The other languages are first drafts written by AI and not yet checked by native speakers;
// the menu says so. Place names and our data stay as they are stored.
// Chosen with the `lang` cookie (no /hi/ addresses, so search engines see the same pages).
// Pages that render per request read it on the server (src/server/lang.ts); static pages have a
// copy per language under src/app/lang/[lang]/, which src/middleware.ts serves at their own address.
//
// This module knows only English, so the code sent to phones carries no drafts. The server loads
// every draft (src/server/messages.ts); in the browser a page's `PageLang` hands over the one
// language it is drawn in, which `LangProvider` registers here before its children draw.

export { DRAFT_LANGS, LANG_COOKIE, LANGS, localeOf, parseLang, type Lang } from "./langs";

/** Each language's name in its own script, for the switcher. */
export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  kn: "ಕನ್ನಡ",
  hi: "हिन्दी",
  ta: "தமிழ்",
  ml: "മലയാളം",
  mr: "मराठी",
};

export type { Messages };
export type MessageKey = keyof Messages;

const drafts: Partial<Record<Lang, Partial<Messages>>> = {};

/** Makes a language's draft known to `translate` (the same words each time, so safe to repeat). */
export function registerMessages(lang: Lang, messages: Partial<Messages>): void {
  if (lang !== "en") drafts[lang] = messages;
}

/** The text for a key in a language, English when the draft lacks it, with {name} filled in. */
export function translate(
  lang: Lang,
  key: MessageKey,
  vars: Record<string, string | number> = {},
): string {
  const text = drafts[lang]?.[key] ?? en[key];
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}
