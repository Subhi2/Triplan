import { NewClubView, newClubMetadata } from "@/app/clubs/new/view";
import { parseLang } from "@/lib/langs";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return newClubMetadata(parseLang((await params).lang));
}

export default async function NewClubPage({ params }: Props) {
  return <NewClubView lang={parseLang((await params).lang)} />;
}
