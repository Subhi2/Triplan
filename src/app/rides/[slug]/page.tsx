import type { Metadata } from "next";
import { RideView, rideMetadata } from "./view";

// Rides change only when seeded again, their places when OpenStreetMap is imported again.
// In other languages the middleware serves a copy (src/app/lang/[lang]/rides/[slug]/page.tsx).
export const revalidate = 86400;

/** None built ahead: each ride page is built on its first visit, then cached (ISR). Without
 * this, a page with a slug is rendered on every request. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return rideMetadata((await params).slug, "en");
}

export default async function RidePage({ params }: Props) {
  return <RideView slug={(await params).slug} lang="en" />;
}
