import type { Metadata } from "next";
import { PlaceView, placeMetadata } from "@/app/place/[slug]/view";
import { parseLang } from "@/lib/langs";

// Like the English page: generated on first visit, refreshed at most hourly.
export const revalidate = 3600;

/** None built ahead: each place page is built on its first visit, then cached (ISR). Without
 * this, a page with a slug is rendered on every request. */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return placeMetadata((await params).slug);
}

export default async function PlacePage({ params }: Props) {
  const { lang, slug } = await params;
  return <PlaceView slug={slug} lang={parseLang(lang)} />;
}
