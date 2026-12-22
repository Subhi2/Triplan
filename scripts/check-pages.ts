/**
 * Checks the key pages' weight and caching against a production build (scripts/page-budgets.ts).
 *
 *   NEXT_DIST_DIR=.next-build pnpm build && NEXT_DIST_DIR=.next-build pnpm start
 *   pnpm check:pages                                   # against http://localhost:3000
 *   pnpm check:pages -- --base=https://triplan-blue.vercel.app
 *
 * The dev server neither minifies nor caches, so its numbers mean nothing here. Exits 1 when a
 * page is over its limit or cannot be stored.
 */
import { judgePage, PAGE_BUDGETS } from "./page-budgets";

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

async function main() {
  const base = (arg("base") ?? "http://localhost:3000").replace(/\/$/, "");
  let failed = 0;
  for (const budget of PAGE_BUDGETS) {
    // The second load is judged: a place or ride page is built on its first visit, and that
    // first answer carries no Cache-Control under next start.
    const load = () =>
      fetch(`${base}${budget.path}`, {
        headers: budget.cookie ? { cookie: budget.cookie } : {},
        redirect: "manual",
      });
    await (await load()).arrayBuffer();
    const res = await load();
    const bytes = (await res.arrayBuffer()).byteLength;
    const cacheControl = res.headers.get("cache-control");
    const problems = judgePage(budget, {
      status: res.status,
      bytes,
      cacheControl,
      nextCache: res.headers.get("x-nextjs-cache"),
    });
    const size = `${(bytes / 1000).toFixed(0)} / ${budget.maxKb} KB`;
    if (problems.length === 0) {
      console.log(`ok    ${budget.name.padEnd(18)} ${size}${budget.cached ? ", cached" : ""}`);
    } else {
      failed++;
      console.log(`FAIL  ${budget.name.padEnd(18)} ${size}: ${problems.join("; ")}`);
    }
  }
  if (failed > 0) {
    console.log(
      `\n${failed} page(s) failed. See scripts/page-budgets.ts for why the limits exist.`,
    );
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
