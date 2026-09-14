import { NextResponse, NextRequest } from "next/server";
import { auth } from "./lib/auth";

const publicRoutes = ["/api/auth", "/login", "/signup", "/landing"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (publicRoutes.some((route) => pathname.startsWith(route))) {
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
      { status: 403 },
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
    // Exclude static files, image optimizations, and .png files
    "/((?!_next/static|_next/image|.*\\.png$).*)",
  ],
};
