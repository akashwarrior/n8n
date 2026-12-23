import type { Metadata } from "next"
import { isGoogleAuthEnabled } from "@/lib/auth"
import { AuthForm } from "@/components/auth/auth-form"

export const metadata: Metadata = { title: "Sign in" }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const { next } = await searchParams

  return (
    <AuthForm
      mode="login"
      googleEnabled={isGoogleAuthEnabled}
      next={typeof next === "string" ? next : undefined}
    />
  )
}
