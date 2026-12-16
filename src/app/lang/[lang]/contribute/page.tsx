import { ContributeView, contributeMetadata } from "@/app/contribute/view";
import { parseLang } from "@/lib/langs";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return contributeMetadata(parseLang((await params).lang));
}

export default async function ContributePage({ params }: Props) {
  return <ContributeView lang={parseLang((await params).lang)} />;
}
