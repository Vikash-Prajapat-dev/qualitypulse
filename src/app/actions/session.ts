"use server";

import { AuthError } from "next-auth";

import { signIn, signOut } from "@/auth";

// Public on purpose: these are the sign-in and sign-out buttons.
export async function loginAction(_: { failed?: true }, form: FormData) {
  try {
    await signIn("credentials", {
      phone: form.get("phone"),
      password: form.get("password"),
      redirectTo: "/dashboard",
    });
    return {};
  } catch (error) {
    // A successful sign-in throws a redirect, which must pass through.
    if (error instanceof AuthError) return { failed: true as const };
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
