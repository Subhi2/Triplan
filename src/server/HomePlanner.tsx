import { unstable_cache } from "next/cache";
import { Suspense } from "react";
import { Planner } from "@/components/trip/Planner";
import { ViewportHintProvider } from "@/components/ui/ViewportHint";
import type { Lang } from "@/lib/i18n";
import { stripGalleries } from "@/lib/rides";
import type { ViewportHint } from "@/lib/viewport";
import { aiEnabled } from "@/server/providers/llm";
import { powKey } from "@/server/services/proofOfWork";
import { listRides, rideGalleries } from "@/server/services/rideService";
import { PageLang } from "./PageLang";

/** Famous rides for "Try a famous ride", read at most hourly; none if the database is down. */
const famousRides = unstable_cache(() => listRides().catch(() => []), ["famous-rides"], {
  revalidate: 3600,
});

/** Our own credited photos per ride, for the same cards. */
const famousRidePhotos = unstable_cache(
  () => rideGalleries().catch(() => ({})),
  ["famous-ride-photos"],
  { revalidate: 3600 },
);

/**
 * The planner as the home page draws it: at `/` with a trip in its address (built per request,
 * src/app/page.tsx), and as the cached copy of the empty planner per language and screen
 * (src/app/home/[lang]/[hint]/page.tsx, served at `/` by src/middleware.ts).
 */
export async function HomePlanner({ lang, hint }: { lang: Lang; hint: ViewportHint }) {
  const [rides, galleries] = await Promise.all([famousRides(), famousRidePhotos()]);
  // useSearchParams in Planner needs a Suspense boundary. The hint renders the layout that fits
  // the screen from the start (src/lib/viewport.ts).
  return (
    <ViewportHintProvider hint={hint}>
      <PageLang lang={lang}>
        <Suspense>
          <Planner
            famousRides={rides}
            famousRidePhotos={stripGalleries(rides, galleries)}
            aiEnabled={aiEnabled()}
            postsOpen={powKey() !== null}
          />
        </Suspense>
      </PageLang>
    </ViewportHintProvider>
  );
}
