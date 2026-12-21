// What the service worker must never put in Cache Storage. Its default rules cache every
// same-origin /api/ answer and every cross-origin response. That would store Google reviews,
// photos and map tiles (Maps ToS 3.2.3(b): no caching) and the rider's position (/api/places/near).

const GOOGLE_HOST =
  /(^|\.)(google\.com|googleapis\.com|gstatic\.com|googleusercontent\.com|ggpht\.com)$/i;

/** True for requests the service worker sends to the network only, with no cached copy. */
export function isNeverCached(url: URL, sameOrigin: boolean): boolean {
  if (sameOrigin) return url.pathname.startsWith("/api/");
  return GOOGLE_HOST.test(url.hostname);
}

/**
 * Pages the service worker hands straight from the network to the browser, with no cached copy:
 * every page but the planner (cached for saved packs) and the trips list (opened offline). The
 * default rule copies each page into its cache as it passes it on, which delivered Famous rides
 * (1.2 MB) in up to a second instead of 60 ms while the cached scripts ran at once: hydration then
 * paused part-way and React threw a mismatch (#418) and redrew the page (docs/02, "Service
 * worker"). With no signal these pages still show /~offline.
 */
export function isPassedStraight(request: Request, url: URL, sameOrigin: boolean): boolean {
  return (
    sameOrigin &&
    request.mode === "navigate" &&
    url.pathname !== "/" &&
    url.pathname !== "/trips" &&
    !url.pathname.startsWith("/api/")
  );
}
