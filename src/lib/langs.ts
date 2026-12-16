// The languages and the cookie that picks one (G12), without the words themselves: the middleware
// reads this, and must not carry every language's messages.

export const LANGS = ["en", "kn", "hi", "ta", "ml", "mr"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_COOKIE = "lang";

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

/** The locale for dates and numbers in a language: "kn-IN", "en-IN"… */
export function localeOf(lang: Lang): string {
  return `${lang}-IN`;
}
