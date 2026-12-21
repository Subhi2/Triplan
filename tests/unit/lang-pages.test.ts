import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { langCopies, langPath } from "@/lib/langs";
import { en } from "@/lib/messages/en";
import * as communityMessages from "@/lib/messages/pages/community/en";
import * as infoMessages from "@/lib/messages/pages/info/en";
import * as uiMessages from "@/lib/messages/pages/ui/en";
import * as errorsMessages from "@/lib/messages/pages/errors/en";
import * as placeMessages from "@/lib/messages/pages/place/en";
import * as ridesMessages from "@/lib/messages/pages/rides/en";
import { config, middleware } from "@/middleware";

const visit = (path: string, lang?: string, extra: Record<string, string> = {}) =>
  middleware(
    new NextRequest(`https://example.test${path}`, {
      headers: { ...(lang ? { cookie: `lang=${lang}` } : {}), ...extra },
    }),
  );

describe("static pages in the rider's language (G12)", () => {
  it("serves the language copy at the page's own address", () => {
    const res = visit("/about?x=1", "kn");
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://example.test/lang/kn/about?x=1");
  });

  it("serves place and ride pages' copies at their own addresses", () => {
    expect(visit("/place/manjarabad-fort", "ta").headers.get("x-middleware-rewrite")).toBe(
      "https://example.test/lang/ta/place/manjarabad-fort",
    );
    expect(visit("/rides/pollachi-to-valparai", "ml").headers.get("x-middleware-rewrite")).toBe(
      "https://example.test/lang/ml/rides/pollachi-to-valparai",
    );
    expect(config.matcher).toEqual(expect.arrayContaining(["/place/:slug", "/rides/:slug"]));
  });

  it("leaves English, a missing cookie and unknown languages alone", () => {
    for (const lang of [undefined, "en", "fr"])
      expect(visit("/rides", lang).headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("sends a copy's own address back to the plain page", () => {
    for (const [from, to] of [
      ["/lang/hi/terms", "/terms"],
      ["/lang/hi/clubs/new", "/clubs/new"],
      ["/lang", "/"],
    ] as const) {
      const res = visit(from, "hi");
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(`https://example.test${to}`);
    }
  });

  it("matches only the static pages and the copies", () => {
    expect(config.matcher).toContain("/about");
    expect(config.matcher).toContain("/");
    expect(config.matcher.some((m) => m.startsWith("/api") || m.startsWith("/nearby"))).toBe(false);
  });

  it("names every copy for revalidation", () => {
    expect(langPath("en", "/rides")).toBe("/rides");
    expect(langCopies("/rides")).toEqual([
      "/rides",
      "/lang/kn/rides",
      "/lang/hi/rides",
      "/lang/ta/rides",
      "/lang/ml/rides",
      "/lang/mr/rides",
    ]);
  });
});

describe("the empty planner's cached copy", () => {
  const rewrite = (res: Response) => res.headers.get("x-middleware-rewrite");
  const phone =
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";

  it("serves / with no query from the copy for the language and screen", () => {
    expect(rewrite(visit("/"))).toBe("https://example.test/home/en/md-lg");
    expect(rewrite(visit("/", "kn", { "user-agent": phone }))).toBe(
      "https://example.test/home/kn/coarse",
    );
  });

  it("prefers the screen the browser reported last time", () => {
    const res = visit("/", undefined, { cookie: "vp=md.coarse", "user-agent": phone });
    expect(rewrite(res)).toBe("https://example.test/home/en/md-coarse");
  });

  it("leaves a planner link with a trip or a saved pack to render per request", () => {
    for (const path of ["/?from=a&to=b", "/?pack=abc", "/?v=car"])
      expect(rewrite(visit(path, "hi"))).toBeNull();
  });

  it("sends a copy's own address back to the planner", () => {
    const res = visit("/home/en/md-lg");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://example.test/");
  });
});

describe("content pages' words", () => {
  const areas = {
    place: [placeMessages, ["pd."]],
    rides: [ridesMessages, ["rides."]],
    community: [communityMessages, ["club.", "grp.", "room."]],
    info: [infoMessages, ["about.", "terms.", "contrib.", "trips.", "book.", "err.", "off."]],
    ui: [uiMessages, ["ui."]],
    errors: [errorsMessages, ["e."]],
  } as const;

  it("keeps each area to its own prefixes, so no key is defined twice", () => {
    const seen = new Set<string>();
    for (const [name, [messages, prefixes]] of Object.entries(areas)) {
      for (const key of Object.keys(messages.en)) {
        expect(
          prefixes.some((p) => key.startsWith(p)),
          `${name}: ${key}`,
        ).toBe(true);
        expect(seen.has(key), `${key} twice`).toBe(false);
        seen.add(key);
        expect(key in en).toBe(true);
      }
    }
  });
});
