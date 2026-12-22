import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { routeCurvature } from "@/lib/curvature";
import type { LngLat } from "@/lib/geo";
import {
  FAMOUS_STRIP_COUNT,
  monthRange,
  rideArea,
  ridePlannerUrl,
  ridesFileSchema,
  galleryPreviews,
  stripPreviews,
  cardPhoto,
  cardPhotosSchema,
  type RidePhoto,
  type RideSource,
} from "@/lib/rides";
import { parseTripUrl } from "@/lib/tripUrl";
import { buildRide, distanceToLineM, rideProblems } from "@/server/services/rideService";
import { routeFixture } from "../helpers/fixtures";

const rides = ridesFileSchema.parse(JSON.parse(readFileSync("data/rides.json", "utf8")));
const valparai = rides.find((r) => r.slug === "pollachi-to-valparai")!;

describe("data/rides.json", () => {
  it("holds about twenty valid rides with unique slugs, all in India", () => {
    expect(rides.length).toBeGreaterThanOrEqual(15);
    expect(new Set(rides.map((r) => r.slug)).size).toBe(rides.length);
    for (const r of rides) {
      for (const s of [...r.stops, ...r.checkpoints]) {
        const [lng, lat] = s.location;
        expect(lng, `${r.slug} ${s.label}`).toBeGreaterThan(68);
        expect(lng, `${r.slug} ${s.label}`).toBeLessThan(98);
        expect(lat, `${r.slug} ${s.label}`).toBeGreaterThan(6);
        expect(lat, `${r.slug} ${s.label}`).toBeLessThan(37);
      }
    }
  });
});

describe("monthRange", () => {
  it("reads runs of months, across the new year too", () => {
    expect(monthRange([9, 10, 11, 12, 1, 2])).toBe("Sep–Feb");
    expect(monthRange([3, 4, 5, 10, 11])).toBe("Mar–May, Oct–Nov");
    expect(monthRange([7])).toBe("Jul");
    expect(monthRange([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe("All year");
  });
});

describe("ridePlannerUrl", () => {
  it("opens the planner with the ride's stops and vehicle", () => {
    const url = ridePlannerUrl({
      stops: [
        { label: "Mumbai", location: [72.8692, 19.055] },
        { label: "Ratnagiri", location: [73.29544, 16.99335] },
        { label: "Panaji", location: [73.82821, 15.49899] },
      ],
      vehicle: "car",
    });
    const trip = parseTripUrl(new URL(url, "http://x").searchParams);
    expect(trip.from?.label).toBe("Mumbai");
    expect(trip.via.map((s) => s.label)).toEqual(["Ratnagiri"]);
    expect(trip.to?.label).toBe("Panaji");
    expect(trip.vehicle).toBe("car");
  });
});

describe("ride checks", () => {
  const [route] = routeFixture("pollachi-valparai");

  it("measures how far a point is from the route", () => {
    const line = route!.geometry.coordinates as LngLat[];
    expect(distanceToLineM(line, [76.97724, 10.47232])).toBeLessThan(1_500); // Aliyar
    expect(distanceToLineM(line, [77.59, 12.97])).toBeGreaterThan(100_000); // Bengaluru
  });

  it("passes the real Valparai road and flags a wrong one", () => {
    expect(rideProblems(valparai, route!, routeCurvature(route!.geometry))).toEqual([]);
    const wrong: RideSource = {
      ...valparai,
      checkpoints: [{ label: "Munnar", location: [77.06009, 10.087] }],
      expect: { km: 120, hairpinsMin: 60 },
    };
    const problems = rideProblems(wrong, route!, routeCurvature(route!.geometry));
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^misses Munnar by \d+\.\d km$/);
  });

  it("keeps the first route option that passes every checkpoint", async () => {
    const [, nh48] = routeFixture("pune-goa");
    const routing = { route: vi.fn(async () => [nh48!, route!]) };
    const built = await buildRide(valparai, { routing, profile: async () => null });
    expect(built.route).toBe(route);
    expect(built.problems).toEqual([]);
    expect(built.curvature.hairpins).toBeGreaterThanOrEqual(30);
    expect(routing.route).toHaveBeenCalledWith({
      waypoints: valparai.stops.map((s) => s.location),
      alternatives: true,
      profile: "bike",
    });
  });
});

describe("rideArea", () => {
  it("files a ride under the part of India of the first state it names", () => {
    expect(rideArea("Karnataka")).toBe("South");
    expect(rideArea("Himachal Pradesh and Ladakh")).toBe("North and Himalaya");
    expect(rideArea("Assam and Arunachal Pradesh")).toBe("East and North-east");
    expect(rideArea("Maharashtra")).toBe("West");
    // G11: the heart of India has an area of its own.
    expect(rideArea("Madhya Pradesh")).toBe("Central");
    expect(rideArea("Chhattisgarh")).toBe("Central");
    expect(rideArea("Atlantis")).toBeNull();
  });

  it("knows every region in data/rides.json", () => {
    for (const r of rides) expect(rideArea(r.region), r.region).not.toBeNull();
  });
});

describe("gallery previews", () => {
  const photo = (slug: string): RidePhoto => ({
    thumbUrl: `https://upload.wikimedia.org/${slug}-330.jpg`,
    url: `https://upload.wikimedia.org/${slug}.jpg`,
    pageUrl: `https://commons.wikimedia.org/wiki/File:${slug}.jpg`,
    placeName: slug,
    author: "A rider",
    license: "CC BY-SA 4.0",
    source: "wikimedia",
  });

  it("keeps each gallery's first photo, without its large version, and its size", () => {
    const out = galleryPreviews({ a: [photo("a1"), photo("a2"), photo("a3")], b: [] });
    expect(Object.keys(out)).toEqual(["a"]);
    expect(out.a!.count).toBe(3);
    expect(out.a!.first.thumbUrl).toBe(photo("a1").thumbUrl);
    expect(out.a!.first).not.toHaveProperty("url");
  });

  it("previews only the rides the strip shows", () => {
    const rides = Array.from({ length: 12 }, (_, i) => ({ slug: `ride-${i}` }));
    const galleries = Object.fromEntries(rides.map((r) => [r.slug, [photo(r.slug), photo("x")]]));
    const out = stripPreviews(rides, galleries);
    expect(Object.keys(out)).toEqual(rides.slice(0, FAMOUS_STRIP_COUNT).map((r) => r.slug));
    expect(out["ride-0"]!.count).toBe(2);
  });

  it("accepts the photos route's answer and refuses a malformed one", () => {
    expect(cardPhotosSchema.parse({ photos: [cardPhoto(photo("a"))] }).photos).toHaveLength(1);
    expect(() => cardPhotosSchema.parse({ photos: [{ thumbUrl: "not a url" }] })).toThrow();
  });
});
