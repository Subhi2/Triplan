import { describe, expect, it } from "vitest";
import { judgePage, PAGE_BUDGETS, type PageBudget } from "../../scripts/page-budgets";

const planner: PageBudget = { name: "planner", path: "/", maxKb: 260, cached: true };
const ok = { status: 200, bytes: 207_000, cacheControl: "s-maxage=3600, stale-while-revalidate" };

describe("page budgets", () => {
  it("passes a page within its limit that a CDN may store", () => {
    expect(judgePage(planner, ok)).toEqual([]);
  });

  it("fails a page over its limit, as the planner was at 573 KB", () => {
    expect(judgePage(planner, { ...ok, bytes: 573_000 })).toEqual([
      "weighs 573 KB, over its 260 KB limit",
    ]);
  });

  it("fails a cached page that is built per visit", () => {
    const perVisit = "private, no-cache, no-store, max-age=0, must-revalidate";
    expect(judgePage(planner, { ...ok, cacheControl: perVisit })[0]).toMatch(/cannot be stored/);
    expect(judgePage({ ...planner, cached: false }, { ...ok, cacheControl: perVisit })).toEqual([]);
  });

  it("counts a stale stored copy, served without Cache-Control, as stored", () => {
    expect(judgePage(planner, { ...ok, cacheControl: null, nextCache: "STALE" })).toEqual([]);
  });

  it("fails anything but a 200", () => {
    expect(judgePage(planner, { ...ok, status: 404 })).toEqual(["answered 404, not 200"]);
  });

  it("covers the planner, a trip link, place and ride pages and a language copy", () => {
    const paths = PAGE_BUDGETS.map((b) => b.path);
    expect(paths).toEqual(expect.arrayContaining(["/", "/rides", "/nearby"]));
    expect(paths.some((p) => p.startsWith("/?from="))).toBe(true);
    expect(paths.some((p) => p.startsWith("/place/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("/rides/"))).toBe(true);
    expect(PAGE_BUDGETS.some((b) => b.cookie?.startsWith("lang="))).toBe(true);
  });
});
