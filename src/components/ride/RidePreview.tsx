"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, LineString, Point } from "geojson";
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/components/i18n/LangProvider";
import { categoryStyle } from "@/lib/categories";
import { climbAt, elevationAt, type ElevationProfile } from "@/lib/elevation";
import {
  buildFlyPath,
  FLY_PITCH,
  flySeconds,
  kmAtTime,
  lookBearing,
  pointAt,
  smoothAngle,
  targetAt,
  timeAtKm,
  zoomAt,
} from "@/lib/flyover";
import { formatMetres } from "@/lib/format";
import type { LngLat } from "@/lib/geo";
import { detourLabel, type PlaceAlong } from "@/lib/places";
import { categoryWords, detourWords } from "@/lib/placeWords";
import { TERRAIN_CREDIT_SHORT, terrainTilesUrl } from "@/lib/terrain";
import { trackEvent } from "@/lib/track";
import {
  drawFrame,
  VIDEO_BITRATE,
  VIDEO_FPS,
  VIDEO_SECONDS,
  videoSize,
  type FrameText,
  type Fonts,
} from "./composite";
import { canEncodeVideoHere, createVideoWriter, type VideoWriter } from "./encodeVideo";
import { storyFileName } from "./StoryShare";
import { Modal } from "@/components/ui/Modal";
import { fillParts } from "@/components/i18n/fillParts";

const MAP_STYLE =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";
/** Dark mode's style, as the planner's map picks it (MapView); "" keeps the preview light. */
const DARK_MAP_STYLE =
  process.env.NEXT_PUBLIC_MAP_STYLE_DARK_URL ||
  (process.env.NEXT_PUBLIC_MAP_STYLE_URL ? "" : "https://tiles.openfreemap.org/styles/dark");

/** The page is dark (data-theme) and there is a dark style to match it (G11). */
function darkPreview(): boolean {
  return document.documentElement.dataset.theme === "dark" && DARK_MAP_STYLE !== "";
}
const SPEEDS = [0.5, 1, 2, 4] as const;
/** A place's card shows while the camera is this close to it along the road. */
const CARD_WITHIN_KM = 0.8;
/** Camera turns follow the road with this time constant (seconds). */
const TURN_TAU_S = 0.8;
/** A frame slower than this (ms) counts as slow. */
const SLOW_FRAME_MS = 50;
/** If more than this share of a 2 s window is spent in slow frames, the preview drops detail. */
const SLOW_SHARE = 0.3;
/** The route's ridden colour is repainted at most this often (ms): each repaint redoes its tiles. */
const GRADIENT_EVERY_MS = 100;
/** While the base map in view is still loading, the ride eases down to this share of its speed. */
const TILE_WAIT_PACE = 0.4;
/** The first seconds always stutter while tiles stream in; slowness is judged after them. */
const WARM_UP_MS = 3000;

export type PreviewPlace = Pick<
  PlaceAlong,
  "id" | "name" | "category" | "location" | "kmFromStart" | "detourKm" | "thumbUrl"
>;

export interface RidePreviewProps {
  title: string;
  geometry: LineString;
  ghats: [number, number][];
  hairpinKm: number[];
  profile: ElevationProfile | null;
  places: PreviewPlace[];
  onClose: () => void;
}

interface Hud {
  km: number;
  t: number;
}

const point = (at: LngLat): Feature<Point> => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: at },
  properties: {},
});

/** The road done in teal, the road ahead in white. */
function progressGradient(share: number) {
  return [
    "step",
    ["line-progress"],
    "#0f766e",
    Math.min(0.999999, Math.max(1e-6, share)),
    "#ffffff",
  ];
}

/** Keeps the rider low on the screen, above the controls, with the road ahead in view. */
function chasePadding(map: MapLibreMap) {
  const h = map.getContainer().clientHeight;
  return { top: Math.round(h * 0.42), bottom: Math.round(h * 0.14), left: 0, right: 0 };
}

function firstSymbolLayer(map: MapLibreMap): string | undefined {
  return map.getStyle().layers?.find((l) => l.type === "symbol")?.id;
}

