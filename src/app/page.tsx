import type { Metadata } from "next";
import { SITE_NAME, tripHeadline } from "@/lib/site";
import { parseTripUrl } from "@/lib/tripUrl";
import { HomePlanner } from "@/server/HomePlanner";
import { langFromCookie } from "@/server/lang";
import { viewportHint } from "@/server/viewportHint";

/*
 * The planner with a trip in its address (?from=…&to=…), built per request for the trip's own
 * title and share card. The empty planner (`/` with no query) never reaches this page:
 * src/middleware.ts serves a cached copy instead (src/app/home/[lang]/[hint]/page.tsx).
 */

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** A shared planner link (?from=…&to=…) gets its own title and share card. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      query.append(key, v);
    }
  }
  const trip = parseTripUrl(query);
  const stops = [trip.from, ...trip.via, trip.to].filter((s) => s !== null);
  if (stops.length < 2) return { alternates: { canonical: "/" } };

  const headline = tripHeadline(stops.map((s) => s.label));
  const card = new URLSearchParams({ v: trip.vehicle });
  if (trip.from) card.set("from", query.get("from")!);
  for (const via of query.getAll("via")) card.append("via", via);
  if (trip.to) card.set("to", query.get("to")!);
  const description = `Temples, forts, viewpoints, waterfalls and food stops along the road, in km order. Planned on ${SITE_NAME}.`;
  const images = [{ url: `/og/plan?${card.toString()}`, width: 1200, height: 630, alt: headline }];
  return {
    title: `${headline} · ${SITE_NAME}`,
    description,
    alternates: { canonical: "/" },
    openGraph: { siteName: SITE_NAME, type: "website", title: headline, description, images },
    twitter: { card: "summary_large_image", title: headline, description, images },
  };
}

export default async function HomePage() {
  const [hint, lang] = await Promise.all([viewportHint(), langFromCookie()]);
  return <HomePlanner lang={lang} hint={hint} />;
}
