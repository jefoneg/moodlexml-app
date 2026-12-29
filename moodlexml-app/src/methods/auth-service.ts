import { AuthSettings } from "@/constants/auth.settings";
import { SessionEnum } from "@/enums/session.enum";
import { EmailAuth, EmailAuthResponse, GoogleAuth, GoogleAuthResponse } from "@/types/google-auth.type";
import { Session } from "@/types/session.type";
import { User } from "@/types/user.type";
import { api } from "./api";
import { SessionStorageService } from "./session-storage";

/**
 * Checks if the given password is valid.
 *
 * @param    {string}   password The password from the user.
 * @returns  {boolean}           Returns `true` if the given password met the condition, otherwise `false`
 */
function isValidPassword(password: string): boolean {
  return AuthSettings.PASSWORD_LENGTH <= password.length && password.length <= 128;
}

/**
 * Handles the direct google signin/signup.
 *
 * @returns  {Promise<void>}
 */
async function handleGoogleSignin(): Promise<void> {
  if (!SessionStorageService.getItem<boolean>(SessionEnum.GOOGLE_OAUTH)) {
    SessionStorageService.setItem<boolean>(SessionEnum.GOOGLE_OAUTH, true);
  }

  const origin = window.location.origin;
  const payload: GoogleAuth = {
    provider: "google",
    callbackURL: `${origin}/`,
    errorCallbackURL: `${origin}/auth`,
    disableRedirect: true,
  };

  const response: unknown = await api<GoogleAuth>("POST", true, "sign-in/social", payload);
  const { url } = response as GoogleAuthResponse;

  if ("string" !== typeof url) {
    throw new Error("The sign-in URL was missing");
  }

  window.location.assign(url);
}

/**
 * Handles the email auth api.
 *
 * @param    {EmailAuth}                  payload   The payload containing the users' email, password, and name.
 * @param    {boolean}                    isSignup  A flag to determine the endpoint postfix.
 * @returns  {Promise<EmailAuthResponse>}           The successful response that contains the token.
 */
async function emailAuth(payload: EmailAuth, isSignup: boolean): Promise<EmailAuthResponse> {
  return (await api<EmailAuth>("POST", false, `account/${isSignup ? "signup" : "signin"}`, payload)) as EmailAuthResponse;
}

/**
 * Checks if the given search param exist in the current URL.
 *
 * @param    {string}   param The parameter to check in the current url.
 * @returns  {boolean}        Returns `true` if the given parameter exist in the current url, otherwise `false`.
 */
function hasSearchParams(param: string): boolean {
  const searchParams = new URL(window.location.href).searchParams;

  return Boolean(searchParams.get(param));
}

/**
 * Gets the session and user data from the server using the provided cookie.
 *
 * @returns  {Promise<Session>} The session and user data, or null when signed out.
 */
async function getSession(): Promise<Session> {
  return (await api<null>("GET", true, "get-session", null)) as Session;
}

export { emailAuth, handleGoogleSignin, isValidPassword, hasSearchParams, getSession };
