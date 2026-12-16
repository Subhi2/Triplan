"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  LANG_COOKIE,
  parseLang,
  registerMessages,
  translate,
  type Lang,
  type MessageKey,
  type Messages,
} from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

/**
 * The language for this screen (G12). Server pages use `PageLang`, which reads the words for
 * `lang` on the server and passes them here; they are registered before the children draw, so
 * `translate` and `useT` know them in the browser too.
 */
export function LangProvider({
  lang,
  messages,
  children,
}: {
  lang: Lang;
  /** The draft for `lang`; null for English. */
  messages: Partial<Messages> | null;
  children: React.ReactNode;
}) {
  if (messages) registerMessages(lang, messages);
  return (
    <LangContext.Provider value={lang}>
      {/* The screen's language for screen readers and fonts; the page itself stays lang="en". */}
      <div lang={lang} className="contents">
        {children}
      </div>
    </LangContext.Provider>
  );
}

/** Each draft as its own chunk, fetched only by a rider who chose it. */
const LOAD_DRAFT: Record<Exclude<Lang, "en">, () => Promise<Partial<Messages>>> = {
  kn: () => import("@/lib/messages/kn").then((m) => m.kn),
  hi: () => import("@/lib/messages/hi").then((m) => m.hi),
  ta: () => import("@/lib/messages/ta").then((m) => m.ta),
  ml: () => import("@/lib/messages/ml").then((m) => m.ml),
  mr: () => import("@/lib/messages/mr").then((m) => m.mr),
};

/**
 * For pages cached once for everyone with no copy per language (the 404, error and offline
 * pages): English in the HTML, then the rider's language from the `lang` cookie once its words
 * have loaded. Inside a page that already has a language, that one is kept.
 */
export function CookieLangProvider({ children }: { children: React.ReactNode }) {
  const outer = useContext(LangContext);
  const [state, setState] = useState<{ lang: Lang; messages: Partial<Messages> | null }>({
    lang: outer,
    messages: null,
  });
  useEffect(() => {
    if (outer !== "en") return;
    const lang = parseLang(
      document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`))?.[1],
    );
    if (lang === "en") return;
    let live = true;
    LOAD_DRAFT[lang]()
      .then((messages) => live && setState({ lang, messages }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [outer]);
  return (
    <LangProvider lang={state.lang} messages={state.messages}>
      {children}
    </LangProvider>
  );
}

export function useLang(): Lang {
  return useContext(LangContext);
}

/** t("trip.start"), t("trip.stop", { n: 2 }): in the screen's language, English outside a provider. */
export function useT() {
  const lang = useContext(LangContext);
  return useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang],
  );
}
