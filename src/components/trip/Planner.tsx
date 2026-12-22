"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DynamicMapView as MapView, DynamicOfflineMapView } from "@/components/map/DynamicMapView";
import { getPack, putLastTrip, type SavedPack } from "@/components/offline/packStore";
import { SavePack } from "@/components/offline/SavePack";
import { rideTogetherEnabled } from "@/components/ride/rideEnabled";
import type { MapStop } from "@/components/map/types";
import { PlaceFilters } from "@/components/place/PlaceFilters";
import { PlaceList } from "@/components/place/PlaceList";
import { PlacePanel } from "@/components/place/PlacePanel";
import { placeRowId } from "@/components/place/PlaceRow";
import { LoadStreak } from "@/components/motion/LoadStreak";
import { useListTurn } from "@/components/place/useListTurn";
import { usePlacesAlong } from "@/components/place/usePlacesAlong";
import { BottomSheet, SHEET_SNAPS, type SheetSnap } from "@/components/ui/BottomSheet";
import { DynamicRidePreview } from "@/components/ride/DynamicRidePreview";
import { FamousRidesStrip } from "@/components/ride/FamousRidesStrip";
import { PreviewButton } from "@/components/ride/PreviewButton";
import { useDayPlan } from "@/components/route/useDayPlan";
import { useRouteAlerts } from "@/components/route/useRouteAlerts";
import { useRoadReports } from "@/components/route/useRoadReports";
import { useRouteRules } from "@/components/route/useRouteRules";
import { useSafetyAlong } from "@/components/route/useSafetyAlong";
import { useRouteProfiles } from "@/components/route/useRouteProfiles";
import { RetryAlert } from "@/components/ui/RetryAlert";
import { useMediaQuery } from "@/components/ui/useMediaQuery";
import { alertsForRide } from "@/lib/alerts";
import { planBreaks } from "@/lib/breaks";
import { categoryStyle } from "@/lib/categories";
import { pointAtKm, type LngLat } from "@/lib/geo";
import { googleMapsTripUrl, MAX_GOOGLE_WAYPOINTS } from "@/lib/googleMaps";
import { gpxFileName, sliceLine, tripGpx } from "@/lib/gpx";
import { DEFAULT_RIDE_HOURS, routeTimeline, suggestDays, type RideHours } from "@/lib/multiDay";
import { isSight, pickStops, stopMinutes, type StopBudgetMin } from "@/lib/pickStops";
import { newRoomId, rideRoomPath } from "@/lib/rideRoom";
import {
  BEST_PER_STRETCH,
  bestAlongRoute,
  STRETCH_KM,
  type ListMix,
  ROUTE_ID_PATTERN,
  type PlaceAlong,
} from "@/lib/places";
import { defaultDeparture, fromDateTimeLocal } from "@/lib/rideCheck";
import type { SafetyKind } from "@/lib/safety";
import { ridePlannerUrl, type GalleryPreview, type RideSummary } from "@/lib/rides";
import { SITE_NAME, tripHeadline } from "@/lib/site";
import { planSunsetStops } from "@/lib/sunset";
import { trackEvent } from "@/lib/track";
import type { SavedTrip, TripPlan } from "@/lib/savedTrip";
import {
  type CorridorKm,
  makeLoop,
  MAX_VIA_STOPS,
  rideBack,
  type RouteOption,
  stopIndexAt,
  type Vehicle,
  viaInsertIndex,
} from "@/lib/trip";
import { parseTripUrl, serializeTripUrl, type DetourLimitKm, type UrlStop } from "@/lib/tripUrl";
import { AddToTrip, type PlaceInTrip } from "./AddToTrip";
import { PackingList } from "./PackingList";
import { useSharedIntake } from "./useSharedIntake";
import { AfterTheRide } from "./AfterTheRide";
import { AskRoute } from "./AskRoute";
import { fillParts } from "@/components/i18n/fillParts";
import { useT } from "@/components/i18n/LangProvider";
import { LogThisRide } from "./LogThisRide";
import { askForReviews, placesAtStops } from "@/lib/afterRide";
import { GoogleMapsBar } from "./GoogleMapsBar";
import { OpenRideFile } from "./OpenRideFile";
import { PlannerHeader } from "./PlannerHeader";
import { RoadStrip } from "./RoadStrip";
import { RouteCards } from "./RouteCards";
import { StopPicker } from "./StopPicker";
import type { MapBias } from "./StopInput";
import { TripForm, type StopDraft } from "./TripForm";
import { FeatureShelf } from "./FeatureShelf";
import { TripSaveBar } from "./TripSaveBar";
import { chipOff } from "@/components/ui/chips";
import { MarkRide } from "@/components/ride/MarkRide";
import { communityEnabled } from "@/lib/community/enabled";
import { matchFamousRide } from "@/lib/rideMatch";
import { hasBike } from "@/lib/myBike";
import { useMyBike } from "./useMyBike";

// Panels that show only once a route is on screen (or only with the AI key) load then, not with
// the planner: the chart, the day split, safety stops, the ride check and the story poster.
const RouteProfile = dynamic(() =>
  import("@/components/route/RouteProfile").then((m) => m.RouteProfile),
);
const DaySplit = dynamic(() => import("@/components/route/DaySplit").then((m) => m.DaySplit));
const SafetyStops = dynamic(() =>
  import("@/components/route/SafetyStops").then((m) => m.SafetyStops),
);
const RouteAlerts = dynamic(() =>
  import("@/components/route/RouteAlerts").then((m) => m.RouteAlerts),
);
const RideCheck = dynamic(() => import("./RideCheck").then((m) => m.RideCheck));
const StoryShare = dynamic(() => import("@/components/ride/StoryShare").then((m) => m.StoryShare));
const PlainWordsBox = dynamic(() => import("./PlainWordsBox").then((m) => m.PlainWordsBox));

/** Height of the header floating over the map on phones, kept clear when framing the route. */
const FLOATING_HEADER_PX = 72;

/** Places in a GPX file at most: GPS units slow down with thousands of waypoints. */
const MAX_GPX_PLACES = 300;

let nextId = 0;
const newId = () => `stop-${++nextId}`;

function draft(s: UrlStop | null): StopDraft {
  return { id: newId(), label: s?.label ?? "", location: s?.location ?? null };
}

type RouteState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; routes: RouteOption[] }
  | { status: "error"; message: string };

interface Props {
  /** A saved trip to open (/trips/[id]). */
  savedTrip?: SavedTrip | null;
  /** Rides offered as "Try a famous ride" while there is no trip. */
  famousRides?: RideSummary[];
  /** A credited photo per ride slug, where we have one. */
  famousRidePhotos?: Record<string, GalleryPreview>;
  /** Whether "plan in plain words" is switched on (the AI key is set). */
  aiEnabled?: boolean;
  /** Riders can post road reports (ALTCHA_HMAC_KEY is set on the server). */
  postsOpen?: boolean;
}

