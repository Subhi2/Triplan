import { notFound } from "next/navigation";
import { PageLang } from "@/server/PageLang";
import { DRAFT_LANGS, parseLang } from "@/lib/langs";

/**
 * The content pages' copies in each language (G12). src/middleware.ts serves them at the pages'
 * own addresses when the `lang` cookie asks. Every page here is a thin copy of the English one:
 * the page's body lives next to the English page.
 *
 * Every language is built ahead for the pages without a slug: behind the middleware's rewrite, a
 * copy left to its first visit rendered on every request under `next start` (it matches the
 * original address). Place and ride copies (one per slug) are still built on their first visit.
 */
export function generateStaticParams() {
  return [...DRAFT_LANGS].map((lang) => ({ lang }));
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
  return <PageLang lang={lang}>{children}</PageLang>;
}
