"use server";

import { cookies } from "next/headers";

/**
 * Clears the authentication state by deleting the relevant cookies.
 *
 * @returns {Promise<void>} Resolves when the authentication cookies are cleared.
 */
export async function clearAuthState(): Promise<void> {
  const cookieStore = await cookies();

  ["better-auth.state", "better-auth.session_token"].forEach((cookieName) => {
    cookieStore.delete(cookieName);
  });
}

/**
 * Gets the authentication cookie value.
 *
 * @returns  {Promise<string>} The value of the authentication cookie, or an empty string if not found.
 */
export async function getAuthCookie(): Promise<string> {
  const cookieStore = await cookies();

  return cookieStore.get("better-auth.session_token")?.value || "";
}