export function Planner({
  savedTrip = null,
  famousRides = [],
  famousRidePhotos = {},
  aiEnabled = false,
  postsOpen = false,
}: Props) {
  const searchParams = useSearchParams();
  const t = useT();
  const [initial] = useState(() => {
    const fromUrl = parseTripUrl(new URLSearchParams(searchParams.toString()));
    // A saved trip opens as saved, unless the URL already holds the planner's state (a reload).
    if (!savedTrip || fromUrl.from || fromUrl.to) return fromUrl;
    const [from, ...via] = savedTrip.stops;
    const to = via.pop();
    return {
      ...fromUrl,
      from: from ?? null,
      via,
      to: to ?? null,
      vehicle: savedTrip.vehicle,
      corridorKm: savedTrip.corridorKm,
      ...(savedTrip.myBike ? { myBike: savedTrip.myBike } : {}),
    };
  });
  const [saved, setSaved] = useState<SavedTrip | null>(savedTrip);
  // Reopening a saved trip selects the route option it was saved with, once.
  const preferredRouteId = useRef(savedTrip?.routeId ?? null);
  const [openPlace, setOpenPlace] = useState<PlaceAlong | null>(null);
  // Places ticked to open in Google Maps as stops, with the trip.
  const [picked, setPicked] = useState<PlaceAlong[]>([]);
  const [stops, setStops] = useState<StopDraft[]>(() => [
    draft(initial.from),
    ...initial.via.map(draft),
    draft(initial.to),
  ]);
  const [vehicle, setVehicle] = useState<Vehicle>(initial.vehicle);
  // "My bike": the link's or saved trip's, else the rider's own (useMyBike); kept in the link.
  const {
    bike: myBike,
    setBike: setMyBike,
    kept: myBikeKept,
  } = useMyBike(vehicle, initial.myBike ?? null);
  const [corridorKm, setCorridorKm] = useState<CorridorKm>(initial.corridorKm);
  const [categories, setCategories] = useState<string[]>(initial.categories);
  const [maxDetourKm, setMaxDetourKm] = useState<DetourLimitKm | null>(initial.maxDetourKm);
  // Popular ↔ Offbeat on the best-stops list.
  const [mix, setMix] = useState<ListMix>("mixed");
  // The multi-day split: riding hours a day (null = the vehicle's default) and days (null = as
  // many as the route needs).
  const [rideHours, setRideHours] = useState<RideHours | null>(initial.rideHours);
  const [dayCount, setDayCount] = useState<number | null>(initial.days);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [routeState, setRouteState] = useState<RouteState>({ status: "idle" });
  // A ride opened from a GPX, KML or TCX file, or a trip saved for offline: it stands in for
  // routing while the stops are still the same (changing the vehicle keeps it; changing a stop
  // routes as usual).
  const [uploaded, setUploaded] = useState<{
    route: RouteOption;
    stopsKey: string;
    kind: "gpx" | "pack";
  } | null>(null);
  // A trip saved for offline (?pack=<route id>), read from this phone once.
  const [pack, setPack] = useState<SavedPack | null>(null);
  const [packPending, setPackPending] = useState<string | null>(() => {
    // Only looked up in this phone's own storage, so any short id will do.
    const id = searchParams.get("pack");
    return id && /^[\w-]{1,80}$/.test(id) ? id : null;
  });
  // A reload or shared link of an opened ride (?gpx=<route id>), loaded once.
  const [gpxPending, setGpxPending] = useState<string | null>(() => {
    const id = searchParams.get("gpx");
    return id && ROUTE_ID_PATTERN.test(id) ? id : null;
  });
  const [gpxExpired, setGpxExpired] = useState(false);
  // Bumped by "Try again" after a routing error.
  const [routeAttempt, setRouteAttempt] = useState(0);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [hoverPlaceId, setHoverPlaceId] = useState<string | null>(null);
  // When the rider sets off, for the ride check and the weather on the way. Local time.
  const [departure, setDeparture] = useState(() => defaultDeparture());
  // Where the map is looking, to bias place suggestions. Starts at the initial map view's centre.
  const [mapBias, setMapBias] = useState<MapBias>({ center: [76.75, 15.05], zoom: 5 });

  const isDesktop = useMediaQuery("(min-width: 768px)");
  // Wide enough for the places in a column of their own, next to the routes.
  const isWide = useMediaQuery("(min-width: 1024px)");
  // A touch screen: typing brings up an on-screen keyboard.
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(1);
  // On mobile the form folds away once a full trip is loaded, leaving room for the map.
  const [formOpen, setFormOpen] = useState(() => !(initial.from && initial.to));
  // A stop field has focus: on phones the sheet steps aside for the keyboard and suggestions.
  const [typing, setTyping] = useState(false);

  // Keep the trip in the URL so it can be shared. replaceState avoids a server round trip.
  const first = stops[0];
  const last = stops[stops.length - 1];
  const query = serializeTripUrl({
    from: first?.location ? { label: first.label, location: first.location } : null,
    via: stops
      .slice(1, -1)
      .filter((s) => s.location)
      .map((s) => ({ label: s.label, location: s.location! })),
    to: last?.location ? { label: last.label, location: last.location } : null,
    vehicle,
    corridorKm,
    categories,
    maxDetourKm,
    rideHours,
    days: dayCount,
    myBike: hasBike(myBike) ? myBike : undefined,
  });
  const stopsKey = JSON.stringify(stops.map((s) => s.location));
  const rideOpen = uploaded !== null && uploaded.stopsKey === stopsKey;
  const packOpen = rideOpen && uploaded.kind === "pack" && pack !== null;
  const fullQuery = rideOpen ? `${query}&${uploaded.kind}=${uploaded.route.id}` : query;
  useEffect(() => {
    if (window.location.search !== `?${fullQuery}`) {
      window.history.replaceState(null, "", `?${fullQuery}`);
    }
  }, [fullQuery]);

  const stopsKeyRef = useRef(stopsKey);
  stopsKeyRef.current = stopsKey;
  useEffect(() => {
    if (!gpxPending) return;
    const ctrl = new AbortController();
    fetch(`/api/route/upload?id=${gpxPending}`, { signal: ctrl.signal })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { route?: RouteOption };
        if (data.route) {
          setUploaded({ route: data.route, stopsKey: stopsKeyRef.current, kind: "gpx" });
        } else setGpxExpired(true);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setGpxExpired(true);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setGpxPending(null);
      });
    return () => ctrl.abort();
  }, [gpxPending]);

  useEffect(() => {
    if (!packPending) return;
    let live = true;
    getPack(packPending)
      .then((p) => {
        if (!live || !p) return;
        const next = p.stops.map((s) => draft(s));
        setPack(p);
        setStops(next);
        setVehicle(p.vehicle);
        setUploaded({
          route: p.route,
          stopsKey: JSON.stringify(next.map((s) => s.location)),
          kind: "pack",
        });
      })
      .catch(() => undefined)
      .finally(() => live && setPackPending(null));
    return () => {
      live = false;
    };
  }, [packPending]);

  function openRide(route: RouteOption, name: string | null) {
    const coords = route.geometry.coordinates as LngLat[];
    const label = name ?? t("ui.planner.yourRide");
    const next = [
      draft({ label: t("ui.planner.startOf", { label }), location: coords[0]! }),
      draft({ label: t("ui.planner.endOf", { label }), location: coords.at(-1)! }),
    ];
    setUploaded({
      route: name ? { ...route, viaLabel: name } : route,
      stopsKey: JSON.stringify(next.map((s) => s.location)),
      kind: "gpx",
    });
    setGpxExpired(false);
    setStops(next);
    setPicked([]);
    trackEvent("gpx_opened");
  }

  // Route whenever start and destination are set. Unresolved via stops are skipped.
  const routeBody = useMemo(
    () =>
      first?.location && last?.location
        ? JSON.stringify({
            stops: stops.flatMap((s) =>
              s.location ? [{ label: s.label, location: s.location }] : [],
            ),
            vehicle,
          })
        : null,
    // first and last are derived from stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stops, vehicle],
  );

  useEffect(() => {
    if (gpxPending || packPending) {
      setRouteState({ status: "loading" });
      return;
    }
    if (rideOpen) {
      setRouteState({ status: "ok", routes: [uploaded.route] });
      setSelectedRouteId(uploaded.route.id);
      setActivePlaceId(null);
      return;
    }
    if (!routeBody) {
      setRouteState({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setRouteState({ status: "loading" });
    fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: routeBody,
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as { routes?: RouteOption[]; error?: string };
        if (!res.ok || !data.routes) throw new Error(data.error ?? `HTTP ${res.status}`);
        setRouteState({ status: "ok", routes: data.routes });
        const preferred = data.routes.find((r) => r.id === preferredRouteId.current);
        preferredRouteId.current = null;
        setSelectedRouteId((preferred ?? data.routes[0])?.id ?? null);
        setActivePlaceId(null);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setRouteState({
          status: "error",
          message: err instanceof Error ? err.message : t("e.routingFailed"),
        });
      });
    return () => ctrl.abort();
    // uploaded is read only when rideOpen says it matches the stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeBody, routeAttempt, rideOpen, gpxPending, packPending]);

  const routes = routeState.status === "ok" ? routeState.routes : [];
  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? null;
  // With a saved pack open, its places and safety stops stand in for the network's.
  const livePlaces = usePlacesAlong(packOpen ? null : selectedRoute, corridorKm);
  const packPlaces = packOpen ? pack.places : null;
  const placesState = useMemo<typeof livePlaces>(
    () => (packPlaces ? { status: "ok", places: packPlaces } : livePlaces),
    [packPlaces, livePlaces],
  );
  const profiles = useRouteProfiles(routes, selectedRouteId);
  const climbM = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(profiles).flatMap(([id, p]) =>
          p.status === "ok" ? [[id, p.profile.ascentM]] : [],
        ),
      ),
    [profiles],
  );
  // The elevation chart's scrubber, for the selected route only.
  const [scrub, setScrub] = useState<{ routeId: string; km: number } | null>(null);
  const scrubKm = scrub && scrub.routeId === selectedRouteId ? scrub.km : null;
  // Safety stops along the selected route, and the kind picked to list and pin.
  const liveSafety = useSafetyAlong(packOpen ? null : selectedRoute);
  const safety: typeof liveSafety =
    packOpen && pack.safety ? { status: "ok", summary: pack.safety } : liveSafety;
  const [safetyPick, setSafetyPick] = useState<{ routeId: string; kind: SafetyKind } | null>(null);
  const safetyKind = safetyPick && safetyPick.routeId === selectedRouteId ? safetyPick.kind : null;
  const servicePins =
    safety.status === "ok" && safetyKind
      ? safety.summary.points.filter((p) => p.kind === safetyKind)
      : undefined;
  // Official alerts on the selected route, kept to those in force while the rider is out.
  const alerts = useRouteAlerts(selectedRoute);
  // Night bans, permits, e-passes and fees on the selected route.
  const rules = useRouteRules(selectedRoute);
  // Riders' road reports on the selected route (approved, in force).
  const roadReports = useRoadReports(packOpen ? null : selectedRoute);
  // Food, coffee and fuel within 2 km, open places too; the break planner keeps those within 1 km.
  const liveBreakPlaces = usePlacesAlong(
    packOpen ? null : selectedRoute,
    2,
    ["coffee", "food", "fuel"],
    true,
  );
  const packBreakPlaces = packOpen ? pack.breakPlaces : null;
  const breakPlaces = useMemo<typeof liveBreakPlaces>(
    () => (packBreakPlaces ? { status: "ok", places: packBreakPlaces } : liveBreakPlaces),
    [packBreakPlaces, liveBreakPlaces],
  );
  // The last trip planned stays on this phone (G4 F2): with no signal, the offline page and Trips
  // open it like a pack, without a map of its own. Written a second after it settles.
  const lastTitle = tripHeadline(stops.flatMap((st) => (st.location ? [st.label] : [])));
  useEffect(() => {
    if (packOpen || !selectedRoute || placesState.status !== "ok") return;
    const places = placesState.places;
    const timer = setTimeout(() => {
      void putLastTrip({
        title: lastTitle,
        savedAt: new Date().toISOString(),
        maxZoom: 13,
        vehicle,
        query,
        stops: stops.flatMap((s) => (s.location ? [{ label: s.label, location: s.location }] : [])),
        route: selectedRoute,
        places,
        breakPlaces: breakPlaces.status === "ok" ? breakPlaces.places : null,
        safety: safety.status === "ok" ? safety.summary : null,
      }).catch(() => undefined);
    }, 1000);
    return () => clearTimeout(timer);
    // stops and query change with the trip; the route and the loaded answers decide when to write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packOpen, selectedRoute, placesState, breakPlaces, safety]);
  const rideAlerts = useMemo(
    () =>
      alerts.status === "ok" && selectedRoute
        ? alertsForRide(alerts.alerts, fromDateTimeLocal(departure), selectedRoute.durationMin)
        : [],
    [alerts, departure, selectedRoute],
  );
  const hoursPerDay = rideHours ?? DEFAULT_RIDE_HOURS[vehicle];
  const suggestedDays = selectedRoute ? suggestDays(selectedRoute.durationMin, hoursPerDay) : 1;
  const days = dayCount ?? suggestedDays;
  const dayState = useDayPlan(selectedRoute, hoursPerDay, dayCount, days > 1);
  const dayPlan =
    days > 1 && dayState.status === "ok" && dayState.routeId === selectedRouteId
      ? dayState.plan
      : null;
  const nights = dayPlan ? dayPlan.legs.slice(0, -1).map((l) => l.end) : [];
  // When the rider is where: the start time, the route's timeline and the day split.
  const rideTiming = useMemo(() => {
    const departAt = fromDateTimeLocal(departure);
    if (!selectedRoute || !departAt) return null;
    const timeline =
      rules.status === "ok" && rules.timeline
        ? rules.timeline
        : routeTimeline(undefined, selectedRoute.distanceKm, selectedRoute.durationMin);
    return {
      departAt,
      timeline,
      days: dayPlan?.legs.map((l) => ({ fromKm: l.fromKm, toKm: l.toKm })),
    };
  }, [selectedRoute, departure, rules, dayPlan]);
  const breakPlan = useMemo(
    () =>
      rideTiming && breakPlaces.status === "ok" ? planBreaks(breakPlaces.places, rideTiming) : null,
    [rideTiming, breakPlaces],
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  const mapCursor =
    scrubKm !== null && selectedRoute
      ? pointAtKm(selectedRoute.geometry.coordinates as LngLat[], scrubKm)
      : null;

  // Category and detour filters apply in the browser; the list is already ordered by km. While
  // the same route reloads (a wider corridor), its places stay on screen, dimmed.
  const refreshing = placesState.status === "loading" && placesState.previous !== undefined;
  const allPlaces = useMemo(
    () =>
      placesState.status === "ok"
        ? placesState.places
        : placesState.status === "loading"
          ? (placesState.previous ?? [])
          : [],
    [placesState],
  );
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>(categories.map((c) => [c, 0]));
    for (const p of allPlaces) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [allPlaces, categories]);
  const places = useMemo(() => {
    const matching = allPlaces.filter(
      (p) =>
        (categories.length === 0 || categories.includes(p.category)) &&
        (maxDetourKm === null || p.detourKm <= maxDetourKm),
    );
    // No category picked: the best stops only. A picked category shows every place in it.
    return categories.length === 0
      ? bestAlongRoute(matching, mix, selectedRoute?.distanceKm)
      : matching;
  }, [allPlaces, categories, maxDetourKm, mix, selectedRoute?.distanceKm]);
  // Switching route or filter turns the list from that side (docs/08 "Motion").
  const turn = useListTurn(
    {
      routeIndex: Math.max(
        0,
        routes.findIndex((r) => r.id === selectedRouteId),
      ),
      filterKey: `${categories.join(",")}|${maxDetourKm ?? ""}|${mix}`,
      filterRank: categories.length + (maxDetourKm === null ? 0 : 1),
    },
    routes.map((r) => r.id).join(","),
  );
  // A viewpoint, peak, beach or lake to end each day at, before sunset.
  const sunsets = useMemo(
    () =>
      rideTiming && placesState.status === "ok" ? planSunsetStops(allPlaces, rideTiming) : null,
    [rideTiming, placesState.status, allPlaces],
  );
  const hiddenCount =
    categories.length === 0
      ? allPlaces.filter((p) => maxDetourKm === null || p.detourKm <= maxDetourKm).length -
        places.length
      : 0;

  function addStop() {
    const s = draft(null);
    setStops((prev) => [...prev.slice(0, -1), s, ...prev.slice(-1)]);
    setFocusId(s.id);
  }

  function openPlaceDetail(p: PlaceAlong) {
    setActivePlaceId(p.id);
    setOpenPlace(p);
    if (!isDesktop && sheetSnap === 0) setSheetSnap(1);
  }

  function closePlaceDetail() {
    const id = openPlace?.id;
    setOpenPlace(null);
    // Back on the list, keyboard focus returns to the place's row.
    if (id) {
      requestAnimationFrame(() =>
        document.getElementById(placeRowId(id))?.querySelector("button")?.focus(),
      );
    }
  }

  function selectPlaceFromMap(id: string) {
    // With a place open, a marker opens that place; otherwise it picks its row in the list.
    const p = places.find((x) => x.id === id);
    if (openPlace && p) return openPlaceDetail(p);
    setActivePlaceId(id);
    if (!isDesktop && sheetSnap === 0) setSheetSnap(1);
  }

  // "Add to trip": a place becomes a via stop, placed in route order.
  const stopLocations = stops.map((s) => s.location);

  function placeInTrip(location: LngLat): PlaceInTrip {
    const i = stopIndexAt(stopLocations, location);
    if (i === 0) return { kind: "start" };
    if (i === stops.length - 1) return { kind: "end" };
    if (i > 0) return { kind: "via", stopNumber: i };
    return stops.length - 2 >= MAX_VIA_STOPS ? { kind: "full" } : { kind: "add" };
  }

  function addToTrip({ name, location }: { name: string; location: LngLat }) {
    const line = (selectedRoute?.geometry.coordinates ?? []) as LngLat[];
    const index =
      line.length > 1 ? viaInsertIndex(stopLocations, line, location) : stops.length - 1;
    setStops([
      ...stops.slice(0, index),
      { id: newId(), label: name, location },
      ...stops.slice(index),
    ]);
  }

  function removeFromTrip(location: LngLat) {
    const i = stopIndexAt(stopLocations, location);
    if (i > 0 && i < stops.length - 1) setStops(stops.filter((_, j) => j !== i));
  }

  const pickedIds = useMemo(() => new Set(picked.map((p) => p.id)), [picked]);
  // "Time for stops": the budget chosen on this route and what it ticked.
  const [stopPick, setStopPick] = useState<{
    routeId: string;
    budget: StopBudgetMin;
    count: number;
    minutes: number;
  } | null>(null);
  const shownPick = stopPick && stopPick.routeId === selectedRouteId ? stopPick : null;
  function pickForTime(budget: StopBudgetMin | null) {
    if (!selectedRoute) return;
    // The ticked breaks (food, coffee, fuel) stay; the ticked sights give way to the new pick.
    const kept = picked.filter((p) => !isSight(p.category));
    if (budget === null) {
      setPicked(kept);
      setStopPick(null);
      return;
    }
    const departAt = fromDateTimeLocal(departure);
    const pick = pickStops(
      allPlaces.filter((p) => maxDetourKm === null || p.detourKm <= maxDetourKm),
      budget,
      {
        month: departAt ? departAt.getMonth() + 1 : null,
        maxStops: MAX_GOOGLE_WAYPOINTS - (stops.length - 2) - kept.length,
        routeKm: selectedRoute.distanceKm,
      },
    );
    setPicked([...kept, ...pick.places]);
    setStopPick({
      routeId: selectedRoute.id,
      budget,
      count: pick.places.length,
      minutes: pick.minutes,
    });
    trackEvent("stops_picked");
  }
  function setPlacePicked(place: PlaceAlong, on: boolean) {
    setPicked((prev) =>
      on
        ? [...prev.filter((p) => p.id !== place.id), place]
        : prev.filter((p) => p.id !== place.id),
    );
  }
  const googleTrip = googleMapsTripUrl(
    stops.flatMap((s) => (s.location ? [s.location] : [])),
    picked.map((p) => p.location),
    (selectedRoute?.geometry.coordinates ?? []) as LngLat[],
  );

  // The trip as shown, for saving: resolved stops and the selected route.
  const plan: TripPlan | null =
    selectedRoute && first?.location && last?.location
      ? {
          stops: stops.flatMap((s) =>
            s.location ? [{ label: s.label, location: s.location }] : [],
          ),
          vehicle,
          corridorKm,
          route: {
            id: selectedRoute.id,
            geometry: selectedRoute.geometry as TripPlan["route"]["geometry"],
            distanceKm: selectedRoute.distanceKm,
            durationMin: selectedRoute.durationMin,
            viaLabel: selectedRoute.viaLabel,
          },
          ...(hasBike(myBike) ? { myBike } : {}),
        }
      : null;
  const defaultTitle = `${first?.label ?? ""} → ${last?.label ?? ""}${
    selectedRoute ? ` ${selectedRoute.viaLabel}` : ""
  }`.slice(0, 120);

  /**
   * The trip as a GPX file: the route, the stops, and the ticked places (or, with none ticked,
   * the places in the list), for navigating offline in OsmAnd, Organic Maps or a GPS unit.
   */
  function downloadGpx() {
    if (!selectedRoute) return;
    const resolved = stops.flatMap((s) => (s.location ? [{ ...s, location: s.location }] : []));
    const title = saved?.title ?? tripHeadline(resolved.map((s) => s.label));
    const line = selectedRoute.geometry.coordinates as LngLat[];
    const short = (label: string) => label.split(",")[0]!.trim();
    const nightName = (i: number) =>
      nights[i]?.name ?? `km ${Math.round(nights[i]?.kmFromStart ?? 0)}`;
    const gpx = tripGpx({
      name: title,
      link: saved ? `${window.location.origin}/trips/${saved.id}` : window.location.href,
      route: line,
      days: dayPlan?.legs.map((l, i) => ({
        name: `Day ${l.day}: ${i === 0 ? short(resolved[0]!.label) : nightName(i - 1)} → ${
          l.end.kind === "destination" ? short(resolved.at(-1)!.label) : nightName(i)
        }`,
        route: sliceLine(line, l.fromKm, l.toKm),
      })),
      nights: nights.flatMap((n, i) => [
        {
          name: `Night ${i + 1}: ${nightName(i)}`,
          location: n.location,
          description: `${n.stayCount} stays within 5 km · km ${Math.round(n.kmFromStart)}`,
          symbol: "Lodging",
        },
        ...n.stays.map((st) => ({
          name: st.name,
          location: st.location,
          description: `Stay · night ${i + 1} · ${st.distanceKm.toFixed(1)} km${st.phone ? ` · ${st.phone}` : ""}`,
          symbol: "Lodging",
        })),
      ]),
      stops: resolved.map((s, i) => {
        const role = i === 0 ? "Start" : i === resolved.length - 1 ? "Destination" : `Stop ${i}`;
        return {
          name: s.label,
          location: s.location,
          description: role,
          symbol: i === 0 ? "Flag, Green" : i === resolved.length - 1 ? "Flag, Red" : "Flag, Blue",
        };
      }),
      places: (picked.length > 0 ? picked : places).slice(0, MAX_GPX_PLACES).map((p) => ({
        name: p.name,
        location: p.location,
        description: `${categoryStyle(p.category).name} · km ${Math.round(p.kmFromStart)}`,
        symbol: "Scenic Area",
      })),
    });
    const url = URL.createObjectURL(new Blob([gpx], { type: "application/gpx+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = gpxFileName(title);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function onSaved(trip: SavedTrip) {
    setSaved(trip);
    // The trip's own link from now on; the query string keeps the planner's state for reloads.
    const url = `/trips/${trip.id}?${query}`;
    if (`${window.location.pathname}${window.location.search}` !== url) {
      window.history.replaceState(null, "", url);
    }
  }

  const mapStops: MapStop[] = stops.flatMap((s, i) =>
    s.location
      ? [
          {
            id: s.id,
            label: s.label,
            location: s.location,
            role: i === 0 ? "start" : i === stops.length - 1 ? "end" : "via",
          },
        ]
      : [],
  );

  const hasTrip = Boolean(first?.location && last?.location);
  const showForm = isDesktop || formOpen || !hasTrip;
  const compactHeader = !isDesktop && hasTrip;
  // Phones: no sheet until there is a trip to show (the map gets the room), and none while the
  // on-screen keyboard is up. Elsewhere the form rises above the sheet while typing instead.
  const sheetShown = !isDesktop && routeState.status !== "idle" && !(typing && coarsePointer);
  const sheetInset =
    sheetShown && typeof window !== "undefined" ? SHEET_SNAPS[sheetSnap] * window.innerHeight : 0;

  function toggleForm() {
    // Editing on a phone: the sheet drops to its smallest size so the map stays in view.
    const open = !showForm;
    setFormOpen(open);
    setSheetSnap(open ? 0 : 1);
    if (!open) setTyping(false);
  }

  const [hadTrip, setHadTrip] = useState(hasTrip);
  if (hasTrip !== hadTrip) {
    setHadTrip(hasTrip);
    if (hasTrip && !isDesktop && formOpen && stops.length === 2) {
      setFormOpen(false);
      setTyping(false);
      setSheetSnap(1);
    }
  }

  const openAlong = openPlace ? (allPlaces.find((p) => p.id === openPlace.id) ?? null) : null;
  const destination = (last?.label ?? "").split(",")[0]!.trim();

  const placePanel = openPlace && (
    <PlacePanel
      key={openPlace.slug}
      slug={openPlace.slug}
      name={openPlace.name}
      along={openAlong}
      vehicle={vehicle}
      tripAction={
        <>
          <AddToTrip
            status={placeInTrip(openPlace.location)}
            onAdd={() => addToTrip(openPlace)}
            onRemove={() => removeFromTrip(openPlace.location)}
          />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm md:min-h-0">
            <input
              type="checkbox"
              checked={pickedIds.has(openPlace.id)}
              onChange={(e) => setPlacePicked(openPlace, e.target.checked)}
              className="accent-brand h-5 w-5 md:h-4 md:w-4"
            />
            {t("planner.tickForMaps")}
          </label>
        </>
      }
      onBack={closePlaceDetail}
    />
  );

  // The route panel's parts: the desktop column stacks them; phones reorder them (sidePanel).
  // An opened GPX that follows a famous ride: offer to tick it off the bucket list (G7). Matched
  // here in the browser against the ride lines already on the page.
  const gpxFamousRide = useMemo(() => {
    if (!communityEnabled || !uploaded || !rideOpen || uploaded.kind !== "gpx") return null;
    const match = matchFamousRide(uploaded.route.geometry.coordinates as LngLat[], famousRides);
    return match ? (famousRides.find((r) => r.slug === match.slug) ?? null) : null;
  }, [uploaded, rideOpen, famousRides]);

  const routeCards = (
    <>
      <section
        aria-label={t("ui.planner.routes")}
        aria-live="polite"
        aria-busy={routeState.status === "loading"}
      >
        {routeState.status === "idle" && (
          <p className="text-sm text-stone-600 dark:text-stone-400">{t("planner.chooseStops")}</p>
        )}
        {routeState.status === "loading" && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {t("planner.findingRoutes")}
            </p>
            <div aria-hidden className="shimmer h-24 rounded-2xl" />
            <div aria-hidden className="shimmer h-16 rounded-2xl opacity-70" />
          </div>
        )}
        {routeState.status === "error" && (
          <RetryAlert message={routeState.message} onRetry={() => setRouteAttempt((n) => n + 1)} />
        )}
        {routeState.status === "ok" && (
          <>
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold tracking-tight">
                {routes.length === 1
                  ? t("planner.oneWayTo", { to: destination })
                  : t("planner.waysTo", { n: routes.length, to: destination })}
              </h2>
              <span className="text-xs whitespace-nowrap text-stone-600 dark:text-stone-400">
                {vehicle === "bike" ? t("trip.bike") : t("trip.car")} ·{" "}
                {t("planner.withinKm", { n: corridorKm })}
              </span>
            </div>
            <RouteCards
              routes={routes}
              selectedId={selectedRouteId}
              onSelect={setSelectedRouteId}
              climbM={climbM}
              onRideThrough={stops.length - 2 < MAX_VIA_STOPS ? addToTrip : null}
              isStop={(location) => stopIndexAt(stopLocations, location) >= 0}
            />
          </>
        )}
      </section>
      {gpxFamousRide && (
        // The bucket list brings its own card, so this heads it rather than boxing it in another.
        <section aria-label={t("ui.planner.famousRide")} className="mt-3 flex flex-col gap-2">
          <div>
            <p className="font-display text-lg font-bold tracking-tight">
              {t("ui.planner.youRode", { title: gpxFamousRide.title })}
            </p>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {fillParts(t("ui.planner.followsFamous"), {
                link: (
                  <Link
                    href={`/rides/${gpxFamousRide.slug}`}
                    className="text-brand-dark font-bold underline dark:text-teal-300"
                  >
                    {t("ui.planner.famousRides")}
                  </Link>
                ),
              })}
            </p>
          </div>
          <MarkRide rideSlug={gpxFamousRide.slug} />
        </section>
      )}
    </>
  );
  const routeAlerts = selectedRoute && rideAlerts.length > 0 && <RouteAlerts alerts={rideAlerts} />;
  const saveBar = (saved || plan) && (
    <TripSaveBar saved={saved} plan={plan} defaultTitle={defaultTitle} onSaved={onSaved} />
  );
  const routeExtras = (
    <>
      {aiEnabled && selectedRoute && /^[0-9a-f]{32}-[0-2]$/.test(selectedRoute.id) && (
        <AskRoute key={selectedRoute.id} routeId={selectedRoute.id} />
      )}
      {selectedRoute && (
        <RouteProfile
          key={selectedRoute.id}
          state={profiles[selectedRoute.id]}
          ghats={selectedRoute.roadMix?.ghats ?? []}
          cursorKm={scrubKm}
          onCursorChange={(km) => setScrub(km === null ? null : { routeId: selectedRoute.id, km })}
          markKm={allPlaces.find((p) => p.id === (hoverPlaceId ?? activePlaceId))?.kmFromStart}
        />
      )}
      {selectedRoute && (
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <PreviewButton onClick={() => setPreviewOpen(true)} />
          <StoryShare
            storyUrl={`/og/story?route=${selectedRoute.id}&${query}`}
            title={tripHeadline(stops.flatMap((st) => (st.location ? [st.label] : [])))}
            link={typeof window === "undefined" ? "" : window.location.href}
          />
        </div>
      )}
      {selectedRoute && (
        <DaySplit
          state={dayState}
          days={days}
          suggestedDays={suggestedDays}
          hoursPerDay={hoursPerDay}
          destination={destination}
          onHoursChange={(h) => {
            setRideHours(h === DEFAULT_RIDE_HOURS[vehicle] ? null : h);
            setDayCount(null);
          }}
          onDaysChange={setDayCount}
          onStopHere={stops.length - 2 < MAX_VIA_STOPS ? addToTrip : null}
          isStop={(location) => stopIndexAt(stopLocations, location) >= 0}
          onOpenStay={(slug) => {
            const stay = allPlaces.find((p) => p.slug === slug);
            if (stay) openPlaceDetail(stay);
            else window.location.assign(`/place/${slug}`);
          }}
        />
      )}
    </>
  );
  const routeDetails = (
    <>
      {routeExtras}
      {saveBar}
    </>
  );
  const rideCheck = (
    <>
      {selectedRoute && first?.location && last?.location && (
        <RideCheck
          route={selectedRoute}
          vehicle={vehicle}
          from={{ label: first.label, location: first.location }}
          to={{ label: last.label, location: last.location }}
          departure={departure}
          onDepartureChange={setDeparture}
          myBike={myBike}
          onMyBikeChange={setMyBike}
          myBikeKept={myBikeKept}
          alerts={alerts}
          rules={rules}
          days={dayPlan?.legs.map((l) => ({ fromKm: l.fromKm, toKm: l.toKm }))}
          hospitalGap={
            safety.status === "ok" && safety.summary.counts.hospital > 0
              ? safety.summary.longestGap.hospital
              : null
          }
          breaks={breakPlan}
          breaksError={breakPlaces.status === "error"}
          sunsets={sunsets}
          tolls={safety.status === "ok" ? safety.summary.tolls : null}
          tollsError={safety.status === "error"}
          reports={roadReports}
          postsOpen={postsOpen && !packOpen}
          pickedIds={pickedIds}
          onBreakToggle={(place) => setPlacePicked(place, !pickedIds.has(place.id))}
        />
      )}
    </>
  );
  const routesPanel = (
    <div className="flex flex-col gap-5">
      {routeCards}
      {routeAlerts}
      {routeDetails}
      {rideCheck}
    </div>
  );

  // The last things before riding: offline copy and ride together (save and share sit in saveBar).
  // "Share to Triplan" (G12): a ride file or a Google Maps link shared from another app.
  const shared = useSharedIntake({
    onRide: openRide,
    onStops: (found) =>
      setStops(found.length === 1 ? [draft(null), draft(found[0]!)] : found.map((f) => draft(f))),
  });

  // After the ride (G11): the places a saved trip stopped at, once it has sat unchanged a while.
  const reviewStops =
    saved && askForReviews(saved.updatedAt) ? placesAtStops(stops, allPlaces) : [];
  const rideActions = selectedRoute && (
    <>
      {reviewStops.length > 0 && <AfterTheRide places={reviewStops} />}
      {saved && (
        <LogThisRide
          tripId={saved.id}
          title={saved.title}
          distanceKm={selectedRoute.distanceKm}
          hairpins={selectedRoute.curvature?.hairpins ?? 0}
        />
      )}
      {packOpen ? (
        <p role="status" className="text-sm text-stone-600 dark:text-stone-400">
          {t(pack.tiles > 0 ? "ui.planner.packOpened" : "ui.planner.lastTripNoMap")}
        </p>
      ) : (
        <SavePack
          route={selectedRoute}
          title={tripHeadline(stops.flatMap((st) => (st.location ? [st.label] : [])))}
          vehicle={vehicle}
          query={query}
          stops={stops.flatMap((s) =>
            s.location ? [{ label: s.label, location: s.location }] : [],
          )}
          places={placesState.status === "ok" ? placesState.places : null}
          breakPlaces={breakPlaces.status === "ok" ? breakPlaces.places : null}
          safety={safety.status === "ok" ? safety.summary : null}
        />
      )}
      {rideTogetherEnabled && !packOpen && (
        <section aria-label={t("planner.rideTogether")} className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() =>
              window.open(
                rideRoomPath(newRoomId(), { routeId: selectedRoute.id, title: lastTitle }),
                "_blank",
                "noopener",
              )
            }
            className="inline-flex min-h-11 items-center self-start rounded-full border border-stone-300 px-3 text-sm font-bold hover:border-stone-500 md:min-h-9 dark:border-stone-600"
          >
            {t("planner.rideTogether")}
          </button>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t("planner.rideTogetherHelp")}
          </p>
        </section>
      )}
    </>
  );

  const placesPanel = selectedRoute && (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="places-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="places-heading" className="font-display text-xl font-bold tracking-tight">
            {t("planner.alongTheRoad")}
          </h2>
          <span className="tabular font-mono text-xs text-stone-600 dark:text-stone-400">
            0 – {Math.round(selectedRoute.distanceKm)} km
          </span>
        </div>
        <RoadStrip
          route={selectedRoute}
          places={places}
          activePlaceId={activePlaceId}
          hoverPlaceId={hoverPlaceId}
          nights={nights.map((n) => ({ km: n.kmFromStart, name: n.name }))}
          breaks={breakPlan?.stops ?? []}
          pickedIds={pickedIds}
          onBreakToggle={(place) => setPlacePicked(place, !pickedIds.has(place.id))}
        />
        <SafetyStops
          state={safety}
          nationalKm={selectedRoute.roadMix ? selectedRoute.roadMix.nationalM / 1000 : null}
          position={{
            line: selectedRoute.geometry.coordinates as LngLat[],
            tripName: defaultTitle,
            towns: selectedRoute.townStops,
          }}
          selected={safetyKind}
          onSelect={(kind) =>
            setSafetyPick(kind && selectedRoute ? { routeId: selectedRoute.id, kind } : null)
          }
        />
        {stops.at(-1)?.location && (
          <PackingList
            key={saved?.id ?? "new"}
            placeIds={picked.map((p) => p.id)}
            month={Number(departure.slice(5, 7)) || new Date().getMonth() + 1}
            destination={stops.at(-1)!.location!}
            saved={saved ? { id: saved.id, packing: saved.packing } : null}
          />
        )}
        {placesState.status === "loading" && !refreshing && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {t("planner.findingPlaces")}
            </p>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                aria-hidden
                className="shimmer h-14 rounded-xl"
                style={{ opacity: 1 - i * 0.25 }}
              />
            ))}
          </div>
        )}
        {placesState.status === "error" && (
          <RetryAlert message={placesState.message} onRetry={placesState.retry} />
        )}
        {(placesState.status === "ok" || refreshing) && (
          <div
            aria-busy={refreshing}
            className={`flex flex-col gap-3 transition-opacity duration-500 ${refreshing ? "refreshing" : ""}`}
          >
            {allPlaces.length > 0 && (
              <StopPicker
                budget={shownPick?.budget ?? null}
                result={shownPick}
                onPick={pickForTime}
              />
            )}
            {allPlaces.length > 0 && (
              <PlaceFilters
                counts={categoryCounts}
                bestCount={
                  categories.length === 0
                    ? places.length
                    : bestAlongRoute(allPlaces, mix, selectedRoute?.distanceKm).length
                }
                selected={categories}
                maxDetourKm={maxDetourKm}
                mix={mix}
                onMixChange={setMix}
                onSelectedChange={setCategories}
                onMaxDetourChange={setMaxDetourKm}
              />
            )}
            {places.length > 0 ? (
              <>
                <PlaceList
                  key={turn.key}
                  turn={turn.turn}
                  places={places}
                  activeId={activePlaceId}
                  hoverId={hoverPlaceId}
                  onSelect={(id) => {
                    const p = places.find((x) => x.id === id);
                    if (p) openPlaceDetail(p);
                  }}
                  onHover={setHoverPlaceId}
                  pickedIds={pickedIds}
                  onPickedChange={setPlacePicked}
                  nights={nights.map((n, i) => ({
                    km: n.kmFromStart,
                    label: t("planner.nightLabel", {
                      place: n.name ?? `km ${Math.round(n.kmFromStart)}`,
                      n: i + 2,
                    }),
                  }))}
                />
                {hiddenCount > 0 && (
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    {t("planner.bestNote", {
                      per: BEST_PER_STRETCH,
                      km: STRETCH_KM,
                      n: hiddenCount + places.length,
                    })}
                  </p>
                )}
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {t("planner.detourNote")}
                </p>
              </>
            ) : (
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {allPlaces.length === 0
                  ? t("planner.noPlaces", { n: corridorKm })
                  : t("planner.noFilterMatch")}
              </p>
            )}
          </div>
        )}
      </section>
      <GoogleMapsBar
        trip={googleTrip}
        pickedCount={picked.length}
        totalMin={
          selectedRoute
            ? selectedRoute.durationMin + picked.reduce((n, p) => n + stopMinutes(p), 0)
            : null
        }
        onClear={() => setPicked([])}
        onDownloadGpx={downloadGpx}
        bookHref={
          selectedRoute
            ? `/book?${query}&route=${encodeURIComponent(selectedRoute.id)}${
                picked.length > 0 ? `&p=${picked.map((p) => p.id).join(",")}` : ""
              }`
            : null
        }
      />
      {isWide && rideActions}
    </div>
  );

  // Wide screens: trip and routes | places | map. Narrower: one side panel, or the phone sheet.
  const secondColumn = isWide ? (placePanel ?? placesPanel) : null;
  // Phones and tablets: a step guide (Route, Stops, Check, Ride) that stays at the top of the
  // sheet, each step one tap away, with "Next" at the end of each.
  const sidePanel = isWide
    ? routesPanel
    : (placePanel ??
      (selectedRoute ? (
        <div className="flex flex-col gap-6">
          <StepBar />
          {routeAlerts}
          <section
            id="step-route"
            aria-label="1. Route"
            className="flex scroll-mt-16 flex-col gap-3"
          >
            {routeCards}
            <NextStep to="step-stops" label={t("planner.nextStops")} />
          </section>
          <section
            id="step-stops"
            aria-label="2. Stops"
            className="flex scroll-mt-16 flex-col gap-3"
          >
            {placesPanel}
            <NextStep to="step-check" label={t("planner.nextCheck")} />
          </section>
          <section
            id="step-check"
            aria-label="3. Check"
            className="flex scroll-mt-16 flex-col gap-5"
          >
            {rideCheck}
            {routeExtras}
            <NextStep to="step-ride" label={t("planner.nextRide")} />
          </section>
          <section id="step-ride" aria-label="4. Ride" className="flex scroll-mt-16 flex-col gap-5">
            <h2 className="font-display text-xl font-bold tracking-tight">
              {t("planner.readyToRide")}
            </h2>
            {saveBar}
            {rideActions}
          </section>
        </div>
      ) : (
        routesPanel
      )));
  const ridePreviews = useMemo(
    () => famousRides.map((r) => ({ slug: r.slug, line: r.line })),
    [famousRides],
  );
  // A full page load, like the strip's cards: the planner reads its trip from the address once.
  const openRidePreview = (slug: string) => {
    const ride = famousRides.find((r) => r.slug === slug);
    if (ride) window.location.assign(ridePlannerUrl(ride));
  };

  const mapProps = {
    routes,
    selectedRouteId,
    onSelectRoute: setSelectedRouteId,
    stops: mapStops,
    places,
    activePlaceId,
    hoverPlaceId,
    onSelectPlace: selectPlaceFromMap,
    onHoverPlace: setHoverPlaceId,
    onViewChange: (center: LngLat, zoom: number) => setMapBias({ center, zoom }),
    cursor: mapCursor,
    servicePins,
    bottomInset: sheetInset,
    // The empty planner draws the famous rides; a tap opens one, as the strip's cards do.
    ridePreviews: hasTrip ? undefined : ridePreviews,
    onSelectRidePreview: openRidePreview,
  };

  // Phones with a trip: the header floats over the map instead of pushing it down.
  const floatingHeader = compactHeader && !showForm;

  return (
    <main
      className={`relative flex flex-col md:h-dvh md:flex-row ${hasTrip || packOpen ? "h-dvh" : "min-h-dvh"}`}
    >
      <aside
        className={`flex shrink-0 flex-col gap-3 ${
          floatingHeader
            ? "absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] rounded-2xl border border-stone-200/80 bg-(--surface)/85 py-1.5 pr-1.5 pl-4 shadow-sm backdrop-blur-md dark:border-stone-700/80"
            : // The panel states its padding for the bars that reach its edges (globals.css),
              // and keeps room for its scroll bar so the form does not shift as one appears.
              "relative bg-(--background) px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 shadow-sm md:w-[26rem] md:[scrollbar-gutter:stable] md:gap-5 md:overflow-y-auto md:border-r md:border-stone-200 md:p-6 md:shadow-none md:[--panel-pb:1.5rem] md:[--panel-px:1.5rem] lg:w-[24rem] dark:md:border-stone-800"
        } ${typing ? "z-30" : "z-10"}`}
      >
        <div className="relative">
          <PlannerHeader
            compact={compactHeader}
            fromLabel={first?.label ?? ""}
            toLabel={last?.label ?? ""}
            vehicle={vehicle}
            corridorKm={corridorKm}
            viaLabels={stops.slice(1, -1).map((st) => st.label)}
            hasTrip={hasTrip}
            formToggle={!isDesktop && hasTrip ? { open: showForm, onToggle: toggleForm } : null}
          />
          <LoadStreak
            active={routeState.status === "loading" || placesState.status === "loading"}
          />
        </div>

        {showForm ? (
          <div
            onFocusCapture={(e) => {
              if (e.target instanceof HTMLInputElement && e.target.type === "text") setTyping(true);
            }}
            onBlurCapture={() => setTyping(false)}
          >
            <TripForm
              stops={stops}
              vehicle={vehicle}
              corridorKm={corridorKm}
              focusId={focusId}
              near={mapBias}
              onStopsChange={setStops}
              onAddStop={addStop}
              onRideBack={() => setStops((prev) => rideBack(prev))}
              onLoop={
                // Checked with the start itself, so no id is used up on every render.
                makeLoop(stops, (start) => start)
                  ? () =>
                      setStops(
                        (prev) => makeLoop(prev, (start) => ({ ...start, id: newId() })) ?? prev,
                      )
                  : null
              }
              onVehicleChange={setVehicle}
              onCorridorChange={setCorridorKm}
            />
            {/* With no trip yet, the shelf below offers opening a ride. */}
            {hasTrip && (
              <div className="mt-3">
                <OpenRideFile onOpened={openRide} />
              </div>
            )}
            {shared.status !== "idle" && (
              <p role="status" className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                {shared.status === "busy" ? t("planner.openingShared") : shared.message}
              </p>
            )}
            {gpxExpired && (
              <p role="status" className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                {t("planner.rideExpired")}
              </p>
            )}
          </div>
        ) : null}

        {!hasTrip && !typing && (
          <>
            {aiEnabled && <PlainWordsBox near={mapBias.center} />}
            <FeatureShelf vehicle={vehicle} onRideOpened={openRide} />
            <FamousRidesStrip rides={famousRides} previews={famousRidePhotos} />
            <p className="flex gap-3 text-xs text-stone-600 dark:text-stone-400">
              <Link
                href="/about"
                className="inline-flex min-h-11 items-center underline md:min-h-0"
              >
                {t("foot.about", { name: SITE_NAME })}
              </Link>
            </p>
          </>
        )}

        {isDesktop && sidePanel}
      </aside>

      {secondColumn && (
        <aside
          aria-label={t(placePanel ? "ui.planner.place" : "ui.planner.placesAlong")}
          className="relative w-[26rem] shrink-0 [scrollbar-gutter:stable] overflow-y-auto border-r border-stone-200 bg-(--surface) px-(--panel-px) pt-6 pb-(--panel-pb) [--panel-pb:1.5rem] [--panel-px:1rem] dark:border-stone-800"
        >
          {secondColumn}
        </aside>
      )}

      {/* Phones without a trip: no map under the form (it would be a strip showing the world);
          it appears with the trip and frames it as its box grows. */}
      <div className={`relative min-h-0 flex-1 ${hasTrip || packOpen ? "" : "max-md:hidden"}`}>
        {/* A saved pack draws from the tiles on this phone (MapLibre only, no Google). */}
        {packOpen ? (
          <DynamicOfflineMapView
            {...mapProps}
            topInset={floatingHeader ? FLOATING_HEADER_PX : 0}
            maxZoom={pack.maxZoom}
          />
        ) : (
          <MapView {...mapProps} topInset={floatingHeader ? FLOATING_HEADER_PX : 0} />
        )}
      </div>

      {previewOpen && selectedRoute && (
        <DynamicRidePreview
          title={tripHeadline(stops.flatMap((st) => (st.location ? [st.label] : [])))}
          geometry={selectedRoute.geometry}
          ghats={selectedRoute.roadMix?.ghats ?? []}
          hairpinKm={selectedRoute.curvature?.hairpinKm ?? []}
          profile={(() => {
            const p = profiles[selectedRoute.id];
            return p?.status === "ok" ? p.profile : null;
          })()}
          places={places}
          onClose={closePreview}
        />
      )}

      {!isDesktop && (
        <BottomSheet
          label={t("ui.planner.sheet")}
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          hidden={!sheetShown}
        >
          {sidePanel}
        </BottomSheet>
      )}
    </main>
  );
}

