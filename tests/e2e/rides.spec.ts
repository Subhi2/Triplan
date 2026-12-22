import { expect, test } from "@playwright/test";

// Famous rides are read from the ride table (seeded with `pnpm db:seed-rides`); these pages make
// no routing calls, so the tests use the real pages without mocks.

test("the gallery lists the famous rides with their numbers", async ({ page }) => {
  await page.goto("/rides");
  await expect(page.getByRole("heading", { name: "Famous rides", level: 1 })).toBeVisible();
  const cards = page.getByRole("list", { name: "Famous rides" }).getByRole("link");
  expect(await cards.count()).toBeGreaterThanOrEqual(15);
  await expect(page.getByRole("link", { name: /Pollachi to Valparai/ })).toContainText(
    "40 hairpins",
  );
});

test("the gallery filters rides by part of India and by month", async ({ page }) => {
  await page.goto("/rides");
  const cards = page.getByRole("list", { name: "Famous rides" }).getByRole("link");
  // Count once the list has drawn (on a busy dev server it once counted 0).
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.getByRole("button", { name: "North and Himalaya" }).click();
  await expect(page.getByRole("link", { name: /Pollachi to Valparai/ })).toHaveCount(0);
  expect(await cards.count()).toBeLessThan(all);
  // High passes are not ridden in January.
  await page.getByRole("combobox").selectOption({ label: "Jan" });
  await expect(page.getByText("No famous ride fits that yet.")).toBeVisible();
  await page.getByRole("button", { name: "Show all rides" }).click();
  await expect(cards).toHaveCount(all);
});

test("a ride page shows the route's facts and opens it in the planner", async ({ page }) => {
  await page.goto("/rides/pollachi-to-valparai");
  await expect(page).toHaveTitle(/Pollachi to Valparai/);
  await expect(page.getByRole("heading", { name: "Pollachi to Valparai", level: 1 })).toBeVisible();
  // On phones the photo pushes the facts below the fold; their numbers count up once in view.
  const facts = page.locator("dl").first();
  await facts.scrollIntoViewIfNeeded();
  await expect(facts).toContainText("Hairpins40");
  await expect(page.getByRole("heading", { name: "Ups and downs" })).toBeVisible();

  const plan = page.getByRole("link", { name: "Plan this ride" });
  const href = decodeURIComponent((await plan.getAttribute("href")) ?? "");
  expect(href).toMatch(/^\/\?from=Pollachi@77\.00873,10\.65882&to=Valparai@76\.95573,10\.32799/);

  const jsonLd = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}",
  ) as { "@type": string; itinerary: { numberOfItems: number } };
  expect(jsonLd["@type"]).toBe("TouristTrip");
  expect(jsonLd.itinerary.numberOfItems).toBe(2);
});

test("an unknown ride is a 404", async ({ page }) => {
  const res = await page.goto("/rides/no-such-ride");
  expect(res?.status()).toBe(404);
});

test("the empty planner offers famous rides that open in the planner", async ({ page }) => {
  await page.goto("/");
  const strip = page.getByRole("region", { name: "Try a famous ride" });
  await expect(strip).toBeVisible();
  const first = strip.locator("[data-ride]").first();
  expect(decodeURIComponent((await first.getAttribute("href")) ?? "")).toMatch(/^\/\?from=.+&to=/);
});
