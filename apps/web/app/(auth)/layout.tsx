import Link from "next/link"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/session"
import { Logo } from "@/components/brand/logo"
import { AuthScene } from "@/components/auth/auth-scene"

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (await getSession()) redirect("/")

  return (
    <AuthScene>
      <Link
        href="/"
        aria-label="n8n home"
        className="absolute top-[clamp(1.5rem,4.8vh,3.5rem)] left-[clamp(1.5rem,4vw,4.5rem)] rounded-md"
      >
        <Logo size="lg" />
      </Link>
      <div className="w-full max-w-92.5">{children}</div>
    </AuthScene>
  )
}
