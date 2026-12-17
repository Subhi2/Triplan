import { notFound } from "next/navigation";
import { PageLang } from "@/server/PageLang";
import { DRAFT_LANGS, parseLang } from "@/lib/langs";
import { PageBoundary } from "@/components/ui/PageBoundary";

/**
 * The static content pages' copies in each language (G12). src/middleware.ts serves them at the
 * pages' own addresses when the `lang` cookie asks; each is built on its first visit and then
 * cached like the English page. Every page here is a thin copy of the English one: the page's
 * body lives next to the English page.
 */
export function generateStaticParams() {
  return [];
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const lang = parseLang((await params).lang);
  if (!DRAFT_LANGS.has(lang)) notFound();
  // The whole page, so the client pieces (the top bar's Menu, forms) are in the language too.
  // The boundary sits above the provider's <div>, the copy's first element (PageBoundary).
  return (
    <PageBoundary>
      <PageLang lang={lang}>{children}</PageLang>
    </PageBoundary>
  );
}
