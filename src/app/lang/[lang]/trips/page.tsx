import { TripsView, tripsMetadata } from "@/app/trips/view";
import { parseLang } from "@/lib/langs";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return tripsMetadata(parseLang((await params).lang));
}

export default async function TripsPage({ params }: Props) {
  return <TripsView lang={parseLang((await params).lang)} />;
}
