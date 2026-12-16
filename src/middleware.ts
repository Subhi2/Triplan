import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, parseLang } from "@/lib/langs";

/**
 * Static content pages in the rider's language (G12, docs/02 "Languages"). Each has a cached copy
 * per language under src/app/lang/[lang]/; a rider whose `lang` cookie asks for one is served that
 * copy at the page's own address, so it draws in their language from the first paint and the
 * page stays static. The copies have no address of their own: a request for one is sent back to
 * the plain page, so search engines and shared links see one page per address.
 *
 * Pages that render per request (place, ride, club pages…) read the cookie themselves.
 */
export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  if (url.pathname === "/lang" || url.pathname.startsWith("/lang/")) {
    url.pathname = url.pathname.replace(/^\/lang(\/[^/]*)?/, "") || "/";
    return NextResponse.redirect(url, 307);
  }
  const lang = parseLang(request.cookies.get(LANG_COOKIE)?.value);
  if (lang === "en") return NextResponse.next();
  url.pathname = `/lang/${lang}${url.pathname}`;
  return NextResponse.rewrite(url);
}

// The static pages with a copy per language (keep in step with src/app/lang/[lang]/), and the
// copies themselves.
export const config = {
  matcher: [
    "/about",
    "/terms",
    "/rides",
    "/bucket-list",
    "/contribute",
    "/trips",
    "/clubs/new",
    "/lang",
    "/lang/:path*",
  ],
};
