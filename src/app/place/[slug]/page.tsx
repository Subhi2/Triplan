import type { Metadata } from "next";
import { PlaceView, placeMetadata } from "./view";

// Place pages are generated on first visit and refreshed at most hourly (docs/02, "Caching").
// In other languages the middleware serves a copy (src/app/lang/[lang]/place/[slug]/page.tsx).
export const revalidate = 3600;

/** None built ahead: each place page is built on its first visit, then cached (ISR). Without
 * this, a page with a slug is rendered on every request. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return placeMetadata((await params).slug);
}

export default async function PlacePage({ params }: Props) {
  return <PlaceView slug={(await params).slug} lang="en" />;
}
