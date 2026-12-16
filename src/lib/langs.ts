// The languages and the cookie that picks one (G12), without the words themselves: the middleware
// reads this, and must not carry every language's messages.

export const LANGS = ["en", "kn", "hi", "ta", "ml", "mr"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_COOKIE = "lang";

/** Each language's name in English, for instructions to the AI ("answer in Hindi"). */
export const LANG_ENGLISH_NAMES: Record<Lang, string> = {
  en: "English",
  kn: "Kannada",
  hi: "Hindi",
  ta: "Tamil",
  ml: "Malayalam",
  mr: "Marathi",
};

/** Every language but English is an unchecked draft. */
export const DRAFT_LANGS: ReadonlySet<Lang> = new Set(["kn", "hi", "ta", "ml", "mr"]);

export function parseLang(value: string | null | undefined): Lang {
  return (LANGS as readonly string[]).includes(value ?? "") ? (value as Lang) : "en";
}

/**
 * Where a static content page's copy in a language lives (`src/app/lang/[lang]/…`). The middleware
 * serves it at the page's own address when the `lang` cookie asks for it; it has no address of
 * its own, so search engines and shared links see one page.
 */
export function langPath(lang: Lang, path: string): string {
  return lang === "en" ? path : `/lang/${lang}${path}`;
}

/** A static page and its copies in every language, for revalidatePath. */
export function langCopies(path: string): string[] {
  return LANGS.map((l) => langPath(l, path));
}

/**
 * The locale for dates and numbers in a language: "kn-IN-u-nu-latn"… Digits stay 0–9 in every
 * language, as in the rest of the app (Marathi would otherwise write dates in Devanagari digits
 * beside distances in 0–9).
 */
export function localeOf(lang: Lang): string {
  return `${lang}-IN-u-nu-latn`;
}