/**
 * Layers a fly-through over the hills does not need (OpenFreeMap's "liberty" names): buildings,
 * airports, tunnels, paths and tracks, rail hatching, small land uses. Dropped before tiles load,
 * so the workers never build them and each frame draws less. Another style matches fewer of them.
 */
const FLY_SKIP_LAYER =
  /^(building|airport|aeroway_|tunnel_|road_area_pattern|landuse_(pitch|track|cemetery|hospital|school))|(_hatching|path_pedestrian(_casing)?|service_track(_casing)?)$/;
/**
 * The only labels kept. With the camera moving every frame, MapLibre places and collides every
 * label again each frame: with the style's road names, shields, POIs and villages a 4x slower CPU
 * drew 5-21 frames a second, with towns and cities alone 27-29 (2026-10-28). The card above the
 * controls names the places on the route.
 */
const FLY_KEEP_LABEL = /^(label|place)_(city|town)/; // liberty's names, then the dark style's

function lightenStyle(map: MapLibreMap) {
  for (const layer of map.getStyle().layers ?? []) {
    const label = layer.type === "symbol";
    if (
      layer.type === "fill-extrusion" ||
      (label && !FLY_KEEP_LABEL.test(layer.id)) ||
      (!label && FLY_SKIP_LAYER.test(layer.id))
    ) {
      map.removeLayer(layer.id);
    }
  }
}

function lowEndDevice(): boolean {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return (navigator.hardwareConcurrency ?? 8) <= 4 || memory <= 4;
}

/** The page's own fonts (from next/font) as canvas font families. */
function canvasFonts(): Fonts {
  const probe = (cls: string) => {
    const el = document.createElement("span");
    el.className = cls;
    document.body.append(el);
    const family = getComputedStyle(el).fontFamily;
    el.remove();
    return family;
  };
  return { display: probe("font-display"), body: probe("font-sans"), mono: probe("font-mono") };
}

/** One map render (which also asks for the tiles a new view needs). */
function renderOnce(map: MapLibreMap): Promise<void> {
  return new Promise((resolve) => {
    map.once("render", () => resolve());
    map.triggerRepaint();
  });
}

/**
 * Resolves once the tiles for the current view have loaded (at most `timeoutMs`). Not the map's
 * "idle" event: that also waits out fades and costs about 300 ms a frame.
 */
async function settle(map: MapLibreMap, timeoutMs = 1500): Promise<void> {
  await renderOnce(map);
  const start = performance.now();
  while (!map.areTilesLoaded() && performance.now() - start < timeoutMs) await renderOnce(map);
}

/** The next animation frame. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

type RecordState =
  | { status: "idle" }
  | { status: "recording"; progress: number }
  | { status: "done"; url: string; file: File }
  | { status: "error"; message: string };

/**
 * The 3D ride preview: a full-screen MapLibre map with 3D terrain whose camera rides the route,
 * slower through ghats, past hairpins and places. MapLibre only (no Google content), loaded on
 * demand. Under reduced motion it opens on an overview and moves only when asked.
 */
