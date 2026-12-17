import { expect, test } from "@playwright/test";

// Content pages in the rider's language (G12, docs/02 "Languages"): static pages through their
// per-language copy, served at their own address; per-request pages from the cookie; the 404 page
// once it runs. Without the cookie everything stays English.

test.describe("content pages in Hindi", () => {
  test.beforeEach(async ({ context }, testInfo) => {
    await context.addCookies([
      { name: "lang", value: "hi", url: testInfo.project.use.baseURL ?? "http://localhost:3100" },
    ]);
  });

  test("a static page draws its copy at its own address", async ({ page }) => {
    await page.goto("/rides");
    await expect(page.getByRole("heading", { level: 1, name: "मशहूर राइड्स" })).toBeVisible();
    await expect(page).toHaveURL(/\/rides$/);
    await expect(page.locator('[lang="hi"]').first()).toBeAttached();
  });

  test("the Terms say the English text is the one that counts", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByText(/मान्य अंग्रेज़ी पाठ/)).toBeVisible();
  });

  test("a copy has no address of its own", async ({ page }) => {
    await page.goto("/lang/hi/terms");
    await expect(page).toHaveURL(/\/terms$/);
  });

  test("a page rendered per request reads the cookie", async ({ page }) => {
    await page.goto("/rides/pollachi-to-valparai");
    await expect(page.getByRole("link", { name: "मशहूर राइड्स" }).first()).toBeAttached();
  });

  test("the 404 page switches once it runs", async ({ page }) => {
    await page.goto("/no-such-road");
    await expect(page.getByRole("heading", { name: "यह सड़क कहीं नहीं जाती" })).toBeVisible();
  });
});

test("English without the cookie", async ({ page }) => {
  await page.goto("/rides");
  await expect(page.getByRole("heading", { level: 1, name: "Famous rides" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByText(/मान्य अंग्रेज़ी पाठ/)).toHaveCount(0);
});

test("a wide content page has its own language button", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "phones choose the language in the Menu");
  // A full reload into the Hindi copy, which the dev server builds on its first visit.
  test.setTimeout(90_000);
  await page.goto("/rides");
  await page.getByRole("button", { name: "Language: English" }).click();
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "मशहूर राइड्स" })).toBeVisible({
    timeout: 30_000,
  });
  // The button now names the language in view, and the draft note shows under the choices.
  await page.getByRole("button", { name: /हिन्दी/ }).first().click();
  // (The narrow bar's Menu holds the same note, hidden at this width.)
  await expect(
    page.getByText("AI का मसौदा, अभी जाँचा नहीं गया").filter({ visible: true }),
  ).toHaveCount(1);
  await context.clearCookies({ name: "lang" });
});
