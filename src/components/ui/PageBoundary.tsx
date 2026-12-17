import { Suspense } from "react";

/**
 * The outermost element of a large page: a Suspense boundary with no fallback.
 *
 * Next.js starts hydrating as soon as its scripts run, while a big page's HTML and data may still
 * be arriving: through the service worker (which copies the HTML into its cache as it passes it
 * on) or on a slow connection, with the scripts already cached. Hydration then pauses part-way and
 * resumes; outside a boundary React could resume one level too deep (inside the page's first
 * element) and throw a hydration mismatch (#418), redrawing the whole page. Inside one it retries
 * the page from its start.
 *
 * It goes in the page, after any notFound(): a boundary above the page (in a layout) lets Next.js
 * send the response before the page decides it does not exist, and a missing page answers 200.
 */
export function PageBoundary({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
