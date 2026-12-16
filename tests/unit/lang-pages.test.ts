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

const visit = (path: string, lang?: string) =>
  middleware(
    new NextRequest(`https://example.test${path}`, {
      headers: lang ? { cookie: `lang=${lang}` } : {},
    }),
  );

describe("static pages in the rider's language (G12)", () => {
  it("serves the language copy at the page's own address", () => {
    const res = visit("/about?x=1", "kn");
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://example.test/lang/kn/about?x=1");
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
    expect(config.matcher).not.toContain("/");
    expect(config.matcher.some((m) => m.startsWith("/place") || m.startsWith("/api"))).toBe(false);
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
