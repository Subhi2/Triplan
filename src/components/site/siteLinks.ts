import { communityEnabled } from "@/lib/community/enabled";
import type { MessageKey } from "@/lib/i18n";

/**
 * The site's screens, in one order everywhere: the content pages' bar, the planner's and Near
 * me's menu. `primary` links stay in view on phones; the rest go behind "Menu".
 */
const LINKS = [
  { href: "/", label: "Plan a ride", key: "nav.plan", primary: true },
  { href: "/nearby", label: "Near me", key: "nav.near", primary: true },
  { href: "/rides", label: "Famous rides", key: "nav.rides" },
  { href: "/bucket-list", label: "Bucket list", key: "nav.bucket", community: true },
  { href: "/trips", label: "Your trips", key: "nav.trips" },
  { href: "/group-rides", label: "Group rides", key: "nav.group", community: true },
  { href: "/clubs", label: "Clubs", key: "nav.clubs", community: true },
  { href: "/me", label: "Me", key: "nav.me", community: true },
  { href: "/about", label: "About", key: "nav.about" },
] as const;

export type SiteSection = (typeof LINKS)[number]["href"];

export interface SiteLink {
  href: SiteSection;
  label: string;
  /** The label in the reader's language. */
  key: MessageKey;
  primary?: boolean;
}

/** The site's links, without clubs, group rides and Me when community is off. */
export const SITE_LINKS: readonly SiteLink[] = LINKS.filter(
  (l) => communityEnabled || !("community" in l),
);
