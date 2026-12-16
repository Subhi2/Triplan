"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, StyleSpecification } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import Map, {
  Marker,
  NavigationControl,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";
import { useMediaQuery } from "@/components/ui/useMediaQuery";
import type { LngLat } from "@/lib/geo";
import {
  PLACE_CLUSTERS_LAYER,
  PLACE_HIT_LAYER,
  PLACE_POINTS_LAYER,
  PLACE_TAP_LAYERS,
  PLACES_SOURCE,
  PlaceMarkers,
} from "./PlaceMarkers";
import { RIDE_PREVIEW_HIT_LAYER, RidePreviewLayer } from "./RidePreviewLayer";
import { ROUTE_LAYER_IDS, RouteLayer } from "./RouteLayer";
import { CursorDot } from "./CursorDot";
import { MeDot } from "./MeDot";
import { MapPaletteContext } from "./mapPalette";
import { MAP_COLORS, MAP_COLORS_DARK } from "./mapColors";
import { useMapTheme } from "./useMapColors";
import { ServicePins } from "./ServicePins";
import { bounds, frameKey, framePoints, INDIA_BOUNDS, type MapViewProps } from "./types";

export type { MapStop } from "./types";

// OpenFreeMap needs no API key. Set NEXT_PUBLIC_MAP_STYLE_URL to use MapTiler or another style.
const CUSTOM_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
const LIGHT_MAP_STYLE = CUSTOM_STYLE || "https://tiles.openfreemap.org/styles/liberty";
// The dark style for dark mode: set NEXT_PUBLIC_MAP_STYLE_DARK_URL to use another; with a custom
// light style and no dark one the map stays light, since OpenFreeMap's dark would not match it.
const DARK_MAP_STYLE =
  process.env.NEXT_PUBLIC_MAP_STYLE_DARK_URL ||
  (CUSTOM_STYLE ? "" : "https://tiles.openfreemap.org/styles/dark");

// Before a trip is chosen, frame India (places are imported for every state).
const INITIAL_VIEW = { bounds: INDIA_BOUNDS, fitBoundsOptions: { padding: 16 } };
const INTERACTIVE_LAYERS = [
  ...ROUTE_LAYER_IDS,
  RIDE_PREVIEW_HIT_LAYER,
  PLACE_CLUSTERS_LAYER,
  PLACE_HIT_LAYER,
  PLACE_POINTS_LAYER,
];

/**
 * The MapLibre map (OpenStreetMap tiles): used when no Google key is set. `mapStyle` replaces the
 * online style (a saved pack's map, src/components/offline/OfflineMapView.tsx).
 */
