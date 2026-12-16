import { LangProvider } from "@/components/i18n/LangProvider";
import type { Lang } from "@/lib/i18n";
import { messagesFor } from "./messages";

/**
 * A server page drawn in a language (G12): hands that one language's words to the browser with
 * the page, so the code shared by every page carries English only.
 */
export function PageLang({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <LangProvider lang={lang} messages={messagesFor(lang)}>
      {children}
    </LangProvider>
  );
}
