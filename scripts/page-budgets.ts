/**
 * What each key page may weigh, and whether a CDN may store it (scripts/check-pages.ts runs these
 * against a production build; CI runs it after `next build`).
 *
 * Why: in December 2026 the planner grew to 573 KB (every famous ride's photo gallery) and was
 * built on every visit, so crawlers used up Vercel's monthly transfer and the site was paused.
 * Nothing measured either. The limits leave room above the sizes of 2026-12-22; raise one only
 * with a reason in the commit.
 */

export interface PageBudget {
  /** What the page is, for the report. */
  name: string;
  path: string;
  /** Sent as the Cookie header: a language copy is picked by the `lang` cookie. */
  cookie?: string;
  /** Largest HTML body allowed, in KB (1,000 bytes). */
  maxKb: number;
  /** The page must be storable by a CDN (`s-maxage` in Cache-Control), not built per visit. */
  cached: boolean;
}

/** A trip link, built per request for its own title and share card. */
const TRIP =
  "/?from=Bengaluru@77.5946,12.9716&via=Sakleshpur@75.785,12.943&to=Kalasa@75.356,13.234&v=bike&c=5";

export const PAGE_BUDGETS: PageBudget[] = [
  // 160 KB in English, 314 KB in Hindi (the language's words ride along).
  { name: "planner", path: "/", maxKb: 220, cached: true },
  { name: "planner in Hindi", path: "/", cookie: "lang=hi", maxKb: 400, cached: true },
  { name: "trip link", path: TRIP, maxKb: 220, cached: false },
  // 66 KB and 130 KB.
  { name: "place page", path: "/place/manjarabad-fort", maxKb: 120, cached: true },
  { name: "ride page", path: "/rides/pollachi-to-valparai", maxKb: 200, cached: true },
  // 646 KB (1.2 MB with every gallery): mostly the 102 cards' markup, which compresses well.
  { name: "famous rides", path: "/rides", maxKb: 800, cached: true },
  { name: "bucket list", path: "/bucket-list", maxKb: 800, cached: true },
  // 46 KB; 220 KB in Kannada.
  { name: "about", path: "/about", maxKb: 80, cached: true },
  { name: "about in Kannada", path: "/about", cookie: "lang=kn", maxKb: 300, cached: true },
  // 22 KB, built per request for the rider's position.
  { name: "near me", path: "/nearby", maxKb: 60, cached: false },
];

export interface PageResult {
  status: number;
  bytes: number;
  cacheControl: string | null;
  /** Next.js's `x-nextjs-cache` (HIT, STALE, MISS…): sent only for pages it stores. */
  nextCache?: string | null;
}

/** What is wrong with a page's response, if anything. */
export function judgePage(budget: PageBudget, result: PageResult): string[] {
  const problems: string[] = [];
  if (result.status !== 200) problems.push(`answered ${result.status}, not 200`);
  const kb = result.bytes / 1000;
  if (kb > budget.maxKb)
    problems.push(`weighs ${kb.toFixed(0)} KB, over its ${budget.maxKb} KB limit`);
  // A stale copy served while it is rebuilt carries no Cache-Control under next start, but is
  // still a stored page; a page built per visit has neither.
  const storable = /\bs-maxage=\d+/.test(result.cacheControl ?? "") || Boolean(result.nextCache);
  if (budget.cached && !storable)
    problems.push(`cannot be stored by the CDN (Cache-Control: ${result.cacheControl ?? "none"})`);
  return problems;
}
