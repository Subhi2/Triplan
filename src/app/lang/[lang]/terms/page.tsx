import { TermsView, termsMetadata } from "@/app/terms/view";
import { parseLang } from "@/lib/langs";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return termsMetadata(parseLang((await params).lang));
}

export default async function TermsPage({ params }: Props) {
  return <TermsView lang={parseLang((await params).lang)} />;
}
