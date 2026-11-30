import Link from "next/link";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";

/** The foot of the content pages: the data credits, About, the terms and takedowns. */
export function SiteFooter({ lang = "en" }: { lang?: Lang }) {
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string>) =>
    translate(lang, key, vars);
  return (
    <footer className="mt-6 flex flex-col gap-2 border-t border-stone-200 pt-4 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400">
      <p>
        {t("foot.mapData")}{" "}
        <a className="underline" href="https://www.openstreetmap.org/copyright">
          {t("foot.osm")}
        </a>{" "}
        {t("foot.rest")}
      </p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <Link href="/about" className="inline-flex min-h-11 items-center underline md:min-h-0">
          {t("foot.about", { name: SITE_NAME })}
        </Link>
        <Link href="/contribute" className="inline-flex min-h-11 items-center underline md:min-h-0">
          {t("foot.add")}
        </Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center underline md:min-h-0">
          {t("foot.terms")}
        </Link>
        <Link
          href="/terms#takedown"
          className="inline-flex min-h-11 items-center underline md:min-h-0"
        >
          {t("foot.takedown")}
        </Link>
      </p>
    </footer>
  );
}
