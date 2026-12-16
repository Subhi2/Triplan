import { describe, expect, it } from "vitest";
import { translate, type Lang, type MessageKey } from "@/lib/i18n";
import { bestTimeWords, categoryWords, detourWords } from "@/lib/placeWords";
import "@/server/messages";

const t =
  (lang: Lang) =>
  (key: MessageKey, vars?: Record<string, string | number>): string =>
    translate(lang, key, vars);

describe("place words", () => {
  it("say the same as the English helpers in English", () => {
    expect(categoryWords(t("en"), "temple")).toBe("Temple");
    expect(categoryWords(t("en"), "toll_booth")).toBe("Toll booth");
    expect(detourWords(t("en"), 0.3)).toBe("On route");
    expect(detourWords(t("en"), 2.64)).toBe("+2.6 km detour");
    expect(bestTimeWords(t("en"), "en", [10, 11, 12, 1, 2], true)).toBe("Usually best Oct–Feb");
    expect(bestTimeWords(t("en"), "en", [], false)).toBe("Best time not known yet");
    expect(bestTimeWords(t("en"), "en", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe("All year");
  });

  it("translate categories, detours and months", () => {
    expect(categoryWords(t("kn"), "temple")).toBe("ದೇವಾಲಯ");
    expect(detourWords(t("hi"), 0.2)).toBe("रास्ते पर");
    const kn = bestTimeWords(t("kn"), "kn", [10, 11, 12, 1, 2], false);
    expect(kn).toContain("ಉತ್ತಮ ಸಮಯ");
    expect(kn).not.toContain("Oct");
  });
});
