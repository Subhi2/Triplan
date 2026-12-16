import { beforeEach, describe, expect, it, vi } from "vitest";
import { translate, type MessageKey } from "@/lib/i18n";
import { issueText } from "@/lib/errorText";
import { hi as errorsHi } from "@/lib/messages/pages/errors/hi";

// Error messages in the rider's language (G12): the API reads the `lang` cookie; the English
// stays word for word what it was.

let cookie: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }),
}));
vi.mock("@/server/services/corridorService", () => ({ nearestTown: vi.fn() }));

const { GET } = await import("@/app/api/places/near-town/route");
const { CommunityError } = await import("@/server/services/clubService");
const { failed } = await import("@/server/services/communityHttp");

const badPosition = () => GET(new Request("http://localhost/api/places/near-town?lng=500&lat=1"));

describe("API errors in the rider's language", () => {
  beforeEach(() => {
    cookie = undefined;
  });

  it("sends the same status and shape, in English without the cookie", async () => {
    const res = await badPosition();
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid request" });
  });

  it("answers in the cookie's language", async () => {
    cookie = "hi";
    const res = await badPosition();
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: errorsHi["e.invalidRequest"] });
  });

  it("turns a community refusal into its status, with its values filled in", async () => {
    const err = new CommunityError("e.club.maxOwned", 409, { n: 3 });
    expect(err.message).toBe("You can own up to 3 clubs.");
    cookie = "hi";
    const res = await failed("test", err);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: translate("hi", "e.club.maxOwned", { n: 3 }) });
  });
});

describe("issueText", () => {
  const t = (key: MessageKey, vars?: Record<string, string | number>) => translate("hi", key, vars);

  it("puts a schema's English message into the reader's language", () => {
    expect(issueText(t, "Name the place")).toBe(errorsHi["e.form.nameThePlace"]);
  });

  it("reads the values back out of a message that has them", () => {
    expect(issueText(t, "The ride is shorter than 2 km.")).toBe(
      translate("hi", "e.file.short", { km: "2" }),
    );
  });

  it("leaves a message it does not know as it is", () => {
    expect(issueText(t, "Too small: expected string")).toBe("Too small: expected string");
  });
});
