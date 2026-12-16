import { LANG_COOKIE, parseLang, translate, type Lang, type MessageKey } from "./i18n";
import { en as errorsEn } from "./messages/pages/errors/en";

// Error messages written in the browser, in the rider's language (G12). Components use `useT`;
// these are for the code around them: helpers outside React, and the shared form schemas, whose
// messages stay English (the server checks the same schemas) and are put into words where shown.

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** The rider's language from the `lang` cookie; English on the server. */
export function browserLang(): Lang {
  if (typeof document === "undefined") return "en";
  return parseLang(document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`))?.[1]);
}

/**
 * An error message for code outside components, in the rider's language when the page has its
 * words (pages drawn in a language register them); English otherwise.
 */
export function browserError(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(browserLang(), key, vars);
}

/** Our error messages by their English text. */
const KEY_OF = new Map<string, MessageKey>(
  Object.entries(errorsEn).map(([key, text]) => [text, key as MessageKey]),
);

/** The messages with a {value} in them, as patterns that give the values back. */
const TEMPLATES = Object.entries(errorsEn)
  .filter(([, text]) => text.includes("{"))
  .map(([key, text]) => {
    const names = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "");
    const source = text
      .split(/\{\w+\}/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(.+?)");
    return { key: key as MessageKey, names, pattern: new RegExp(`^${source}$`) };
  });

/**
 * One of our English error messages, written where the language is not known (a form check in
 * a shared schema, as in src/lib/contribute.ts, or a ride file's check in src/lib/rideFile.ts),
 * in the reader's language. A message we have no words for is left as it is.
 */
export function issueText(t: Translate, message: string): string {
  const key = KEY_OF.get(message);
  if (key) return t(key);
  for (const { key: k, names, pattern } of TEMPLATES) {
    const m = pattern.exec(message);
    if (m) return t(k, Object.fromEntries(names.map((n, i) => [n, m[i + 1] ?? ""])));
  }
  return message;
}
