import { NextResponse, userAgent, type NextRequest } from "next/server";
import { LANG_COOKIE, parseLang } from "@/lib/langs";
import { guessViewport, parseViewportHint, VIEWPORT_COOKIE, viewportSegment } from "@/lib/viewport";

/**
 * Static content pages in the rider's language (G12, docs/02 "Languages"). Each has a cached copy
 * per language under src/app/lang/[lang]/; a rider whose `lang` cookie asks for one is served that
 * copy at the page's own address, so it draws in their language from the first paint and the
 * page stays static. The copies have no address of their own: a request for one is sent back to
 * the plain page, so search engines and shared links see one page per address.
 *
 * The empty planner (`/` with no query) is cached the same way, per language and screen: its copy
 * under src/app/home/[lang]/[hint]/ is picked from the `lang` and `vp` cookies, else the device
 * type, as src/server/viewportHint.ts does for pages built per request. `/` with a query (a trip,
 * a saved pack) still renders per request.
 *
 * Place and ride pages have a copy per language too (src/app/lang/[lang]/place/[slug],
 * …/rides/[slug]), built on its first visit. Pages that render per request (club and group ride
 * pages…) read the cookie themselves.
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  if (url.pathname === "/") {
    if (url.search !== "") return NextResponse.next();
    const hint =
      parseViewportHint(request.cookies.get(VIEWPORT_COOKIE)?.value) ??
      guessViewport(userAgent(request).device.type);
    const lang = parseLang(request.cookies.get(LANG_COOKIE)?.value);
    url.pathname = `/home/${lang}/${viewportSegment(hint)}`;
    return NextResponse.rewrite(url);
  }
  if (url.pathname.startsWith("/home/")) {
    url.pathname = "/";
    return NextResponse.redirect(url, 307);
  }
  if (url.pathname === "/lang" || url.pathname.startsWith("/lang/")) {
    url.pathname = url.pathname.replace(/^\/lang(\/[^/]*)?/, "") || "/";
    return NextResponse.redirect(url, 307);
  }
  const lang = parseLang(request.cookies.get(LANG_COOKIE)?.value);
  if (lang === "en") return NextResponse.next();
  url.pathname = `/lang/${lang}${url.pathname}`;
  return NextResponse.rewrite(url);
}

// The static pages with a copy per language (keep in step with src/app/lang/[lang]/), the empty
// planner, and the copies themselves.
export const config = {
  matcher: [
    "/",
    "/home/:path*",
    "/about",
    "/terms",
    "/rides",
    "/rides/:slug",
    "/place/:slug",
    "/bucket-list",
    "/contribute",
    "/trips",
    "/clubs/new",
    "/lang",
    "/lang/:path*",
  ],
};
