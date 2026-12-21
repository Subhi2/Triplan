import { describe, expect, it } from "vitest";
import { isNeverCached, isPassedStraight } from "@/lib/swCache";

const same = (path: string) => isNeverCached(new URL(path, "https://triplan.example"), true);
const cross = (href: string) => isNeverCached(new URL(href), false);

describe("isNeverCached", () => {
  it("never stores our API answers", () => {
    expect(same("/api/places/manjarabad-fort/google")).toBe(true);
    expect(same("/api/google/photo?name=places/x/photos/y&w=800")).toBe(true);
    expect(same("/api/places/near?lng=75.789&lat=12.944")).toBe(true);
    expect(same("/api/trips/abc")).toBe(true);
  });

  it("leaves pages and static assets to the default rules", () => {
    expect(same("/place/manjarabad-fort")).toBe(false);
    expect(same("/_next/static/chunks/main.js")).toBe(false);
    expect(same("/icons/icon-192.png")).toBe(false);
  });

  it("never stores Google content", () => {
    expect(cross("https://places.googleapis.com/v1/places/x/media")).toBe(true);
    expect(cross("https://lh3.googleusercontent.com/places/abc=w800")).toBe(true);
    expect(cross("https://maps.gstatic.com/mapfiles/marker.png")).toBe(true);
    expect(cross("https://maps.googleapis.com/maps/vt?pb=1")).toBe(true);
    expect(cross("https://www.google.com/maps/search/?api=1")).toBe(true);
  });

  it("lets open map tiles and Commons photos be cached", () => {
    expect(cross("https://tiles.openfreemap.org/planet/1/2/3.pbf")).toBe(false);
    expect(
      cross("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/x.jpg/320px-x.jpg"),
    ).toBe(false);
    expect(cross("https://notgoogle.com/x")).toBe(false);
  });
});

describe("isPassedStraight", () => {
  const nav = (path: string, mode: RequestMode = "navigate") => {
    const url = new URL(path, "https://triplan.example");
    // A Request's mode cannot be set to "navigate" by hand; only `mode` is read.
    return isPassedStraight({ mode } as Request, url, true);
  };

  it("hands content pages straight from the network, uncached", () => {
    expect(nav("/rides")).toBe(true);
    expect(nav("/rides/bengaluru-to-kalasa-via-sakleshpur")).toBe(true);
    expect(nav("/place/manjarabad-fort")).toBe(true);
    expect(nav("/bucket-list")).toBe(true);
  });

  it("keeps the planner and the trips list cached for offline use", () => {
    expect(nav("/")).toBe(false);
    expect(nav("/?from=a&to=b")).toBe(false);
    expect(nav("/trips")).toBe(false);
  });

  it("is only for page loads on our own site", () => {
    expect(nav("/rides", "cors")).toBe(false);
    expect(nav("/api/trips")).toBe(false);
    expect(
      isPassedStraight({ mode: "navigate" } as Request, new URL("https://example.org/x"), false),
    ).toBe(false);
  });
});
