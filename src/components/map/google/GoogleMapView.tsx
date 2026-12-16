"use client";

import {
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  APIProvider,
  Map,
} from "@vis.gl/react-google-maps";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { SAFETY_KIND_KEYS } from "@/components/route/SafetyStops";
import { useMediaQuery } from "@/components/ui/useMediaQuery";
import { GOOGLE_MAP_ID, GOOGLE_MAPS_BROWSER_KEY } from "@/lib/google";
import { CursorDot } from "../CursorDot";
import { MeDot } from "../MeDot";
import { SAFETY_STYLE } from "@/lib/safety";
import { INDIA_BOUNDS, type MapViewProps } from "../types";
import { GooglePlaceMarkers } from "./GooglePlaceMarkers";
import { GoogleRidePreviews } from "./GoogleRidePreviews";
import { GoogleRoutes } from "./GoogleRoutes";
import { useGoogleFraming } from "./useGoogleFraming";

const [[west, south], [east, north]] = INDIA_BOUNDS;

type MapScheme = "LIGHT" | "DARK";

/**
 * The map's colours follow the site's light or dark choice (data-theme on <html>), not only the
 * device's setting, so the map never stays dark on a light page. This view only renders in the
 * browser, so the page's theme is known on the first render.
 */
function useMapScheme(): MapScheme {
  const read = (): MapScheme =>
    document.documentElement.dataset.theme === "dark" ? "DARK" : "LIGHT";
  const [scheme, setScheme] = useState<MapScheme>(read);
  useEffect(() => {
    const watch = new MutationObserver(() => setScheme(read()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);
  return scheme;
}

/**
 * The Google map, used when the Google key is set (docs/02, "Google Maps Platform"): Google
 * photos and reviews may only be shown with a Google map. Same props as the MapLibre MapView.
 * Mounted once per page; each new map is a billed map load.
 */
export function GoogleMapView(props: MapViewProps) {
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const bottomInset = props.bottomInset ?? 0;
  const scheme = useMapScheme();
  // Map labels and controls in the rider's language (G12); a language change reloads the page.
  const lang = useLang();

  return (
    <APIProvider apiKey={GOOGLE_MAPS_BROWSER_KEY} language={lang} region="IN">
      {/* The map ends where the sheet begins, so Google's logo and terms stay in view (they
          must not be covered). */}
      <div className="w-full" style={{ height: `calc(100% - ${bottomInset}px)` }}>
        {/* Google reads the colour scheme when a map is made, so a change makes a new map. */}
        <Map
          key={scheme}
          mapId={GOOGLE_MAP_ID}
          defaultBounds={{ west, south, east, north, padding: 16 }}
          colorScheme={scheme}
          // One finger pans, as on the MapLibre map (no "use two fingers" overlay).
          gestureHandling="greedy"
          // Touch screens pinch to zoom; the buttons would only cover the map.
          disableDefaultUI
          zoomControl={!coarsePointer}
          clickableIcons={false}
          className="h-full w-full"
          onClick={(e) => {
            const at = e.detail.latLng;
            if (at) props.onMapClick?.([at.lng, at.lat]);
          }}
          onIdle={(e) => {
            const c = e.map.getCenter();
            const zoom = e.map.getZoom();
            if (c && zoom !== undefined) props.onViewChange?.([c.lng(), c.lat()], zoom);
          }}
        >
          <MapContents {...props} />
        </Map>
      </div>
    </APIProvider>
  );
}

function MapContents(props: MapViewProps) {
  useGoogleFraming(props);
  const t = useT();
  const highlightIds = [props.activePlaceId, props.hoverPlaceId].filter((x): x is string => !!x);

  return (
    <>
      {props.ridePreviews && props.ridePreviews.length > 0 && props.onSelectRidePreview && (
        <GoogleRidePreviews rides={props.ridePreviews} onSelect={props.onSelectRidePreview} />
      )}
      <GoogleRoutes
        routes={props.routes}
        selectedId={props.selectedRouteId}
        onSelect={props.onSelectRoute}
      />
      <GooglePlaceMarkers
        places={props.places}
        highlightIds={highlightIds}
        onSelect={props.onSelectPlace}
        onHover={props.onHoverPlace}
      />
      {props.stops.map((s, i) => (
        <AdvancedMarker
          key={s.id}
          position={{ lng: s.location[0], lat: s.location[1] }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          title={s.label}
          zIndex={2000}
        >
          <div
            className={`flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white px-1 text-xs font-bold text-white shadow ${
              s.role === "via" ? "bg-slate-600" : "bg-brand"
            }`}
          >
            {s.role === "start" ? "A" : s.role === "end" ? "B" : i}
          </div>
        </AdvancedMarker>
      ))}
      {props.me && (
        <AdvancedMarker
          position={{ lng: props.me.location[0], lat: props.me.location[1] }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          title={t("ui.youAreHere")}
          zIndex={3000}
        >
          <MeDot headingDeg={props.me.headingDeg} />
        </AdvancedMarker>
      )}
      {props.servicePins?.map((p) => (
        <AdvancedMarker
          key={p.id}
          position={{ lng: p.location[0], lat: p.location[1] }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          title={p.name ?? t(SAFETY_KIND_KEYS[p.kind][0])}
          zIndex={1500}
        >
          <span
            aria-hidden
            className="block h-3.5 w-3.5 rounded-full border-2 border-white shadow"
            style={{ background: SAFETY_STYLE[p.kind].color }}
          />
        </AdvancedMarker>
      ))}
      {props.cursor && (
        <AdvancedMarker
          position={{ lng: props.cursor[0], lat: props.cursor[1] }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          zIndex={3500}
        >
          <CursorDot />
        </AdvancedMarker>
      )}
    </>
  );
}
