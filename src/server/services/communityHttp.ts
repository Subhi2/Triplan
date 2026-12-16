import { z } from "zod";
import { communityEnabled } from "@/lib/community/enabled";
import type { RiderMe } from "@/lib/community/views";
import { CommunityError } from "./clubService";
import { currentRider } from "./riderService";
import { errorText } from "@/server/errorText";

// What every community route shares (docs/02, "Community (G6)"): answers are never cached, a
// rider's own requests need their device account and nickname, and service errors become the
// status they name.

export const NO_STORE = { "Cache-Control": "no-store" };

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: NO_STORE });

export const invalid = async (error: z.ZodError) =>
  json({ error: await errorText("e.invalidRequest"), issues: z.flattenError(error) }, 400);

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => undefined);
}

/** The rider behind the request, or the response to send instead (off, or no nickname yet). */
export async function requireRider(): Promise<RiderMe | Response> {
  if (!communityEnabled) return json({ error: await errorText("e.communityOff") }, 404);
  const me = await currentRider();
  return me ?? json({ error: await errorText("e.pickNickname"), code: "NO_RIDER" }, 401);
}

/** The rider behind the request, or null; never an error (for pages anyone may read). */
export async function optionalRider(): Promise<RiderMe | null> {
  return communityEnabled ? currentRider() : null;
}

/** A failed community call as its response. */
export async function failed(where: string, err: unknown): Promise<Response> {
  if (err instanceof CommunityError) {
    // A refusal from our services, in the rider's language (its message is the English).
    const error = err.key ? await errorText(err.key, err.vars) : err.message;
    return json({ error }, err.status);
  }
  console.error(`${where} failed`, err);
  return json({ error: await errorText("e.somethingWrong") }, 500);
}
