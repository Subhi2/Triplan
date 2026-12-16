"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePlacesAlong } from "@/components/place/usePlacesAlong";
import { AddToCalendar } from "@/components/ui/AddToCalendar";
import { useLang, useT } from "@/components/i18n/LangProvider";
import { localeOf, type MessageKey } from "@/lib/i18n";
import { RoadReportForm } from "@/components/posts/RoadReportForm";
import type { AlertsState } from "@/components/route/useRouteAlerts";
import type { RoadReportsState } from "@/components/route/useRoadReports";
import type { RulesState } from "@/components/route/useRouteRules";
import { useAlertWords } from "@/components/route/useAlertWords";
import { alertLine, alertsForRide, alertTone } from "@/lib/alerts";
import type { BreakPlan } from "@/lib/breaks";
import { formatDuration } from "@/lib/format";
import type { LngLat } from "@/lib/geo";
import { routeTimeline } from "@/lib/multiDay";
import {
  DEFAULT_EV_RANGE_KM,
  DEFAULT_RANGE_KM,
  defaultDeparture,
  FUEL_CORRIDOR_KM,
  fromDateTimeLocal,
  fuelVerdict,
  longestFuelGap,
  pickFuelStops,
  planDaylight,
  RANGE_LIMITS_KM,
  type FuelStation,
} from "@/lib/rideCheck";
import type { PlaceAlong } from "@/lib/places";
import type { RoadReportAlong } from "@/lib/riderPosts";
import { checkRules, closedHours, SPARE_WARN_MIN, type RuleCheck } from "@/lib/roadRules";
import type { Gap, TollPlaza } from "@/lib/safety";
import type { RouteOption, Vehicle } from "@/lib/trip";
import { FASTAG_PASS, formatRupees, fuelCost, MILEAGE_LIMITS, parseWithin } from "@/lib/tripCost";
import type { SunsetStop } from "@/lib/sunset";
import { priceLimits, type MyBike } from "@/lib/myBike";
import { useChargingAlong } from "./useChargingAlong";
import type { BikeKept } from "./useMyBike";
import { summarizeWeather, type WeatherPoint } from "@/lib/weather";
import { useWeatherAlong } from "./useWeatherAlong";

interface Props {
  route: RouteOption;
  vehicle: Vehicle;
  from: { label: string; location: LngLat };
  to: { label: string; location: LngLat };
  /** The chosen start time (datetime-local value), shared with the weather check. */
  departure: string;
  onDepartureChange: (value: string) => void;
  /** Shown instead of the start field when the time is not the rider's to change (a group
   *  ride's start, set by its host). */
  fixedDeparture?: string;
  /** "My bike": range, mileage and fuel price (useMyBike); null fields use the defaults. */
  myBike: MyBike;
  onMyBikeChange: (bike: MyBike) => void;
  /** Where the bike is kept, said under the fuel cost. */
  myBikeKept: BikeKept;
  /** The longest stretch without a hospital near the road, once safety stops have loaded. */
  hospitalGap?: Gap | null;
  /** Official alerts on the route (all current ones; the ride check keeps those for the ride). */
  alerts?: AlertsState;
  /** Night bans, permits, e-passes and fees on the route, with the route's timeline. */
  rules?: RulesState;
  /** With a multi-day split, each day's km: a day starts at the same time of day as the first. */
  days?: { fromKm: number; toKm: number }[];
  /** Suggested breaks. Null while the food, coffee and fuel stops are still loading. */
  breaks?: BreakPlan<PlaceAlong> | null;
  /** The break stops could not be loaded. */
  breaksError?: boolean;
  /** A viewpoint, peak, beach or lake to end each day at; null while places load. */
  sunsets?: SunsetStop[] | null;
  pickedIds?: ReadonlySet<string>;
  /** Ticks or unticks a suggested break or sunset stop. */
  onBreakToggle?: (place: PlaceAlong) => void;
  /** Toll plazas on the route; null while they load. */
  tolls?: TollPlaza[] | null;
  tollsError?: boolean;
  /** Riders' road reports on the route, approved and in force. */
  reports?: RoadReportsState;
  /** Riders can post road reports (ALTCHA_HMAC_KEY is set on the server). */
  postsOpen?: boolean;
}

/** A stretch without a hospital longer than these is worth knowing about (km). */
const HOSPITAL_OK_KM = 60;
const HOSPITAL_WARN_KM = 120;

const FUEL_CATEGORIES = ["fuel"];

