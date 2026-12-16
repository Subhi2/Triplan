import type { PowPayload } from "./proofOfWork";
import { powKey, spendProofOfWork } from "./proofOfWork";
import { errorText } from "../errorText";
import { allowWrite } from "./writeLimit";

// The checks every rider's post passes before it is read (docs/02, "Reviews, photos and road
// reports"): posting is open, the visitor is under the hourly write limit, and the proof of work
// is valid and not spent before.

const json = (error: string, status: number, headers?: HeadersInit) =>
  Response.json({ error }, { status, headers });

/** An error response, or null when the post may go ahead (and its proof of work is now spent). */
export async function gatePost(request: Request, pow: PowPayload): Promise<Response | null> {
  if (!powKey()) return json(await errorText("e.postingClosed"), 503);
  if (!(await allowWrite(request))) {
    return json(await errorText("e.tooManyPosts"), 429, { "Retry-After": "3600" });
  }
  const check = await spendProofOfWork(pow);
  if (check === "expired") return json(await errorText("e.powExpired"), 403);
  if (check !== "ok") return json(await errorText("e.powFailed"), 403);
  return null;
}
