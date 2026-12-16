import { registerMessages, type Lang, type Messages } from "@/lib/i18n";
import { hi } from "@/lib/messages/hi";
import { kn } from "@/lib/messages/kn";
import { ml } from "@/lib/messages/ml";
import { mr } from "@/lib/messages/mr";
import { ta } from "@/lib/messages/ta";

// Every draft, for server code (G12): loaded once, so `translate` on the server knows them all.
// Imported by src/server/lang.ts, PageLang and the language copies' layout; never by client code.

const DRAFTS: Record<Exclude<Lang, "en">, Partial<Messages>> = { kn, hi, ta, ml, mr };
for (const [lang, messages] of Object.entries(DRAFTS)) registerMessages(lang as Lang, messages);

/** A language's draft, to hand to the browser with a page drawn in it; English needs none. */
export function messagesFor(lang: Lang): Partial<Messages> | null {
  return lang === "en" ? null : DRAFTS[lang];
}
