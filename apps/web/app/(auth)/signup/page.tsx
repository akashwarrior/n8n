import type { Metadata } from "next"
import { isGoogleAuthEnabled } from "@/lib/auth"
import { AuthForm } from "@/components/auth/auth-form"

export const metadata: Metadata = { title: "Create an account" }

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const { next } = await searchParams

  return (
    <AuthForm
      mode="signup"
      googleEnabled={isGoogleAuthEnabled}
      next={typeof next === "string" ? next : undefined}
    />
  )
}