/** What the fuel check says, for a petrol or an electric bike or car (G10). */
const SUPPLY_WORDS = {
  petrol: {
    title: "fuel.title",
    stop: "fuel.stop",
    fill: "fuel.fill",
    tank: "fuel.tank",
    station: "fuel.station",
    stations: "fuel.stations",
    tankLabel: "fuel.tankLabel",
    mileage: "fuel.mileage",
    price: "fuel.price",
    unit: "fuel.unit",
    cost: "fuel.cost",
    costHint: "fuel.costHint",
  },
  electric: {
    title: "charge.title",
    stop: "charge.stop",
    fill: "charge.fill",
    tank: "charge.tank",
    station: "charge.station",
    stations: "charge.stations",
    tankLabel: "charge.tankLabel",
    mileage: "charge.mileage",
    price: "charge.price",
    unit: "charge.unit",
    cost: "charge.cost",
    costHint: "charge.costHint",
  },
} as const satisfies Record<string, Record<string, MessageKey>>;
/** A field's text for a stored number ("" when not set). */
const numberText = (n: number | null) => (n === null ? "" : String(n));

/** Times and dates in the screen's language (the browser's own way in English). */
function useFormats() {
  const lang = useLang();
  return useMemo(() => {
    const locale = lang === "en" ? undefined : localeOf(lang);
    return {
      time: new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }),
      dayAndTime: new Intl.DateTimeFormat(locale, {
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
      checkedDate: new Intl.DateTimeFormat(localeOf(lang), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }),
    };
  }, [lang]);
}
const short = (label: string) => label.split(",")[0]!.trim();
const NEEDS = {
  permit: "ui.rc.permitNeeded",
  epass: "ui.rc.epassNeeded",
  fee: "ui.rc.feeToPay",
} as const satisfies Record<"permit" | "epass" | "fee", MessageKey>;

type Tone = "ok" | "warn" | "bad" | "muted";
const DOT: Record<Tone, string> = {
  ok: "bg-emerald-600",
  warn: "bg-amber-500",
  bad: "bg-red-600",
  muted: "bg-stone-400",
};

