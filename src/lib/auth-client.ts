"use client";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

// usage:
//   authClient.signIn.social({ provider: "google", callbackURL: "/" })
//   authClient.signOut()
//   const { data: session } = authClient.useSession()
