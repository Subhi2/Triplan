import { z } from "zod";
import type { GeocodeResult } from "@/lib/trip";
import { getGeocodingProvider } from "@/server/providers/geocoding";
import { ourSuggestions, suggestPlaces } from "@/server/services/suggestService";
import { allowRequestOrOpen, REQUEST_LIMITS } from "@/server/services/writeLimit";
import { errorText } from "@/server/errorText";

const querySchema = z.object({
  q: z.string().trim().min(2).max(200),
  // suggest: our places, then Photon, while the rider types. local: our places only, shown while
  // Photon's answer is on its way. osm: Nominatim, when Enter is pressed.
  source: z.enum(["suggest", "local", "osm"]).default("suggest"),
  // Map centre and zoom, to prefer nearby suggestions.
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
  // Only a hint, so out-of-range values are clamped rather than failing the search: a small map
  // (a short phone screen, or the keyboard up) fits India below zoom 0.
  zoom: z.coerce
    .number()
    .transform((zoom) => Math.min(22, Math.max(0, zoom)))
    .optional(),
});

/** GET ?q=&source=suggest|local|osm&lat=&lon=&zoom= -> { results: GeocodeResult[] } */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    return Response.json(
      { error: await errorText("e.invalidQuery"), issues: z.flattenError(parsed.error) },
      { status: 400 },
    );
  }
  const { q, source, lat, lon, zoom } = parsed.data;
  // Only the Nominatim fallback is limited: suggestions are cached and mostly our own places.
  if (source === "osm" && !(await allowRequestOrOpen(request, REQUEST_LIMITS.nominatim))) {
    return Response.json(
      { error: await errorText("e.tooManySearches") },
      { status: 429, headers: { "Retry-After": "3600" } },
    );
  }

  try {
    let results: GeocodeResult[];
    if (source === "suggest") {
      const near =
        lat !== undefined && lon !== undefined ? ([lon, lat] as [number, number]) : undefined;
      results = await suggestPlaces(q, { near, zoom });
    } else if (source === "local") {
      results = await ourSuggestions(q);
    } else {
      const hits = await getGeocodingProvider().search(q, { limit: 5 });
      results = hits.map((h) => ({
        id: h.id,
        name: h.name,
        label: h.label,
        location: h.location,
        source: "osm",
      }));
    }
    return Response.json(
      { results },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } },
    );
  } catch (err) {
    console.error("GET /api/geocode failed", err);
    return Response.json({ error: await errorText("e.searchDown") }, { status: 502 });
  }
}
