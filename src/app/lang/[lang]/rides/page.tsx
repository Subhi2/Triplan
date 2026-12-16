import { RidesView, ridesMetadata } from "@/app/rides/view";
import { parseLang } from "@/lib/langs";

// As the English page: the list changes only when the rides are seeded again.
export const revalidate = 86400;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return ridesMetadata(parseLang((await params).lang));
}

export default async function RidesPage({ params }: Props) {
  return <RidesView lang={parseLang((await params).lang)} />;
}
