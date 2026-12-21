import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LANGS, type Lang } from "@/lib/langs";
import { allViewportHints, parseViewportSegment, viewportSegment } from "@/lib/viewport";
import { HomePlanner } from "@/server/HomePlanner";

/**
 * The empty planner (`/` with no query), cached per language and screen. src/middleware.ts serves
 * it at `/` itself, from the `lang` and `vp` cookies (or the device type); it has no address of
 * its own. The page used to be built on every visit, so each crawler hit ran a function (G12,
 * docs/02 "Languages").
 *
 * force-static: useSearchParams in the Planner reads an empty query here instead of leaving the
 * planner out of the HTML; in the browser it reads the real address.
 */
export const dynamic = "force-static";
export const revalidate = 3600;
// Every copy is built ahead (below); any other address is not one.
export const dynamicParams = false;

/**
 * Every language and screen, built ahead: behind the middleware's rewrite, a copy left to its
 * first visit was rendered on every request instead (next start matches the original `/`).
 */
export function generateStaticParams() {
  return LANGS.flatMap((lang) =>
    allViewportHints().map((hint) => ({ lang, hint: viewportSegment(hint) })),
  );
}

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomeCopy({
  params,
}: {
  params: Promise<{ lang: string; hint: string }>;
}) {
  const { lang, hint } = await params;
  const viewport = parseViewportSegment(hint);
  if (!(LANGS as readonly string[]).includes(lang) || !viewport) notFound();
  return <HomePlanner lang={lang as Lang} hint={viewport} />;
}
