import { z } from "zod";
import { lngLatSchema } from "@/lib/trip";
import { serializeTripUrl } from "@/lib/tripUrl";
import { ProviderError } from "@/server/providers/http";
import { getTripIntentProvider } from "@/server/providers/llm";
import { defaultWordsDeps, tripFromWords } from "@/server/services/tripFromWordsService";
import { countLater, takeDailyBudget } from "@/server/services/usage";
import { allowRequest } from "@/server/services/writeLimit";
import { translate } from "@/lib/i18n";
import { errorText, riderLang } from "@/server/errorText";

// One model call (15 s timeout, one retry) and a few place searches.
export const maxDuration = 40;

/** Requests per visitor per hour, and in all per UTC day (about US$0.002 each). */
const AI_PER_VISITOR_HOUR = 6;
const AI_PER_DAY = 200;

const bodySchema = z.object({
  text: z.string().trim().min(3).max(300),
  /** The map's centre, so "the coast" or a common town name resolves near the rider. */
  near: lngLatSchema.optional(),
});

const noStore = { "Cache-Control": "no-store" };

/** Why no trip came out, in the rider's language (the service words it in English). */
const WORDS_ERRORS = {
  unreadable: "e.words.unreadable",
  "no-start": "e.words.noStart",
  "not-found": "e.words.notFound",
  "no-destination": "e.words.noDestination",
} as const;

/**
 * POST { text, near? } -> { trip, query, summary, picked } | { error }
 * Reads a sentence ("2-day monsoon ride from Pune with waterfalls") into a planner trip. Off (404)
 * without ANTHROPIC_API_KEY. The text is sent to the model and never stored or logged.
 */
export async function POST(request: Request) {
  const provider = getTripIntentProvider();
  if (!provider) {
    return Response.json({ error: await errorText("e.words.off") }, { status: 404 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) {
    return Response.json({ error: await errorText("e.words.short") }, { status: 400 });
  }
  if (!(await allowRequest(request, { scope: "ai", limit: AI_PER_VISITOR_HOUR, windowS: 3600 }))) {
    return Response.json(
      { error: await errorText("e.words.tooMany") },
      { status: 429, headers: noStore },
    );
  }
  if (!(await takeDailyBudget("ai_trip", AI_PER_DAY))) {
    return Response.json(
      { error: await errorText("e.words.resting") },
      { status: 503, headers: noStore },
    );
  }

  try {
    const outcome = await tripFromWords(
      parsed.data.text,
      parsed.data.near,
      defaultWordsDeps(provider),
    );
    if (!outcome.ok) {
      const lang = await riderLang();
      const error =
        lang === "en"
          ? outcome.message
          : translate(
              lang,
              WORDS_ERRORS[outcome.reason],
              outcome.reason === "not-found" ? { name: outcome.name } : {},
            );
      return Response.json({ error, reason: outcome.reason }, { status: 422, headers: noStore });
    }
    countLater("ai_tokens_in", outcome.usage.tokensIn);
    countLater("ai_tokens_out", outcome.usage.tokensOut);
    return Response.json(
      {
        trip: outcome.trip,
        query: serializeTripUrl(outcome.trip),
        summary: outcome.summary,
        picked: outcome.picked,
      },
      { headers: noStore },
    );
  } catch (err) {
    // Never log the rider's text.
    console.error(
      "POST /api/trip-from-words failed",
      err instanceof ProviderError ? err.message : err,
    );
    return Response.json(
      { error: await errorText("e.words.aiDown") },
      { status: 502, headers: noStore },
    );
  }
}
