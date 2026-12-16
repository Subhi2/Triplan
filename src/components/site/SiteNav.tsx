import Link from "next/link";
import { UpdatesBadge } from "@/components/community/UpdatesBadge";
import { translate, type Lang } from "@/lib/i18n";
import { SITE_NAME } from "@/lib/site";
import { LangButton } from "./LangSwitch";
import { SiteMenu } from "./SiteMenu";
import { ThemeToggle } from "./ThemeToggle";
import { SITE_LINKS, type SiteSection } from "./siteLinks";

export { SITE_LINKS, type SiteSection } from "./siteLinks";

/**
 * The top bar of the content pages (rides, places, trips, about): the name and the site's links.
 * Phones keep Plan a ride and Near me in view and put the rest behind "Menu".
 */
/**
 * Where the bar shows its links in full, by language (G12): the width the name, the two buttons
 * and every link need on one row, measured in each language. Kannada, Tamil and Malayalam need
 * more than the widest content page (about 75rem against 62rem), so they keep the Menu. Literal
 * class names, for Tailwind.
 */
const FULL_BAR: Record<Lang, { wide: string; narrow: string; menu: string } | null> = {
  en: { wide: "hidden @[58rem]:block", narrow: "@max-[58rem]:hidden", menu: "@[58rem]:hidden" },
  hi: { wide: "hidden @[59rem]:block", narrow: "@max-[59rem]:hidden", menu: "@[59rem]:hidden" },
  mr: { wide: "hidden @[62rem]:block", narrow: "@max-[62rem]:hidden", menu: "@[62rem]:hidden" },
  kn: null,
  ta: null,
  ml: null,
};

export function SiteNav({
  current,
  lang = "en",
}: {
  current?: SiteSection;
  /** Pages that read the language cookie pass it; the static content pages stay English. */
  lang?: Lang;
}) {
  const bar = FULL_BAR[lang];
  return (
    <nav
      aria-label={translate(lang, "nav.main")}
      // A container, so the links show in full only where the bar itself is wide enough (FULL_BAR):
      // content pages are 640 to 1024 px wide on any screen, and a full bar wrapped onto two rows.
      className="@container flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
    >
      <div className="flex items-center gap-x-1">
        <Link
          href="/"
          className="font-display inline-flex min-h-11 items-center text-xl font-extrabold tracking-tight"
        >
          {SITE_NAME}
        </Link>
        {/* A narrow bar has both in the Menu. */}
        {/* Where the links never show in full, both live in the Menu only. */}
        {bar && <ThemeToggle className={bar.narrow} />}
        {bar && <LangButton className={bar.narrow} />}
      </div>
      <div className="flex items-center gap-x-1">
        <ul className="flex flex-wrap items-center gap-x-1 text-sm font-bold">
          {SITE_LINKS.map((l) => (
            <li key={l.href} className={l.primary ? "" : (bar?.wide ?? "hidden")}>
              <Link
                href={l.href}
                aria-current={current === l.href ? "page" : undefined}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 hover:underline ${
                  current === l.href
                    ? "text-stone-900 dark:text-stone-100"
                    : "text-brand-dark dark:text-teal-300"
                }`}
              >
                {translate(lang, l.key)}
                {l.href === "/me" && <UpdatesBadge />}
              </Link>
            </li>
          ))}
        </ul>
        <SiteMenu
          className={bar?.menu ?? ""}
          current={current}
          links={SITE_LINKS.filter((l) => !l.primary)}
        />
      </div>
    </nav>
  );
}
