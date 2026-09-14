import { createAuthClient } from "better-auth/react";

const authClient = createAuthClient({
  baseURL: "http://localhost:3000",
});

export const {
  signIn,
  signUp,
  useSession,
  signOut,
  updateUser,
  changeEmail,
  changePassword,
} = authClient;
