import { createAuthClient } from "better-auth/react"

// A relative auth URL works in development, previews, and production.
const authClient = createAuthClient()

export const {
  signIn,
  signUp,
  useSession,
  signOut,
  updateUser,
  changeEmail,
  changePassword,
} = authClient