/** Scrolls the sheet to one of its sections (respecting reduced motion). */
function jumpTo(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

const STEPS = [
  { id: "step-route", label: "steps.route" },
  { id: "step-stops", label: "steps.stops" },
  { id: "step-check", label: "steps.check" },
  { id: "step-ride", label: "steps.ride" },
] as const;

/**
 * The step guide at the top of the sheet: where the rider is (the step in view) and a tap to
 * any other step.
 */
function StepBar() {
  const t = useT();
  const [current, setCurrent] = useState<string>(STEPS[0].id);
  const bar = useRef<HTMLElement>(null);
  // After a tap the tapped step stays current while the sheet scrolls to it.
  const tappedUntil = useRef(0);
  useEffect(() => {
    // The sheet (or side panel) scrolls in its own box: watch steps against that box, not the
    // window, where the map takes the upper part on phones.
    let root: HTMLElement | null = bar.current?.parentElement ?? null;
    while (root && !/(auto|scroll)/.test(getComputedStyle(root).overflowY))
      root = root.parentElement;
    const bottom = () =>
      !!root && root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 8;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        if (Date.now() < tappedUntil.current) return;
        if (bottom()) return setCurrent(STEPS[STEPS.length - 1]!.id);
        const first = STEPS.find((st) => seen.get(st.id));
        if (first) setCurrent(first.id);
      },
      // A step counts once it reaches the top quarter of the box, under the step bar.
      { root, rootMargin: "-56px 0px -75% 0px" },
    );
    for (const st of STEPS) {
      const el = document.getElementById(st.id);
      if (el) io.observe(el);
    }
    // The last step is short and never reaches the top: at the bottom of the box, it is current.
    const atEnd = () => {
      if (Date.now() >= tappedUntil.current && bottom()) setCurrent(STEPS[STEPS.length - 1]!.id);
    };
    root?.addEventListener("scroll", atEnd, { passive: true });
    return () => {
      io.disconnect();
      root?.removeEventListener("scroll", atEnd);
    };
  }, []);
  const at = STEPS.findIndex((st) => st.id === current);
  return (
    <nav
      ref={bar}
      aria-label={t("ui.planner.steps")}
      className="panel-bleed sticky top-0 z-10 flex gap-1 bg-(--surface) py-2 shadow-[0_1px_0_var(--color-stone-200)] dark:shadow-[0_1px_0_var(--color-stone-800)]"
    >
      {STEPS.map((st, i) => {
        const here = i === at;
        return (
          <button
            key={st.id}
            type="button"
            // Its own name, "Step 3: Check" ("Check" alone would sit beside the Ride check
            // toggle), from its text so the spoken name starts with what is seen.
            aria-current={here ? "step" : undefined}
            onClick={() => {
              tappedUntil.current = Date.now() + 1200;
              setCurrent(st.id);
              jumpTo(st.id);
            }}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-bold ${
              here
                ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                : i < at
                  ? "bg-brand-tint text-brand-dark dark:bg-teal-950 dark:text-teal-200"
                  : chipOff
            }`}
          >
            <span aria-hidden className="tabular font-mono text-xs">
              {i < at ? "✓" : i + 1}
            </span>
            <span className="sr-only">{t("steps.step", { n: i + 1 })} </span>
            {t(st.label)}
          </button>
        );
      })}
    </nav>
  );
}

/** The way on at the end of a step. */
function NextStep({ to, label }: { to: string; label: string }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => jumpTo(to)}
      className="text-brand-dark inline-flex min-h-11 items-center gap-1 self-end rounded-full px-3 text-sm font-bold hover:underline dark:text-teal-300"
    >
      {t("planner.next", { step: label })} <span aria-hidden>→</span>
    </button>
  );
}
