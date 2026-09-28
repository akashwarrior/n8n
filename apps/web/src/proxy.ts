import { NextResponse, NextRequest } from "next/server";
import { auth } from "./lib/auth";

const publicPageRoutes = new Set(["/login", "/signup", "/landing"]);

function isPublicRoute(pathname: string) {
  return (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/webhooks") ||
    publicPageRoutes.has(pathname)
  );
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  const session = await auth.api.getSession({ headers: req.headers });

  if (!session) {
    const isApi = pathname.startsWith("/api/");
    if (!isApi) {
      return NextResponse.redirect(
        new URL(pathname === "/" ? "/landing" : "/login", req.nextUrl),
      );
    }
    return NextResponse.json(
      { success: false, message: "authentication failed" },
      { status: 401 },
    );
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-user-id", session.user.id);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp)$).*)",
  ],
};
