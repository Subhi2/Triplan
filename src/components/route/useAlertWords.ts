"use client";

import { useMemo } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import type { AlertLineWords, AlertSeverity } from "@/lib/alerts";
import { localeOf } from "@/lib/i18n";

const SEVERITY_KEYS = {
  Extreme: "ui.alert.extreme",
  Severe: "ui.alert.severe",
  Moderate: "ui.alert.moderate",
  Minor: "ui.alert.minor",
  Unknown: "ui.alert.unknown",
} as const;

/**
 * An official alert's line in the screen's language: our words around it (km, until) and the
 * severity; the alert's event, area and issuer stay as SACHET sends them.
 */
export function useAlertWords(): {
  format: Intl.DateTimeFormat;
  words: AlertLineWords;
  severity: (s: AlertSeverity) => string;
} {
  const t = useT();
  const lang = useLang();
  return useMemo(
    () => ({
      format: new Intl.DateTimeFormat(lang === "en" ? undefined : localeOf(lang), {
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
      words: {
        fromKm: (km) => t("ui.alert.fromKm", { km }),
        fromStart: t("ui.alert.fromStart"),
        until: (time) => t("ui.alert.until", { time }),
      },
      severity: (s) => t(SEVERITY_KEYS[s]),
    }),
    [t, lang],
  );
}