export default function RidePreview(props: RidePreviewProps) {
  const { geometry, ghats, hairpinKm, profile, places, onClose } = props;
  // `tr`, not `t`: t is the share of the ride flown in this file.
  const tr = useT();
  const coords = geometry.coordinates as LngLat[];
  const path = useMemo(
    () => buildFlyPath(coords, ghats, [...hairpinKm, ...places.map((p) => p.kmFromStart)]),
    // The route and its stops do not change while the preview is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const duration = flySeconds(path.totalKm);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const box = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const tRef = useRef(0);
  const dirty = useRef(true);
  const [playing, setPlaying] = useState(!reduced);
  const playingRef = useRef(playing);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const speedRef = useRef(speed);
  const [hud, setHud] = useState<Hud>({ km: 0, t: 0 });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [simplified, setSimplified] = useState(false);
  const [record, setRecord] = useState<RecordState>({ status: "idle" });
  // Set while a video is being rendered: the render loop drives the camera, not the clock.
  const renderingRef = useRef<{ cancelled: boolean; credits: string } | null>(null);
  const [canRecord] = useState(canEncodeVideoHere);
  // While recording, the map is a portrait frame (the video is 9:16).
  const [portrait, setPortrait] = useState<{ width: number; height: number } | null>(null);
  const frameTextRef = useRef<(km: number) => FrameText>(() => {
    throw new Error("not ready");
  });
  playingRef.current = playing;
  speedRef.current = speed;

  // The map, its layers and the animation loop: set up once.
  useEffect(() => {
    const container = box.current;
    if (!container) return;
    const lowEnd = lowEndDevice();
    // Dark page, dark fly-through: chosen once, when the preview opens.
    const dark = darkPreview();
    let map: MapLibreMap;
    try {
      map = new maplibregl.Map({
        container,
        style: dark ? DARK_MAP_STYLE : MAP_STYLE,
        center: targetAt(path, 0),
        zoom: zoomAt(path, 0),
        pitch: reduced ? 45 : FLY_PITCH,
        bearing: lookBearing(path, 0),
        maxPitch: 75,
        interactive: false,
        // Labels appear at once: a video frame would otherwise wait 300 ms for them to fade in.
        fadeDuration: 0,
        attributionControl: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 1.5),
      });
    } catch (err) {
      console.warn("3D preview could not start", err);
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({
        compact: false,
        customAttribution: TERRAIN_CREDIT_SHORT,
      }),
      "bottom-right",
    );

    // Set once our layers are on the map. Not map.isStyleLoaded(): that stays false while any tile
    // is loading (all through a fly-through) and after each setData, which froze the ride.
    let layersReady = false;
    let judgeFrom = Infinity;
    // The base map's own sources: the ride waits for these, not for the terrain (flat ground for a
    // moment is fine; a blank one is not, and the terrain tiles come from far away).
    let baseSources: string[] = [];
    // 1 at full speed, down to TILE_WAIT_PACE while the map catches up with the camera.
    let pace = 1;
    // On the style, not "load": that waits for every tile in view, and a pitched camera over 3D
    // terrain sees dozens (half a minute on a slow line), with the ride standing still meanwhile.
    // The tiles fill in as it moves; a saved video waits for each frame's tiles anyway.
    map.on("style.load", () => {
      lightenStyle(map);
      baseSources = Object.entries(map.getStyle().sources)
        .filter(([, source]) => source.type === "vector")
        .map(([id]) => id);
      const dem = {
        type: "raster-dem" as const,
        tiles: [terrainTilesUrl()],
        tileSize: 256,
        encoding: "terrarium" as const,
        maxzoom: 13,
      };
      map.addSource("terrain-dem", dem);
      map.setTerrain({ source: "terrain-dem", exaggeration: 1.4 });
      if (!lowEnd) {
        map.addSource("hillshade-dem", dem);
        map.addLayer(
          {
            id: "hillshade",
            type: "hillshade",
            source: "hillshade-dem",
            paint: {
              "hillshade-exaggeration": dark ? 0.5 : 0.35,
              // On the dark map the hills shade towards black; on the light one, warm ink.
              "hillshade-shadow-color": dark ? "#000000" : "#3f3a2e",
              ...(dark ? { "hillshade-highlight-color": "#5a5448" } : {}),
            },
          },
          firstSymbolLayer(map),
        );
      }
      map.addSource("route", {
        type: "geojson",
        lineMetrics: true,
        data: { type: "Feature", geometry, properties: {} },
      });
      const round = { "line-cap": "round", "line-join": "round" } as const;
      map.addLayer({
        id: "route-casing",
        type: "line",
        source: "route",
        layout: round,
        paint: { "line-color": "#1b1a17", "line-width": 9, "line-opacity": 0.35 },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: round,
        paint: { "line-width": 5, "line-gradient": progressGradient(0) as never },
      });
      map.addSource("places", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: places.map((p) => ({
            ...point(p.location),
            properties: { color: categoryStyle(p.category).color },
          })),
        },
      });
      map.addLayer({
        id: "places",
        type: "circle",
        source: "places",
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 7,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });
      map.addSource("rider", { type: "geojson", data: point(pointAt(path, 0)) });
      map.addLayer({
        id: "rider-halo",
        type: "circle",
        source: "rider",
        paint: { "circle-radius": 16, "circle-color": "#0f766e", "circle-opacity": 0.25 },
      });
      map.addLayer({
        id: "rider",
        type: "circle",
        source: "rider",
        paint: {
          "circle-radius": 7,
          "circle-color": "#0f766e",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 3,
        },
      });
      if (reduced) {
        const lngs = coords.map((c) => c[0]);
        const lats = coords.map((c) => c[1]);
        map.fitBounds(
          [
            [Math.min(...lngs), Math.min(...lats)],
            [Math.max(...lngs), Math.max(...lats)],
          ],
          { padding: 60, pitch: 45, duration: 0 },
        );
      }
      layersReady = true;
      judgeFrom = performance.now() + WARM_UP_MS;
      setReady(true);
    });

    let frame = 0;
    let last = performance.now();
    let bearing = lookBearing(path, 0);
    let lastHud = 0;
    let lastShare = -1;
    let lastGradient = 0;
    let slowSince = 0;
    let slowMs = 0;
    let degrade = 0;
    // Under reduced motion the camera stays on the overview until the rider plays or scrubs.
    let following = !reduced;

    const tick = (now: number) => {
      const frameMs = now - last;
      const dt = Math.min(0.1, frameMs / 1000);
      last = now;
      if (!renderingRef.current && layersReady) {
        if (playingRef.current) {
          following = true;
          // Slow down, never stop, while the ground under the camera is still loading: a phone
          // that cannot keep up sees the map drawn instead of blank, and the motion stays smooth.
          const target = baseSources.every((id) => map.isSourceLoaded(id)) ? 1 : TILE_WAIT_PACE;
          pace += (target - pace) * Math.min(1, dt / 0.6);
          tRef.current = Math.min(1, tRef.current + (dt * speedRef.current * pace) / duration);
          if (tRef.current >= 1) setPlaying(false);
          dirty.current = true;

          // Drop detail if frames are slow: first sharpness, then the 3D terrain. Judged by the
          // time spent in slow frames, so a few long stalls count as much as many short ones.
          if (now < judgeFrom) slowSince = now;
          else if (frameMs > SLOW_FRAME_MS) slowMs += frameMs;
          if (now - slowSince > 2000) {
            if (slowSince > 0 && slowMs / (now - slowSince) > SLOW_SHARE && degrade < 2) {
              degrade++;
              // Already at one pixel per pixel: go straight to dropping the terrain.
              if (degrade === 1 && map.getPixelRatio() <= 1) degrade = 2;
              if (degrade === 1) map.setPixelRatio(1);
              else {
                map.setTerrain(null);
                if (map.getLayer("hillshade")) map.removeLayer("hillshade");
              }
              setSimplified(true);
            }
            slowSince = now;
            slowMs = 0;
          }
        }
        if (dirty.current) {
          const km = kmAtTime(path, tRef.current);
          const target = lookBearing(path, km);
          bearing = playingRef.current ? smoothAngle(bearing, target, dt, TURN_TAU_S) : target;
          if (following) {
            map.jumpTo({
              center: targetAt(path, km),
              bearing,
              pitch: FLY_PITCH,
              zoom: zoomAt(path, km),
              padding: chasePadding(map),
            });
          }
          (map.getSource("rider") as GeoJSONSource | undefined)?.setData(point(pointAt(path, km)));
          const share = km / path.totalKm;
          const settled = !playingRef.current || tRef.current >= 1;
          if (
            Math.abs(share - lastShare) > 0.0005 &&
            (settled || now - lastGradient >= GRADIENT_EVERY_MS)
          ) {
            map.setPaintProperty("route-line", "line-gradient", progressGradient(share) as never);
            lastShare = share;
            lastGradient = now;
          }
          // The turn has not settled until the camera faces the road.
          dirty.current = playingRef.current || Math.abs(target - bearing) > 0.5;
          if (now - lastHud > 100) {
            setHud({ km, t: tRef.current });
            lastHud = now;
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const onScrub = () => {
      following = true;
    };
    container.addEventListener("ride-scrub", onScrub);
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener("ride-scrub", onScrub);
      if (renderingRef.current) renderingRef.current.cancelled = true; // closing drops the video
      map.remove();
      mapRef.current = null;
    };
    // Set up once per open preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Focus starts on Close and returns on close. Escape, the still page behind and the inert page
  // are the dialog's own (Modal).
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    return () => opener?.focus();
  }, []);

  function scrubTo(km: number) {
    tRef.current = timeAtKm(path, km);
    dirty.current = true;
    box.current?.dispatchEvent(new Event("ride-scrub"));
    setHud({ km, t: tRef.current });
  }

  function togglePlay() {
    if (!playing && tRef.current >= 1) tRef.current = 0; // play again from the start
    dirty.current = true;
    setPlaying(!playing);
  }

  /** What a video frame shows at `km`: the same facts as the heads-up display. */
  frameTextRef.current = (atKm: number): FrameText => {
    const near = places
      .filter((p) => Math.abs(p.kmFromStart - atKm) <= CARD_WITHIN_KM)
      .sort((a, b) => Math.abs(a.kmFromStart - atKm) - Math.abs(b.kmFromStart - atKm))[0];
    const atClimb = profile ? climbAt(profile, atKm) : null;
    const ghat = ghats.some(([a, b]) => atKm >= a * path.totalKm && atKm <= b * path.totalKm);
    const lo = profile?.lowest.m ?? 0;
    const range = profile ? Math.max(200, profile.highest.m - lo) : 1;
    return {
      title: props.title,
      km: atKm,
      totalKm: path.totalKm,
      height: profile ? formatMetres(elevationAt(profile, atKm)) : null,
      chips: [
        ...(ghat ? ["Ghat"] : []),
        ...(atClimb
          ? [`${atClimb.dir === "up" ? "Climbing" : "Descending"} ${atClimb.gradePct}%`]
          : []),
      ],
      place: near
        ? {
            name: near.name,
            line: `${categoryStyle(near.category).name} · km ${Math.round(near.kmFromStart)} · ${detourLabel(near.detourKm)}`,
            color: categoryStyle(near.category).color,
          }
        : null,
      share: atKm / path.totalKm,
      profile: profile
        ? profile.points.map(([k, m]): [number, number] => [k / path.totalKm, (m - lo) / range])
        : null,
      credits: renderingRef.current?.credits ?? "",
      brand: `Planned on Triplan · ${window.location.host}`,
    };
  };

  /**
   * Renders the whole ride as a 9:16 video of VIDEO_SECONDS, frame by frame: each frame sets the
   * camera, waits for the map to finish drawing (tiles included) and is encoded at its own
   * timestamp, so the video is smooth and exactly that long on any device.
   */
  async function startRecording() {
    const map = mapRef.current;
    if (!map || renderingRef.current) return;
    const size = videoSize(lowEndDevice());
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const job = {
      cancelled: false,
      credits:
        box.current?.querySelector(".maplibregl-ctrl-attrib-inner")?.textContent?.trim() ||
        `© OpenStreetMap contributors · ${TERRAIN_CREDIT_SHORT}`,
    };
    renderingRef.current = job;
    setPlaying(false);
    setRecord({ status: "recording", progress: 0 });
    // The map becomes a portrait frame as large as the screen allows.
    const width = Math.min(window.innerWidth, (window.innerHeight * 9) / 16);
    setPortrait({ width, height: (width * 16) / 9 });
    let writer: VideoWriter | null = null;
    try {
      writer = await createVideoWriter(canvas, VIDEO_FPS, VIDEO_BITRATE);
      if (!writer) throw new Error("This browser cannot encode video");
      await nextFrame();
      await nextFrame();
      map.resize();
      const fonts = canvasFonts();
      const frames = VIDEO_SECONDS * VIDEO_FPS;
      let bearing = lookBearing(path, 0);
      for (let i = 0; i < frames && !job.cancelled; i++) {
        const t = i / (frames - 1);
        const atKm = kmAtTime(path, t);
        bearing = smoothAngle(bearing, lookBearing(path, atKm), 1 / VIDEO_FPS, TURN_TAU_S);
        map.jumpTo({
          center: targetAt(path, atKm),
          bearing,
          pitch: FLY_PITCH,
          zoom: zoomAt(path, atKm),
          padding: chasePadding(map),
        });
        (map.getSource("rider") as GeoJSONSource | undefined)?.setData(point(pointAt(path, atKm)));
        map.setPaintProperty(
          "route-line",
          "line-gradient",
          progressGradient(atKm / path.totalKm) as never,
        );
        await settle(map);
        // Drawn in the render event, while the map's drawing buffer still holds the frame.
        await new Promise<void>((resolve) => {
          map.once("render", () => {
            drawFrame(ctx, map.getCanvas(), frameTextRef.current(atKm), fonts);
            resolve();
          });
          map.triggerRepaint();
        });
        await writer.addFrame(i);
        if (i % 15 === 0) {
          setRecord({ status: "recording", progress: i / frames });
          setHud({ km: atKm, t });
        }
      }
      if (job.cancelled) {
        await writer.cancel();
        setRecord({ status: "idle" });
      } else {
        const blob = await writer.finish();
        const name = storyFileName(props.title)
          .replace(/^story-/, "ride-")
          .replace(/\.png$/, `.${writer.extension}`);
        setRecord({
          status: "done",
          url: URL.createObjectURL(blob),
          file: new File([blob], name, { type: blob.type }),
        });
      }
    } catch (err) {
      console.warn("The ride video failed", err);
      await writer?.cancel().catch(() => undefined);
      setRecord({ status: "error", message: tr("rides.pvFailed") });
    } finally {
      if (renderingRef.current === job) renderingRef.current = null;
      setPortrait(null);
      dirty.current = true;
    }
  }

  function cancelRecording() {
    if (renderingRef.current) renderingRef.current.cancelled = true;
  }

  function closeVideo() {
    if (record.status === "done") URL.revokeObjectURL(record.url);
    setRecord({ status: "idle" });
  }

  // The map redraws at its new size when it turns portrait for a recording, and back.
  useEffect(() => {
    const frame = requestAnimationFrame(() => mapRef.current?.resize());
    return () => cancelAnimationFrame(frame);
  }, [portrait]);

  const km = hud.km;
  const height = profile ? elevationAt(profile, km) : null;
  const climb = profile ? climbAt(profile, km) : null;
  const inGhat = ghats.some(([a, b]) => km >= a * path.totalKm && km <= b * path.totalKm);
  const card = places
    .filter((p) => Math.abs(p.kmFromStart - km) <= CARD_WITHIN_KM)
    .sort((a, b) => Math.abs(a.kmFromStart - km) - Math.abs(b.kmFromStart - km))[0];

  return (
    <Modal
      label={tr("rides.pvLabel", { title: props.title })}
      onClose={onClose}
      className="bg-stone-900 text-stone-900"
    >
      {/* MapLibre makes its container position: relative, so it fills an absolute box. */}
      <div
        className={portrait ? "absolute top-1/2 left-1/2 -translate-1/2" : "absolute inset-0"}
        style={portrait ?? undefined}
      >
        <div ref={box} className="h-full w-full" />
      </div>

      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-100 p-6 text-center">
          <p className="max-w-sm text-base">{tr("rides.pvNoWebgl")}</p>
        </div>
      )}
      {!ready && !failed && (
        <p className="absolute inset-x-0 top-1/2 text-center text-sm text-stone-100">
          {tr("rides.pvLoading")}
        </p>
      )}

      {/* Heads-up display */}
      <div className="pointer-events-none absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 flex max-w-[calc(100%-6rem)] flex-col gap-1.5">
        <div className="rounded-2xl bg-white/90 px-3.5 py-2.5 shadow-sm backdrop-blur-md">
          <p className="font-display truncate text-base leading-tight font-bold">{props.title}</p>
          <p className="mt-0.5 text-sm text-stone-600">
            {fillParts(tr("rides.pvKmOf"), {
              km: (
                <span className="tabular font-mono font-semibold text-stone-900" data-hud-km>
                  {km.toFixed(1)}
                </span>
              ),
              total: <span className="tabular font-mono">{path.totalKm.toFixed(0)}</span>,
            })}
            {height !== null && (
              <>
                {" · "}
                <span className="tabular font-mono font-semibold text-stone-900">
                  {formatMetres(height)}
                </span>
              </>
            )}
          </p>
        </div>
        {(inGhat || climb) && (
          <p className="flex gap-1.5">
            {inGhat && (
              <span className="bg-ghat rounded-full px-2.5 py-1 text-xs font-bold text-white">
                {tr("prof.ghat")}
              </span>
            )}
            {climb && (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold shadow-sm">
                {tr(climb.dir === "up" ? "rides.pvClimbing" : "rides.pvDescending", {
                  pct: climb.gradePct,
                })}
              </span>
            )}
          </p>
        )}
      </div>

      <button
        ref={closeButton}
        type="button"
        onClick={onClose}
        aria-label={tr("rides.pvClose")}
        className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-xl font-bold shadow-sm backdrop-blur-md"
      >
        ×
      </button>

      {/* Controls, with the card of the place the camera is passing just above them */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-gradient-to-t from-black/60 to-transparent px-3 pt-8 pb-[calc(2.75rem+env(safe-area-inset-bottom))] sm:pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
        {/* The place the camera is passing */}
        {card && (
          <div
            key={card.id}
            className="animate-rise pointer-events-none flex max-w-full items-center gap-3 self-start rounded-2xl bg-white/95 p-2.5 pr-4 shadow-md"
            data-card={card.name}
          >
            {card.thumbUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- remote photo, already sized
              <img
                src={card.thumbUrl}
                alt=""
                className="h-14 w-14 shrink-0 rounded-xl object-cover"
              />
            )}
            <span className="min-w-0">
              <span className="block truncate font-bold">{card.name}</span>
              <span className="flex items-center gap-1.5 text-sm text-stone-600">
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-full"
                  style={{ background: categoryStyle(card.category).color }}
                />
                {categoryWords(tr, card.category)} · km {Math.round(card.kmFromStart)} ·{" "}
                {detourWords(tr, card.detourKm)}
              </span>
            </span>
          </div>
        )}
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl bg-white/92 p-3 shadow-md backdrop-blur-md">
          <ScrubTrack
            profile={profile}
            totalKm={path.totalKm}
            km={km}
            onScrub={(k) => {
              if (playing) setPlaying(false);
              scrubTo(k);
            }}
          />
          {/* Wraps on narrow phones: "Save video" moves to its own line. */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="bg-brand inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white max-[359px]:px-0"
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
              {/* Below 360 px the icon alone, so the speeds stay on its row. */}
              <span className="max-[359px]:sr-only">
                {tr(playing ? "rides.pvPause" : hud.t >= 1 ? "rides.pvReplay" : "rides.pvPlay")}
              </span>
            </button>
            <div
              role="group"
              aria-label={tr("rides.pvSpeed")}
              className="flex rounded-xl bg-stone-100 p-1"
            >
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => setSpeed(s)}
                  className={`tabular min-h-11 min-w-11 rounded-lg px-2 font-mono text-sm md:min-h-9 md:min-w-10 ${
                    speed === s ? "bg-stone-900 font-bold text-white" : ""
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
            {simplified && (
              <span className="hidden text-xs text-stone-600 sm:inline">
                {tr("rides.pvSimplified")}
              </span>
            )}
            {canRecord && ready && record.status !== "recording" && (
              <button
                type="button"
                onClick={startRecording}
                className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 px-3 text-sm font-bold"
              >
                <span aria-hidden className="h-3 w-3 rounded-full bg-red-600" />
                {tr("rides.pvSave")}
              </button>
            )}
          </div>
          {record.status === "recording" && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl bg-stone-900 px-3 py-2 text-sm text-white"
            >
              <span aria-hidden className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
              <span className="flex-1">
                {fillParts(tr("rides.pvMaking", { s: VIDEO_SECONDS }), {
                  pct: (
                    <span className="tabular font-mono">
                      {record.status === "recording" ? Math.round(record.progress * 100) : 0}%
                    </span>
                  ),
                })}
              </span>
              <button
                type="button"
                onClick={cancelRecording}
                className="min-h-11 rounded-lg px-3 font-bold underline md:min-h-9"
              >
                {tr("rides.cancel")}
              </button>
            </div>
          )}
          {record.status === "error" && (
            <p role="alert" className="text-sm text-red-700">
              {record.message}
            </p>
          )}
        </div>
      </div>

      {record.status === "done" && (
        <SavedVideo url={record.url} file={record.file} title={props.title} onClose={closeVideo} />
      )}
    </Modal>
  );
}

/** The finished video: play it back, then share it (as a file) or download it. */
function SavedVideo({
  url,
  file,
  title,
  onClose,
}: {
  url: string;
  file: File;
  title: string;
  onClose: () => void;
}) {
  const t = useT();
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  function download() {
    trackEvent("video_saved");
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
  }
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-4">
      <div
        role="group"
        aria-label={t("rides.pvVideo")}
        className="flex max-h-full w-full max-w-sm flex-col gap-3 rounded-2xl bg-white p-4 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">{t("rides.pvVideo")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("rides.pvCloseVideo")}
            className="flex h-11 w-11 items-center justify-center rounded-full text-xl hover:bg-stone-100"
          >
            ×
          </button>
        </div>
        <video
          src={url}
          controls
          playsInline
          muted
          className="aspect-[9/16] max-h-[60vh] w-full rounded-xl bg-stone-900 object-contain"
        />
        <div className="flex gap-2">
          {canShare && (
            <button
              type="button"
              onClick={() =>
                void navigator
                  .share({ files: [file], title, text: t("rides.pvShareText", { title }) })
                  .catch(() => undefined)
              }
              className="bg-brand min-h-12 flex-1 rounded-xl px-4 font-bold text-white"
            >
              {t("share.share")}
            </button>
          )}
          <button
            type="button"
            onClick={download}
            className="min-h-12 flex-1 rounded-xl border border-stone-300 px-4 font-bold"
          >
            {t("story.download")}
          </button>
        </div>
        <p className="text-xs text-stone-600">
          {file.type.includes("mp4") ? "MP4" : "WebM"} · {Math.round(file.size / 100_000) / 10} MB ·{" "}
          {t("rides.pvCredits")}
        </p>
      </div>
    </div>
  );
}

/** The scrubber: a range input over a small elevation profile that fills as the ride goes on. */
function ScrubTrack({
  profile,
  totalKm,
  km,
  onScrub,
}: {
  profile: ElevationProfile | null;
  totalKm: number;
  km: number;
  onScrub: (km: number) => void;
}) {
  const t = useT();
  const share = totalKm > 0 ? km / totalKm : 0;
  let area: string | null = null;
  if (profile) {
    const lo = profile.lowest.m;
    const range = Math.max(200, profile.highest.m - lo);
    const pts = profile.points.map(
      ([k, m]) =>
        `${((k / totalKm) * 100).toFixed(2)},${(40 - ((m - lo) / range) * 34).toFixed(2)}`,
    );
    area = `M0,40L${pts.join("L")}L100,40Z`;
  }
  return (
    <div className="relative h-10">
      {area && (
        <svg
          viewBox="0 0 100 40"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden
        >
          <defs>
            <clipPath id="ride-done">
              <rect x={0} y={0} width={share * 100} height={40} />
            </clipPath>
          </defs>
          <path d={area} fill="#cfc8ba" />
          <path d={area} fill="#0f766e" clipPath="url(#ride-done)" />
        </svg>
      )}
      {!area && (
        <div
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-stone-300"
        >
          <div className="bg-brand h-full rounded-full" style={{ width: `${share * 100}%` }} />
        </div>
      )}
      <input
        type="range"
        min={0}
        max={Math.round(totalKm * 10)}
        value={Math.round(km * 10)}
        onChange={(e) => onScrub(Number(e.target.value) / 10)}
        aria-label={t("rides.pvPosition")}
        aria-valuetext={t("rides.pvKmOf", { km: km.toFixed(1), total: totalKm.toFixed(0) })}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-stone-900"
        style={{ left: `${share * 100}%` }}
      />
    </div>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden fill="currentColor">
      <path d="M4 2.5v11l9-5.5z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden fill="currentColor">
      <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />
    </svg>
  );
}
