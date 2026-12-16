"use client";

import { useCallback, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { roundLngLat3, type LngLat } from "@/lib/geo";
import type { MessageKey } from "@/lib/i18n";

export type LocateState =
  { status: "idle" } | { status: "locating" } | { status: "error"; message: string };

/** What to tell the rider when the browser gives no position (GeolocationPositionError codes). */
export function locateErrorKey(code: number): MessageKey {
  if (code === 1) return "e.loc.off";
  if (code === 3) return "e.loc.slow";
  return "e.loc.none";
}

/**
 * The rider's position, once, when they ask for it: call `locate` only from a tap, never on page
 * load (people distrust sites that ask straight away). Coarse accuracy is enough to find places
 * around them and saves battery. The result is rounded to ~100 m before anything uses it.
 */
export function useLocate() {
  const t = useT();
  const [state, setState] = useState<LocateState>({ status: "idle" });

  const locate = useCallback(
    () =>
      new Promise<LngLat | null>((resolve) => {
        if (!window.isSecureContext || !("geolocation" in navigator)) {
          setState({ status: "error", message: t("e.loc.unsupported") });
          resolve(null);
          return;
        }
        setState({ status: "locating" });
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setState({ status: "idle" });
            resolve(roundLngLat3([pos.coords.longitude, pos.coords.latitude]));
          },
          (err) => {
            setState({ status: "error", message: t(locateErrorKey(err.code)) });
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
        );
      }),
    [t],
  );

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, locate, reset };
}
