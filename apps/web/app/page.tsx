import type { Metadata } from "next"
import { getSession } from "@/lib/session"
import { site } from "@/lib/site"
import { Landing } from "@/components/landing/landing"
import { Overview } from "@/components/overview/overview"
import { AppShell } from "@/components/shell/app-shell"

export async function generateMetadata(): Promise<Metadata> {
  const session = await getSession()
  if (!session?.user) {
    return { title: { absolute: `${site.name} — ${site.tagline}` } }
  }
  return { title: "Overview" }
}

export default async function HomePage() {
  const session = await getSession()

  if (!session?.user) {
    return <Landing />
  }

  return (
    <AppShell user={session.user}>
      <Overview name={session.user.name.trim().split(/\s+/)[0] || "there"} />
    </AppShell>
  )
}
