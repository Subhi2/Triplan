import { AboutView, aboutMetadata } from "@/app/about/view";
import { parseLang } from "@/lib/langs";

// The numbers are refreshed at most hourly, like the English page.
export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props) {
  return aboutMetadata(parseLang((await params).lang));
}

export default async function AboutPage({ params }: Props) {
  return <AboutView lang={parseLang((await params).lang)} />;
}
