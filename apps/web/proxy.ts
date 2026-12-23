import { NextResponse, type NextRequest } from "next/server"
import { getSessionCookie } from "better-auth/cookies"

const PUBLIC_PAGES = new Set(["/", "/login", "/signup", "/robots.txt"])
const PUBLIC_API_PREFIXES = ["/api/auth", "/api/webhooks", "/api/health"]

function isWithin(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

// Optimistic gate only: it checks that a session cookie is present so signed-out
// visitors are redirected early. Every page and API route verifies the session
// against the database itself (see lib/session.ts and lib/api-server.ts).
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl

  if (
    PUBLIC_PAGES.has(pathname) ||
    PUBLIC_API_PREFIXES.some((prefix) => isWithin(pathname, prefix))
  ) {
    return NextResponse.next()
  }

  if (getSessionCookie(req)) return NextResponse.next()

  if (isWithin(pathname, "/api")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = new URL("/login", req.nextUrl)
  url.searchParams.set("next", `${pathname}${search}`)
  return NextResponse.redirect(url)
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff2)$).*)",
  ],
}
