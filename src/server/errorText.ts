import { unstable_rethrow } from "next/navigation";
import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import { langFromCookie } from "./lang";

// Error messages our API sends, in the rider's language (G12): the `lang` cookie comes with every
// same-site fetch. The English stays the source (src/lib/messages/pages/errors/en.ts); statuses,
// shapes and `code` fields never change with the language.

/** The rider's language for an API answer; English outside a request (unit tests calling a handler). */
export async function riderLang(): Promise<Lang> {
  try {
    return await langFromCookie();
  } catch (err) {
    unstable_rethrow(err);
    return "en";
  }
}

/** An error message for the rider, in their language. */
export async function errorText(
  key: MessageKey,
  vars?: Record<string, string | number>,
): Promise<string> {
  return translate(await riderLang(), key, vars);
}