export function MapView(props: MapViewProps & { mapStyle?: StyleSpecification }) {
  const { routes, stops, places, activePlaceId, bottomInset = 0, topInset = 0 } = props;
  const mapRef = useRef<MapRef>(null);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const hovered = useRef<string | null>(null);
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  // Dark page, dark map: unless this map has its own style (a saved pack) or no dark style is set.
  const darkMap = useMapTheme() === "dark" && DARK_MAP_STYLE !== "" && !props.mapStyle;
  // The map's own buttons in the rider's language (G12): MapLibre's names for its strings.
  const t = useT();
  const locale = useMemo(
    () => ({
      "NavigationControl.ZoomIn": t("ui.map.zoomIn"),
      "NavigationControl.ZoomOut": t("ui.map.zoomOut"),
      "NavigationControl.ResetBearing": t("ui.map.resetBearing"),
      "AttributionControl.ToggleAttribution": t("ui.map.attribution"),
    }),
    [t],
  );
  // With reduced motion, the camera jumps instead of flying (docs/08, "Motion").
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const ms = (duration: number) => (reduceMotion ? 0 : duration);

  const padding = { top: 48 + topInset, left: 48, right: 48, bottom: 48 + bottomInset };

  // Frame all routes when they change; with no routes yet, the given frame or the stops. Also once
  // the map has loaded: a saved pack hands over its route before the map exists. When the map's
  // box changes size (the phone layout grows it to the whole screen), frame it again, until the
  // rider moves the map.
  const frame = frameKey(routes, stops, props.frame);
  const touched = useRef(false);
  function frameMap(duration: number) {
    const map = mapRef.current;
    if (!map) return;
    const points = framePoints(routes, stops, props.frame);
    const b = bounds(points);
    if (!b) {
      if (duration === 0) map.fitBounds(INDIA_BOUNDS, { padding: 16, duration: 0 });
      return;
    }
    if (points.length === 1) {
      map.flyTo({ center: points[0], zoom: 10, duration: ms(duration), padding });
    } else map.fitBounds(b, { padding, duration: ms(duration), maxZoom: 12 });
  }
  useEffect(() => {
    touched.current = false;
    frameMap(600);
    // frame captures the inputs; re-running on every render would fight the user's panning.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  // Pan to the active place if it is off screen (e.g. picked from the list).
  useEffect(() => {
    const map = mapRef.current;
    const place = places.find((p) => p.id === activePlaceId);
    if (!map || !place) return;
    if (!map.getBounds().contains(place.location)) {
      map.easeTo({
        center: place.location,
        zoom: Math.max(map.getZoom(), 10),
        padding,
        duration: ms(500),
      });
    }
    // Only when the active place changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlaceId]);

  function setHover(id: string | null) {
    if (hovered.current !== id) {
      hovered.current = id;
      props.onHoverPlace(id);
    }
  }

  function handleMouseMove(e: MapLayerMouseEvent) {
    const f = e.features?.[0];
    setCursor(f ? "pointer" : undefined);
    const id: unknown = f && PLACE_TAP_LAYERS.includes(f.layer.id) ? f.properties?.id : null;
    setHover(typeof id === "string" ? id : null);
  }

  async function handleClick(e: MapLayerMouseEvent) {
    const f = e.features?.[0];
    if (!f) {
      props.onMapClick?.([e.lngLat.lng, e.lngLat.lat]);
      return;
    }
    const layer = f.layer.id;
    const id: unknown = f.properties?.id;
    const slug: unknown = f.properties?.slug;
    if (layer === RIDE_PREVIEW_HIT_LAYER && typeof slug === "string") {
      props.onSelectRidePreview?.(slug);
      return;
    }
    if (PLACE_TAP_LAYERS.includes(layer) && typeof id === "string") {
      props.onSelectPlace(id);
    } else if (layer === PLACE_CLUSTERS_LAYER && f.geometry.type === "Point") {
      const map = mapRef.current;
      const source = map?.getSource(PLACES_SOURCE) as GeoJSONSource | undefined;
      const clusterId: unknown = f.properties?.cluster_id;
      if (!map || !source || typeof clusterId !== "number") return;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      map.easeTo({ center: f.geometry.coordinates as LngLat, zoom, duration: ms(500) });
    } else if (typeof id === "string") {
      props.onSelectRoute(id);
    }
  }

  const highlightIds = [activePlaceId, props.hoverPlaceId].filter((x): x is string => !!x);

  return (
    <MapPaletteContext value={darkMap ? MAP_COLORS_DARK : MAP_COLORS}>
      <Map
        ref={mapRef}
        initialViewState={INITIAL_VIEW}
        mapStyle={props.mapStyle ?? (darkMap ? DARK_MAP_STYLE : LIGHT_MAP_STYLE)}
        attributionControl={{ compact: true }}
        locale={locale}
        style={{ width: "100%", height: "100%" }}
        interactiveLayerIds={INTERACTIVE_LAYERS}
        cursor={cursor}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setCursor(undefined);
          setHover(null);
        }}
        onClick={(e) => void handleClick(e)}
        onLoad={(e) => {
          frameMap(0);
          const c = e.target.getCenter();
          props.onViewChange?.([c.lng, c.lat], e.target.getZoom());
        }}
        onMoveStart={(e) => {
          // Only the rider's own moves carry the input event.
          if (e.originalEvent) touched.current = true;
        }}
        onResize={() => {
          if (!touched.current) frameMap(0);
        }}
        onMoveEnd={(e) =>
          props.onViewChange?.([e.viewState.longitude, e.viewState.latitude], e.viewState.zoom)
        }
      >
        {/* Touch screens pinch to zoom; the buttons would only cover the map. */}
        {!coarsePointer && <NavigationControl position="top-right" showCompass={false} />}
        {props.ridePreviews && props.ridePreviews.length > 0 && (
          <RidePreviewLayer rides={props.ridePreviews} />
        )}
        <RouteLayer routes={routes} selectedId={props.selectedRouteId} />
        {props.servicePins && props.servicePins.length > 0 && (
          <ServicePins pins={props.servicePins} />
        )}
        <PlaceMarkers places={places} highlightIds={highlightIds} />
        {stops.map((s, i) => (
          <Marker key={s.id} longitude={s.location[0]} latitude={s.location[1]} anchor="center">
            <div
              title={s.label}
              className={`flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white px-1 text-xs font-bold text-white shadow ${
                s.role === "via" ? "bg-slate-600" : "bg-brand"
              }`}
            >
              {s.role === "start" ? "A" : s.role === "end" ? "B" : i}
            </div>
          </Marker>
        ))}
        {props.me && (
          <Marker longitude={props.me.location[0]} latitude={props.me.location[1]} anchor="center">
            <MeDot headingDeg={props.me.headingDeg} />
          </Marker>
        )}
        {props.riders?.map((r) => (
          <Marker key={r.id} longitude={r.location[0]} latitude={r.location[1]} anchor="center">
            <div
              title={r.me ? `${r.name} (you)` : r.name}
              data-rider={r.name}
              className={`flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-white px-1.5 text-sm font-bold text-white shadow-md ${
                r.me ? "bg-brand" : r.stale ? "bg-stone-400" : "bg-slate-700"
              }`}
            >
              {r.name.slice(0, 1).toUpperCase()}
            </div>
          </Marker>
        ))}
        {props.regroup && (
          <Marker longitude={props.regroup[0]} latitude={props.regroup[1]} anchor="bottom">
            <div
              data-regroup
              className="bg-marigold rounded-md border-2 border-white px-2 py-0.5 text-xs font-bold text-white shadow-md"
            >
              Regroup
            </div>
          </Marker>
        )}
        {props.cursor && (
          <Marker longitude={props.cursor[0]} latitude={props.cursor[1]} anchor="center">
            <CursorDot />
          </Marker>
        )}
      </Map>
    </MapPaletteContext>
  );
}
