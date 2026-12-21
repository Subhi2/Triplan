import type { Metadata } from "next";
import { RideView, rideMetadata } from "@/app/rides/[slug]/view";
import { parseLang } from "@/lib/langs";

// Like the English page: generated on first visit, refreshed at most daily.
export const revalidate = 86400;

/** None built ahead: each ride page is built on its first visit, then cached (ISR). Without
 * this, a page with a slug is rendered on every request. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  return rideMetadata(slug, parseLang(lang));
}

export default async function RidePage({ params }: Props) {
  const { lang, slug } = await params;
  return <RideView slug={slug} lang={parseLang(lang)} />;
}