function Check({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[tone]}`} />
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">{title}</p>
        {children}
      </div>
    </li>
  );
}

const inputClass =
  "min-h-11 w-full rounded-md border border-stone-300 bg-white px-2 text-base md:min-h-0 md:py-1 md:text-sm dark:border-stone-700 dark:bg-stone-900";

const RAIN_KEYS = { light: "rc.lightRain", rain: "rc.rain", heavy: "rc.heavyRain" } as const;
const kmh = (ms: number) => Math.round(ms * 3.6);

function pointWeather(p: WeatherPoint, tr: ReturnType<typeof useT>): string {
  const f = p.forecast;
  if (!f) return tr("w.noForecast");
  const rain =
    f.rain === "dry"
      ? tr("w.dry")
      : tr("w.rain", {
          kind: tr(RAIN_KEYS[f.rain]).toLowerCase(),
          mm: f.rainMm ?? "",
          h: f.rainHours ?? "",
        });
  return [
    f.tempC !== null && `${Math.round(f.tempC)} °C`,
    f.thunder ? tr("w.thunder") : rain,
    f.windMs !== null && f.windMs >= 8 && tr("w.wind", { kmh: kmh(f.windMs) }),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** One road rule the ride meets: a night ban against the time the rider gets there, or a permit. */
function RoadRuleLine({
  check: { rule, verdict },
  departAt,
}: {
  check: RuleCheck;
  departAt: Date;
}) {
  const tr = useT();
  const { time, dayAndTime, checkedDate } = useFormats();
  const when = (d: Date) =>
    d.toDateString() === departAt.toDateString() ? time.format(d) : dayAndTime.format(d);
  const hours =
    rule.closedFrom && rule.closedTo ? closedHours(rule.closedFrom, rule.closedTo) : null;
  const credit = (
    <p className="text-xs text-stone-600 dark:text-stone-400">
      {rule.note && <>{rule.note} </>}
      <a href={rule.link} target="_blank" rel="noopener noreferrer" className="underline">
        {rule.source ?? new URL(rule.link).hostname}
      </a>{" "}
      · {tr("rule.checked", { date: checkedDate.format(new Date(`${rule.checkedOn}T12:00:00Z`)) })}
    </p>
  );
  if (verdict.state === "closed") {
    return (
      <Check
        tone="bad"
        title={tr("rule.closedTitle", { rule: rule.title, time: when(verdict.enterAt) })}
      >
        <p>
          {tr("rule.closedText", {
            hours: hours ?? "",
            by: when(verdict.leaveBy),
            after: when(verdict.leaveFrom),
          })}
        </p>
        {credit}
      </Check>
    );
  }
  if (verdict.state === "open") {
    const tight = verdict.minutesSpare < SPARE_WARN_MIN;
    return (
      <Check
        tone={tight ? "warn" : "ok"}
        title={tr("rule.openTitle", { rule: rule.title, time: when(verdict.enterAt) })}
      >
        <p>
          {tr("rule.closedHours", { hours: hours ?? "" })}
          {tight && tr("rule.tight", { n: verdict.minutesSpare })}
        </p>
        {credit}
      </Check>
    );
  }
  return (
    <Check tone="warn" title={rule.title}>
      <p>
        {tr("rule.onRoute", { km: Math.round(rule.kmFrom), time: when(verdict.enterAt) })}{" "}
        {tr(verdict.what === "fee" ? "rule.pay" : "rule.apply")}
      </p>
      {credit}
    </Check>
  );
}

/**
 * Before you ride: the longest stretch without a fuel station against the vehicle's range, the
 * arrival time against sunset (docs/07, G1.3), the weather on the way (G1.5) and official alerts
 * in force while you ride (G5).
 */
export function RideCheck({
  route,
  vehicle,
  from,
  to,
  departure,
  onDepartureChange,
  fixedDeparture,
  myBike,
  onMyBikeChange,
  myBikeKept,
  hospitalGap = null,
  alerts = { status: "idle" },
  rules = { status: "idle" },
  days,
  breaks = null,
  breaksError = false,
  sunsets = null,
  pickedIds,
  onBreakToggle,
  tolls = null,
  tollsError = false,
  reports = { status: "idle" },
  postsOpen = false,
}: Props) {
  const tr = useT();
  const alertWords = useAlertWords();
  const { time, dayAndTime } = useFormats();
  // "My bike" (useMyBike keeps it): the fields hold what the rider types, and a value within its
  // limits (or an emptied field) is passed on. Values from outside (the account, a vehicle
  // switch) refill the fields.
  const electric = myBike.electric;
  const keys = SUPPLY_WORDS[electric ? "electric" : "petrol"];
  const words = Object.fromEntries(Object.entries(keys).map(([k, key]) => [k, tr(key)])) as Record<
    keyof typeof keys,
    string
  >;
  const rangeKm = myBike.rangeKm ?? (electric ? DEFAULT_EV_RANGE_KM : DEFAULT_RANGE_KM)[vehicle];
  const PRICE_LIMITS = priceLimits(electric);
  const [rangeText, setRangeText] = useState(String(rangeKm));
  const [mileageText, setMileageText] = useState(numberText(myBike.kmPerLitre));
  const [priceText, setPriceText] = useState(numberText(myBike.fuelPrice));
  useEffect(() => {
    setRangeText((t) => (parseWithin(t, RANGE_LIMITS_KM) === rangeKm ? t : String(rangeKm)));
  }, [rangeKm]);
  useEffect(() => {
    setMileageText((t) =>
      parseWithin(t, MILEAGE_LIMITS) === myBike.kmPerLitre ? t : numberText(myBike.kmPerLitre),
    );
  }, [myBike.kmPerLitre]);
  useEffect(() => {
    setPriceText((t) =>
      parseWithin(t, priceLimits(electric)) === myBike.fuelPrice ? t : numberText(myBike.fuelPrice),
    );
  }, [myBike.fuelPrice, electric]);

  function changeBike(
    text: string,
    setText: (t: string) => void,
    limits: { min: number; max: number },
    field: keyof MyBike,
  ) {
    setText(text);
    const n = parseWithin(text, limits);
    if (n !== null || text.trim() === "") onMyBikeChange({ ...myBike, [field]: n });
  }
  const mileage = myBike.kmPerLitre;
  const fuelPrice = myBike.fuelPrice;
  const cost = mileage && fuelPrice ? fuelCost(route.distanceKm, mileage, fuelPrice) : null;

  const fuel = usePlacesAlong(route, FUEL_CORRIDOR_KM, FUEL_CATEGORIES, true);
  // An electric bike or car counts charging points instead of pumps (G10).
  const charging = useChargingAlong(route, electric);
  const supply = useMemo((): {
    status: "idle" | "loading" | "error" | "ok";
    stations: FuelStation[];
  } => {
    if (electric) {
      return charging.status === "ok"
        ? { status: "ok", stations: charging.points }
        : { status: charging.status, stations: [] };
    }
    return fuel.status === "ok"
      ? { status: "ok", stations: fuel.places }
      : { status: fuel.status, stations: [] };
  }, [electric, charging, fuel]);
  const gap = useMemo(
    () =>
      supply.status === "ok"
        ? longestFuelGap(supply.stations, route.distanceKm, short(from.label), short(to.label))
        : null,
    [supply, route.distanceKm, from.label, to.label],
  );

  const departAt = fromDateTimeLocal(departure);
  const daylight = departAt
    ? planDaylight({
        departAt,
        rideMin: route.durationMin,
        start: from.location,
        end: to.location,
      })
    : null;
  const sameDay = daylight && daylight.arriveAt.toDateString() === daylight.departAt.toDateString();
  const fmtArrive = (d: Date) => (sameDay ? time.format(d) : dayAndTime.format(d));

  const verdict = gap ? fuelVerdict(gap.km, rangeKm) : null;
  // Where to fill (G10): only worth saying when one tank, with its reserve, does not do.
  const fuelPlan = useMemo(
    () =>
      supply.status === "ok" ? pickFuelStops(supply.stations, route.distanceKm, rangeKm) : null,
    [supply, route.distanceKm, rangeKm],
  );
  const stationCount = supply.stations.length;
  const someOpenFuel = !electric && fuel.status === "ok" && fuel.places.some((p) => p.open);
  const fuelTone: Tone = !verdict
    ? "muted"
    : verdict === "ok"
      ? "ok"
      : verdict === "tight"
        ? "warn"
        : "bad";
  const dayTone: Tone = !daylight
    ? "muted"
    : daylight.verdict === "day"
      ? "ok"
      : daylight.verdict === "dusk"
        ? "warn"
        : "bad";

  const weather = useWeatherAlong(route, departAt);
  // The first and last points are the trip's own start and destination.
  const points = useMemo(
    () =>
      weather.status === "ok"
        ? weather.points.map((p, i, all) => ({
            ...p,
            label: i === 0 ? short(from.label) : i === all.length - 1 ? short(to.label) : p.label,
          }))
        : [],
    [weather, from.label, to.label],
  );
  const sky = summarizeWeather(points);
  const skyTone: Tone =
    weather.status !== "ok" || sky.level === "none"
      ? "muted"
      : sky.level === "thunder" || sky.level === "heavy"
        ? "bad"
        : sky.level === "rain" || sky.windy
          ? "warn"
          : "ok";
  const at = (p: WeatherPoint) => time.format(new Date(p.eta));
  const temps =
    sky.minTempC !== null && sky.maxTempC !== null
      ? `${Math.round(sky.minTempC)}–${Math.round(sky.maxTempC)} °C`
      : null;
  const skyTitle =
    sky.level === "none"
      ? tr("rc.weatherNone")
      : sky.level === "thunder"
        ? tr("rc.weatherThunder", { place: sky.worst!.label, time: at(sky.worst!) })
        : sky.level === "dry"
          ? `${tr("rc.weatherDry")}${temps ? `, ${temps}` : ""}`
          : tr("rc.weatherRain", {
              rain: tr(RAIN_KEYS[sky.level]).toLowerCase(),
              place: sky.worst!.label,
              time: at(sky.worst!),
            });
  const skyShort =
    weather.status !== "ok" || sky.level === "none"
      ? tr("rc.weather")
      : sky.level === "dry"
        ? tr("rc.dry")
        : sky.level === "thunder"
          ? tr("rc.thunder")
          : tr(RAIN_KEYS[sky.level]);

  const rideAlerts =
    alerts.status === "ok" ? alertsForRide(alerts.alerts, departAt, route.durationMin) : [];

  // Road rules against this start time: the server's timeline when it has the route, else time
  // in proportion to distance.
  const ruleTimeline = useMemo(
    () =>
      rules.status === "ok" && rules.timeline
        ? rules.timeline
        : routeTimeline(undefined, route.distanceKm, route.durationMin),
    [rules, route.distanceKm, route.durationMin],
  );
  const ruleChecks =
    rules.status === "ok" && departAt
      ? checkRules(rules.rules, vehicle, { departAt, timeline: ruleTimeline, days })
      : [];
  const closedRule = ruleChecks.find((c) => c.verdict.state === "closed");
  const neededRule = ruleChecks.find((c) => c.verdict.state === "needs");
  const alertsTone: Tone = rideAlerts[0] ? alertTone(rideAlerts[0].severity) : "ok";

  // Open on wide screens; on phones a one-line summary keeps the place list in view.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(window.matchMedia("(min-width: 768px)").matches), []);

  return (
    <section
      aria-labelledby="ride-check-heading"
      className="rounded-lg border border-stone-200 text-sm dark:border-stone-700"
    >
      <h2 id="ride-check-heading" className="font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="ride-check-body"
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center gap-3 px-3 text-left md:min-h-10"
        >
          <span>{tr("rc.title")}</span>
          {!open && (
            // Wraps instead of cutting words off: with an alert there are four items, too many
            // for one line at 375 px. The alert count leads.
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 py-1 text-xs font-normal whitespace-nowrap text-stone-600 dark:text-stone-400">
              {/* Daylight, weather and night bans all hang on the start: say which one is used. */}
              {departAt && (
                <span>
                  {tr("rc.leaving")}{" "}
                  <span className="tabular font-mono">{dayAndTime.format(departAt)}</span>
                </span>
              )}
              {rideAlerts.length > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-stone-800 dark:text-stone-200">
                  <span
                    aria-hidden
                    className={`h-2 w-2 shrink-0 rounded-full ${DOT[alertsTone]}`}
                  />
                  {rideAlerts.length === 1
                    ? tr("rc.oneAlert")
                    : tr("rc.alerts", { n: rideAlerts.length })}
                </span>
              )}
              {(closedRule || neededRule) && (
                <span className="inline-flex items-center gap-1 font-bold text-stone-800 dark:text-stone-200">
                  <span
                    aria-hidden
                    className={`h-2 w-2 shrink-0 rounded-full ${DOT[closedRule ? "bad" : "warn"]}`}
                  />
                  {closedRule
                    ? tr("rc.closedAtNight")
                    : neededRule!.verdict.state === "needs"
                      ? tr(NEEDS[neededRule!.verdict.what])
                      : null}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[fuelTone]}`} />
                {gap ? tr("rc.gap", { title: words.title, km: Math.round(gap.km) }) : words.title}
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[dayTone]}`} />
                {daylight
                  ? tr("rc.arrive", { time: fmtArrive(daylight.arriveAt) })
                  : tr("rc.daylight")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[skyTone]}`} />
                {skyShort}
              </span>
            </span>
          )}
          <span aria-hidden className="ml-auto text-stone-500 dark:text-stone-400">
            {open ? "▴" : "▾"}
          </span>
        </button>
      </h2>
      <div id="ride-check-body" hidden={!open} className="space-y-3 px-3 pb-3">
        <div className="grid grid-cols-2 gap-3">
          {fixedDeparture ? (
            <div className="space-y-1">
              <span className="block text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.start")}
              </span>
              <p className="tabular py-2 font-mono text-sm font-semibold">{fixedDeparture}</p>
            </div>
          ) : (
            <label className="space-y-1">
              <span className="block text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.start")}
              </span>
              <input
                type="datetime-local"
                value={departure}
                onChange={(e) => onDepartureChange(e.target.value || defaultDeparture())}
                className={inputClass}
              />
            </label>
          )}
          <label className="space-y-1">
            <span className="block text-xs text-stone-600 dark:text-stone-400">
              {words.tankLabel}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={RANGE_LIMITS_KM.min}
              max={RANGE_LIMITS_KM.max}
              step={10}
              value={rangeText}
              onChange={(e) => changeBike(e.target.value, setRangeText, RANGE_LIMITS_KM, "rangeKm")}
              className={inputClass}
            />
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-8">
          <input
            type="checkbox"
            checked={electric}
            onChange={(e) => {
              const next = e.target.checked;
              // A price typed for the other kind (per litre, per kWh) does not carry over.
              const limits = priceLimits(next);
              const price =
                myBike.fuelPrice !== null &&
                myBike.fuelPrice >= limits.min &&
                myBike.fuelPrice <= limits.max
                  ? myBike.fuelPrice
                  : null;
              onMyBikeChange({ ...myBike, electric: next, fuelPrice: price });
            }}
          />
          {tr("rc.electric", {
            vehicle: tr(vehicle === "bike" ? "veh.bike" : "veh.car").toLowerCase(),
          })}
        </label>
        {departAt && !fixedDeparture && (
          <AddToCalendar
            className="text-brand-dark inline-flex min-h-11 items-center self-start text-sm font-bold hover:underline md:min-h-8 dark:text-teal-300"
            event={{
              uid: `trip-${route.id}-${departAt.getTime()}@triplan`,
              title: `Ride: ${short(from.label)} → ${short(to.label)}`,
              start: departAt,
              end: daylight?.arriveAt,
              location: from.label,
              description: `${Math.round(route.distanceKm)} km, ${route.viaLabel}.`,
            }}
          />
        )}

        <ul className="space-y-3" aria-live="polite">
          {hospitalGap && (
            <Check
              tone={
                hospitalGap.km <= HOSPITAL_OK_KM
                  ? "ok"
                  : hospitalGap.km <= HOSPITAL_WARN_KM
                    ? "warn"
                    : "bad"
              }
              title={tr("rc.hospitalTitle", { km: Math.round(hospitalGap.km) })}
            >
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.hospitalNote", {
                  from: Math.round(hospitalGap.fromKm),
                  to: Math.round(hospitalGap.toKm),
                })}
              </p>
            </Check>
          )}
          {supply.status === "loading" && (
            <Check tone="muted" title={words.title}>
              <p className="text-stone-600 dark:text-stone-400">
                {tr("rc.checkingSupply", { what: words.stations })}
              </p>
            </Check>
          )}
          {supply.status === "error" && (
            <Check tone="muted" title={words.title}>
              <p className="text-stone-600 dark:text-stone-400">
                {tr("rc.couldNotCheck", { things: words.stations })}
              </p>
            </Check>
          )}
          {gap && verdict && (
            <Check
              tone={fuelTone}
              title={
                verdict === "ok"
                  ? tr("rc.gapOk", { title: words.title, stop: words.stop, km: Math.round(gap.km) })
                  : verdict === "tight"
                    ? tr(electric ? "rc.gapTightCharge" : "rc.gapTightFuel", {
                        title: words.title,
                        km: Math.round(gap.km),
                      })
                    : tr("rc.gapShort", {
                        title: words.title,
                        stop: words.stop,
                        km: Math.round(gap.km),
                      })
              }
            >
              <p>
                {tr("rc.fromTo", {
                  from: gap.from,
                  a: Math.round(gap.fromKm),
                  to: gap.to,
                  b: Math.round(gap.toKm),
                })}{" "}
                {verdict === "tight" &&
                  (electric
                    ? tr("rc.tightCharge", { range: rangeKm, at: gap.from })
                    : tr("rc.tightFuel", { range: rangeKm, at: gap.from }))}
                {verdict === "short" &&
                  (electric
                    ? tr("rc.shortCharge", { range: rangeKm })
                    : tr("rc.shortFuel", { range: rangeKm }))}
              </p>
              {fuelPlan && fuelPlan.stops.length > 0 && (
                <p>
                  <span className="font-bold">{words.fill} </span>
                  {fuelPlan.stops.map((s, i) => (
                    <span key={`${s.name}-${s.kmFromStart}`}>
                      {i > 0 && tr("rc.then")}
                      {s.name}{" "}
                      <span className="tabular font-mono">(km {Math.round(s.kmFromStart)})</span>
                    </span>
                  ))}
                  {fuelPlan.strandedAtKm !== null
                    ? tr("rc.stranded", {
                        stop: words.stop,
                        km: Math.round(fuelPlan.strandedAtKm),
                      })
                    : tr("rc.spare", { tank: words.tank })}
                </p>
              )}
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.stationsLine", {
                  n: stationCount,
                  what: stationCount === 1 ? words.station : words.stations,
                  km: FUEL_CORRIDOR_KM,
                })}
                {someOpenFuel && (
                  <>
                    {" "}
                    {tr("rc.and")} <OvertureLink />
                  </>
                )}
                {tr("rc.mayBeMissing")}
              </p>
            </Check>
          )}

          <Check
            tone={cost ? "ok" : "muted"}
            title={
              cost
                ? tr("ui.rc.costAbout", {
                    cost: words.cost,
                    price: formatRupees(cost.rupees),
                    km: Math.round(route.distanceKm),
                  })
                : words.cost
            }
          >
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="space-y-1">
                <span className="block text-xs text-stone-600 dark:text-stone-400">
                  {words.mileage}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={MILEAGE_LIMITS.min}
                  max={MILEAGE_LIMITS.max}
                  step="any"
                  value={mileageText}
                  onChange={(e) =>
                    changeBike(e.target.value, setMileageText, MILEAGE_LIMITS, "kmPerLitre")
                  }
                  className={inputClass}
                />
              </label>
              <label className="space-y-1">
                <span className="block text-xs text-stone-600 dark:text-stone-400">
                  {words.price}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={PRICE_LIMITS.min}
                  max={PRICE_LIMITS.max}
                  step="any"
                  value={priceText}
                  onChange={(e) =>
                    changeBike(e.target.value, setPriceText, PRICE_LIMITS, "fuelPrice")
                  }
                  className={inputClass}
                />
              </label>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {cost
                ? `${tr("ui.rc.oneWay", { n: cost.litres, unit: words.unit })} ${tr(
                    myBikeKept === "account"
                      ? vehicle === "bike"
                        ? "ui.rc.keptBike"
                        : "ui.rc.keptCar"
                      : "ui.rc.keptLink",
                  )}`
                : words.costHint}
            </p>
          </Check>

          {vehicle === "bike" ? (
            <Check tone="ok" title={tr("rc.noTollsBike")}>
              <p className="text-xs text-stone-600 dark:text-stone-400">{tr("rc.nhai")}</p>
            </Check>
          ) : tollsError ? (
            <Check tone="muted" title={tr("rc.tolls")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.tollsFailed")}</p>
            </Check>
          ) : tolls === null ? (
            <Check tone="muted" title={tr("rc.tolls")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.tollsChecking")}</p>
            </Check>
          ) : (
            <Check
              tone={tolls.length > 0 ? "ok" : "muted"}
              title={
                tolls.length === 0
                  ? tr("rc.tollsNone")
                  : tolls.length === 1
                    ? tr("rc.tollsOne")
                    : tr("rc.tollsMany", { n: tolls.length })
              }
            >
              {tolls.length > 0 && (
                <ol aria-label={tr("ui.rc.tollList")} className="space-y-0.5 text-xs">
                  {tolls.map((t) => (
                    <li key={t.id}>
                      <span className="tabular font-mono">km {Math.round(t.kmFromStart)}</span> ·{" "}
                      {t.name ?? tr("rc.tollPlaza")}
                    </li>
                  ))}
                </ol>
              )}
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.fastag", {
                  price: formatRupees(FASTAG_PASS.rupees),
                  n: FASTAG_PASS.crossings,
                })}
              </p>
            </Check>
          )}

          {daylight && (
            <Check
              tone={dayTone}
              title={
                daylight.verdict === "day"
                  ? tr("rc.dayOk", { time: fmtArrive(daylight.arriveAt) })
                  : daylight.verdict === "dusk"
                    ? tr("rc.dayDusk")
                    : tr("rc.dayDark")
              }
            >
              <p>
                {tr("rc.dayLine", {
                  ride: formatDuration(route.durationMin),
                  breaks: daylight.breakMin > 0 ? tr("rc.breakMins", { n: daylight.breakMin }) : "",
                  arrive: fmtArrive(daylight.arriveAt),
                  place: short(to.label),
                  sunset: time.format(daylight.sunsetAtEnd),
                })}
              </p>
              {daylight.verdict !== "day" && (
                <p>
                  {tr(daylight.longDay ? "rc.startByLong" : "rc.startBy", {
                    time: time.format(daylight.latestStart),
                  })}
                </p>
              )}
              {daylight.startsInDark && (
                <p>
                  {tr("rc.darkStart", {
                    place: short(from.label),
                    time: time.format(daylight.dawnAtStart),
                  })}
                </p>
              )}
              {daylight.longDay && daylight.verdict === "day" && <p>{tr("rc.longDay")}</p>}
            </Check>
          )}

          {breaksError && (
            <Check tone="muted" title={tr("rc.breaks")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.breaksFailed")}</p>
            </Check>
          )}
          {!breaksError && breaks === null && (
            <Check tone="muted" title={tr("rc.breaks")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.breaksLooking")}</p>
            </Check>
          )}
          {breaks && breaks.marks.length > 0 && (
            <Check
              tone={breaks.stops.length > 0 ? "ok" : "warn"}
              title={
                breaks.stops.length > 0
                  ? breaks.stops.length === 1
                    ? tr("rc.breaksOne")
                    : tr("rc.breaksMany", { n: breaks.stops.length })
                  : tr("rc.breaksNone")
              }
            >
              {breaks.stops.length > 0 && (
                <ul aria-label={tr("ui.rc.breakList")} className="space-y-1">
                  {breaks.stops.map((b) => {
                    const on = pickedIds?.has(b.place.id) ?? false;
                    return (
                      <li key={b.place.id}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => onBreakToggle?.(b.place)}
                          className="min-h-11 w-full rounded-md px-1 text-left md:min-h-9"
                        >
                          <span className="font-medium">{b.place.name}</span>
                          <span className="text-stone-600 dark:text-stone-400">
                            {" "}
                            {tr("rc.breakAt", {
                              km: Math.round(b.place.kmFromStart),
                              time: time.format(b.arriveAt),
                            })}
                            {on ? tr("rc.ticked") : ""}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.breaksNote")}
                {breaks.stops.some((b) => b.place.open) && (
                  <>
                    {" "}
                    {tr("rc.someFrom")} <OvertureLink />.
                  </>
                )}
              </p>
            </Check>
          )}

          {sunsets && sunsets.length > 0 && (
            <Check
              tone="ok"
              title={
                sunsets.length === 1
                  ? tr("rc.sunsetOne", { place: sunsets[0]!.place.name })
                  : tr("rc.sunsetMany", { n: sunsets.length })
              }
            >
              <ul aria-label={tr("rc.sunsetList")} className="space-y-1">
                {sunsets.map((s) => {
                  const on = pickedIds?.has(s.place.id) ?? false;
                  const early = s.sunset.getTime() - s.arriveAt.getTime() >= 30 * 60_000;
                  return (
                    <li key={s.place.id}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => onBreakToggle?.(s.place)}
                        className="min-h-11 w-full rounded-md px-1 text-left md:min-h-9"
                      >
                        <span className="font-medium">
                          {sunsets.length > 1 && tr("rc.sunsetDay", { n: s.day + 1 })}
                          {s.place.name}
                        </span>
                        <span className="text-stone-600 dark:text-stone-400">
                          {" "}
                          {tr("rc.sunsetAt", {
                            km: Math.round(s.place.kmFromStart),
                            time: time.format(s.sunset),
                          })}
                          {/* One time, the deadline; the arrival time pointed the other way. */}
                          {tr(early ? "rc.atLatest" : "rc.tooLate", {
                            time: time.format(s.leaveBy),
                          })}
                          {on ? tr("rc.ticked") : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-stone-600 dark:text-stone-400">{tr("rc.sunsetNote")}</p>
            </Check>
          )}

          {departAt &&
            ruleChecks.map((c) => <RoadRuleLine key={c.rule.slug} check={c} departAt={departAt} />)}

          {(weather.status === "loading" || weather.status === "idle") && (
            <Check tone="muted" title={tr("rc.weather")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.checkingForecast")}</p>
            </Check>
          )}
          {weather.status === "error" && (
            <Check tone="muted" title={tr("rc.weather")}>
              <p className="text-stone-600 dark:text-stone-400">{tr("rc.forecastFailed")}</p>
            </Check>
          )}
          {weather.status === "ok" && (
            <Check tone={skyTone} title={skyTitle}>
              {sky.windy && (
                <p>
                  {tr("rc.windNear", {
                    place: sky.windy.label,
                    kmh: kmh(sky.windy.forecast!.windMs!),
                  })}
                </p>
              )}
              {sky.level !== "none" && (
                <ol aria-label={tr("rc.weatherList")} className="mt-1 space-y-0.5 text-xs">
                  {points.map((p) => (
                    <li key={p.km} className="flex gap-2">
                      <span className="w-14 shrink-0 text-stone-600 tabular-nums dark:text-stone-400">
                        {at(p)}
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium">{p.label}</span> · {pointWeather(p, tr)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.forecastBy")}{" "}
                <a
                  href="https://www.met.no/en"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  MET Norway
                </a>{" "}
                {tr("rc.forecastTail")}
              </p>
            </Check>
          )}

          {(alerts.status === "loading" || alerts.status === "error") && (
            <Check tone="muted" title={tr("rc.alertsTitle")}>
              <p className="text-stone-600 dark:text-stone-400">
                {alerts.status === "loading" ? tr("rc.alertsChecking") : tr("rc.alertsFailed")}
              </p>
            </Check>
          )}
          {alerts.status === "ok" && (
            <Check
              tone={alertsTone}
              title={
                rideAlerts.length === 0
                  ? tr("rc.alertsNone")
                  : rideAlerts.length === 1
                    ? tr("ui.alert.oneOnWay", { event: rideAlerts[0]!.event.toLowerCase() })
                    : tr("rc.alertsMany", { n: rideAlerts.length })
              }
            >
              {rideAlerts.length > 0 && (
                <ol aria-label={tr("ui.alert.whileYouRide")} className="mt-1 space-y-0.5 text-xs">
                  {rideAlerts.map((a) => (
                    <li key={a.id}>
                      <span className="font-medium">{alertWords.severity(a.severity)}</span> ·{" "}
                      {alertLine(a, alertWords.format, alertWords.words)}
                    </li>
                  ))}
                </ol>
              )}
              {alerts.partial && (
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  {tr("rc.alertsPartial")}
                </p>
              )}
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {tr("rc.from")}{" "}
                <a
                  href="https://sachet.ndma.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  NDMA&apos;s SACHET
                </a>
                {tr("rc.sachetTail")}
              </p>
            </Check>
          )}

          {(postsOpen || (reports.status === "ok" && reports.reports.length > 0)) && (
            <RoadReports reports={reports} route={postsOpen ? route : null} />
          )}
        </ul>
      </div>
    </section>
  );
}

/** Blockages make the line amber; potholes and diversions are worth knowing but no reason to wait. */
const BLOCKING = new Set(["closed", "landslide", "flooded"]);

function reportLine(r: RoadReportAlong, now: number, tr: ReturnType<typeof useT>) {
  const h = Math.max(0, Math.round((now - Date.parse(r.createdAt)) / 3_600_000));
  const vars = {
    kind: tr(`kind.${r.kind}`),
    km: Math.round(r.kmFromStart),
    ago: h < 1 ? tr("ui.rr.underHour") : tr("ui.rr.hoursAgo", { h }),
    name: r.nickname ?? "",
  };
  return tr(r.nickname ? "ui.rr.lineBy" : "ui.rr.line", vars);
}

/** Riders' road reports on the route, and the form to add one (docs/02, G5). */
function RoadReports({
  reports,
  route,
}: {
  reports: RoadReportsState;
  /** Set when riders can post: shows "Report the road". */
  route: RouteOption | null;
}) {
  const tr = useT();
  const [now] = useState(() => Date.now());
  const list = reports.status === "ok" ? reports.reports : [];
  const tone: Tone =
    reports.status !== "ok" ? "muted" : list.some((r) => BLOCKING.has(r.kind)) ? "warn" : "ok";
  const title =
    reports.status === "loading"
      ? tr("rr.checking")
      : reports.status === "error"
        ? tr("rr.failed")
        : list.length === 0
          ? tr("rr.none")
          : list.length === 1
            ? tr("rr.one", {
                kind: tr(`kind.${list[0]!.kind}`).toLowerCase(),
                km: Math.round(list[0]!.kmFromStart),
              })
            : tr("rr.many", { n: list.length });
  return (
    <Check tone={tone} title={title}>
      {list.length > 0 && (
        <ol aria-label={tr("rr.list")} className="mt-1 space-y-1 text-xs">
          {list.map((r) => (
            <li key={r.id}>
              <span className="font-medium">{reportLine(r, now, tr)}</span>
              {r.note && (
                <span className="block text-stone-700 dark:text-stone-300">“{r.note}”</span>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-stone-600 dark:text-stone-400">{tr("rr.from")}</p>
      {route && <RoadReportForm route={route} />}
    </Check>
  );
}

/** Credit for open places (docs/02, "Open places from Overture"). */
function OvertureLink() {
  return (
    <a
      href="https://overturemaps.org/"
      target="_blank"
      rel="noopener noreferrer"
      className="underline"
    >
      Overture Maps
    </a>
  );
}
