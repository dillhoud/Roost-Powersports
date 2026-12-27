import { NextResponse, type NextRequest } from "next/server";

/**
 * First line of defence for the dealer portal: anyone without a dealer session cookie is sent
 * to the login page before the page even renders. This only checks that the cookie exists; the
 * portal layout, every page and every server action verify the signed session properly.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("roost_dealer")) {
    const url = new URL("/dealer/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // The portal pages. Login, password reset, invitations and the public CSV template stay open.
  matcher: ["/dealer", "/dealer/((?!login|forgot|reset|invite|template\\.csv).*)"],
};
