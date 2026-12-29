"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle, Lock03, Mail01, UserPlus01 } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import AlertCard from "@/components/base/alerts/alert";
import { Button } from "@/components/base/buttons/button";
import { HintText } from "@/components/base/input/hint-text";
import { Input, InputBase, TextField } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { MoodleXmlLogo } from "@/components/foundations/logo/moodlexml-logo";
import { AuthSettings } from "@/constants/auth.settings";
import { ProjectConstant } from "@/constants/project.constant";
import { SessionEnum } from "@/enums/session.enum";
import { getFriendlyError } from "@/methods/api";
import { emailAuth, handleGoogleSignin, hasSearchParams, isValidPassword } from "@/methods/auth-service";
import { clearAuthState } from "@/methods/cookies";
import { SessionStorageService } from "@/methods/session-storage";
import { AlertCardProps } from "@/types/alert.type";
import { EmailAuth } from "@/types/google-auth.type";
import { cx } from "@/utils/cx";

export default function AuthForms() {
  const popupRef = useRef<Window | null>(null);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [signup, setSignUp] = useState<boolean>(false);
  const [error, setError] = useState<AlertCardProps>({
    alertConstants: {
      title: "",
      message: "",
      buttonText: "",
    },
    state: "success",
  });
  const [hasError, setHasError] = useState<boolean>(false);
  const [errorOccurrence, setErrorOccurrence] = useState(0);
  const singular = signup ? "Sign up" : "Log in";
  const router = useRouter();

  function genericError(error?: string) {
    setErrorOccurrence((occurrence) => occurrence + 1);
    setHasError(true);
    setError({
      alertConstants: {
        title: "Authentication Failed",
        message: error ? error : "There was a problem with that action. Please check your credentials and try again.",
        buttonText: "Dismiss",
      },
      state: "error",
    });
  }

  async function handleGoogleAuth(): Promise<void> {
    if (hasSearchParams("error")) {
      clearAuthState();
    }

    try {
      await handleGoogleSignin();
    } catch (error) {
      genericError(getFriendlyError(error, "We couldn’t connect to Google sign-in. Please try again."));
    }
  }

  async function handleEmailAuth(event: React.SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const payload: EmailAuth = {
      ...(signup ? { name } : {}),
      email,
      password,
    };

    try {
      const { token } = await emailAuth(payload, signup);
      if (token) {
        router.push("/");
      } else {
        clearAuthState();
        genericError();
      }
    } catch (error) {
      clearAuthState();
      genericError(getFriendlyError(error, "We couldn’t complete sign-in. Please check your details and try again."));
    }
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    const oauthError = url.searchParams.get("error");
    if (oauthError) {
      const message = "email_not_allowed" === oauthError
        ? "Google sign-in currently supports Gmail accounts only. Use a Gmail account, or sign up with your university email and a password."
        : "access_denied" === oauthError
          ? "Google sign-in was cancelled or access was denied. Please try again when you are ready."
          : "Google sign-in could not be completed. Please try again or sign in with your email and password.";
      genericError(message);
      // Use trusted copy rather than arbitrary descriptions supplied in the URL.
      url.searchParams.delete("error");
      url.searchParams.delete("error_description");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }

    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== popupRef.current || "login-success" !== event?.data?.type) {
        return;
      }

      popupRef.current = null;
      router.refresh();
    }

    if (SessionStorageService.getItem(SessionEnum.GOOGLE_OAUTH)) {
      SessionStorageService.removeItem(SessionEnum.GOOGLE_OAUTH);
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [router]);

  return (
    <main>
      <section className="grid h-screen grid-cols-1 bg-primary lg:grid-cols-2">
        <div className="flex flex-col bg-primary">
          <header className="hidden p-8 md:block">
            <a href="" className="flex h-8 w-max items-center justify-start gap-2.5 overflow-visible">
              <MoodleXmlLogo />
              <span className="text-lg font-semibold text-primary">{`${ProjectConstant.PROJECT_NAME.CAPITALIZED}`}</span>
            </a>
          </header>

          <div className="flex flex-1 justify-center px-4 py-12 md:items-center md:px-8 md:py-0">
            <div className="flex w-full flex-col gap-8 sm:max-w-90">
              <div className="flex flex-col gap-6">
                <MoodleXmlLogo className="size-8 lg:hidden" />
                <div className="flex flex-col gap-2 md:gap-3">
                  <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">{signup ? "Create an Account" : singular}</h1>
                  <p className="text-md text-tertiary">
                    {signup ? "Sign up today and take the first step toward getting more done." : "Welcome back! Please enter your details."}
                  </p>
                </div>
                {hasError && <div role="alert"><AlertCard key={errorOccurrence} alertConstants={error.alertConstants} state={error.state} /></div>}
              </div>

              <form onSubmit={(event) => handleEmailAuth(event)} className="flex flex-col gap-6">
                {signup && <Input isRequired icon={UserPlus01} label="Name" placeholder="John Doe" onChange={setName} />}
                <div className="flex flex-col gap-5">
                  <Input isRequired icon={Mail01} label="Email" placeholder="johndoe@gmail.com" onChange={setEmail} />
                  <TextField isRequired minLength={AuthSettings.PASSWORD_LENGTH} name="password" autoComplete="new-password" onChange={setPassword}>
                    <Label>Password</Label>
                    <InputBase icon={Lock03} type="password" placeholder="••••••••••••" />
                    <HintText className="flex items-center gap-1">
                      <CheckCircle
                        className={cx(
                          "size-4 stroke-[2.25px] text-fg-quaternary transition duration-100 ease-linear in-invalid:hidden",
                          isValidPassword(password) && "text-fg-success-primary",
                        )}
                      />
                      <AlertCircle className="hidden size-4 stroke-[2.25px] text-fg-error-secondary in-invalid:inline-block" />
                      {`Must be at least ${AuthSettings.PASSWORD_LENGTH} characters.`}
                    </HintText>
                  </TextField>
                </div>
                {!signup && (
                  <div className="flex items-center justify-between">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-secondary">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="text-brand-solid size-4 rounded border-primary bg-primary focus:ring-brand"
                      />
                      Remember me
                    </label>
                    <a href="/forgot-password" className="text-sm font-semibold text-brand-secondary hover:text-brand-secondary_hover">
                      Forgot password
                    </a>
                  </div>
                )}

                <div className="flex flex-col gap-4">
                  <Button size="lg" type="submit" isDisabled={!isValidPassword(password)}>
                    {singular}
                  </Button>

                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-primary bg-primary px-4 py-2.5 text-md font-semibold text-secondary shadow-xs transition hover:bg-primary_hover"
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="pointer-events-none size-5 shrink-0 transition-inherit-all">
                      <path
                        d="M23.766 12.2764C23.766 11.4607 23.6999 10.6406 23.5588 9.83807H12.24V14.4591H18.7217C18.4528 15.9494 17.5885 17.2678 16.323 18.1056V21.1039H20.19C22.4608 19.0139 23.766 15.9274 23.766 12.2764Z"
                        fill="#4285F4"
                      ></path>
                      <path
                        d="M12.24 24.0008C15.4764 24.0008 18.2058 22.9382 20.1944 21.1039L16.3274 18.1055C15.2516 18.8375 13.8626 19.252 12.2444 19.252C9.11376 19.252 6.45934 17.1399 5.50693 14.3003H1.51648V17.3912C3.55359 21.4434 7.70278 24.0008 12.24 24.0008Z"
                        fill="#34A853"
                      ></path>
                      <path
                        d="M5.50253 14.3003C4.99987 12.8099 4.99987 11.1961 5.50253 9.70575V6.61481H1.51649C-0.18551 10.0056 -0.18551 14.0004 1.51649 17.3912L5.50253 14.3003Z"
                        fill="#FBBC04"
                      ></path>
                      <path
                        d="M12.24 4.74966C13.9508 4.7232 15.6043 5.36697 16.8433 6.54867L20.2694 3.12262C18.1 1.0855 15.2207 -0.034466 12.24 0.000808666C7.70277 0.000808666 3.55359 2.55822 1.51648 6.61481L5.50252 9.70575C6.45052 6.86173 9.10935 4.74966 12.24 4.74966Z"
                        fill="#EA4335"
                      ></path>
                    </svg>
                    {singular} with Google
                  </button>
                </div>
              </form>

              <div className="flex justify-center gap-1 text-center">
                <span className="text-sm text-tertiary">{signup ? "Already have an account?" : "Don’t have an account?"}</span>
                <a
                  className="cursor-pointer text-sm font-semibold text-brand-secondary hover:text-brand-secondary_hover"
                  onClick={() => {
                    setSignUp(!signup);
                    setHasError(false);
                  }}
                >
                  {signup ? "Log in" : "Sign up"}
                </a>
              </div>
            </div>
          </div>
          <footer className="hidden p-8 md:flex md:items-center md:justify-between">
            <p className="text-sm text-tertiary">© {`${ProjectConstant.PROJECT_NAME.CAPITALIZED} ${new Date().getFullYear()}`}</p>
            <a href={`mailto:${ProjectConstant.EMAIL_SUPPORT}`} className="text-sm text-tertiary hover:text-secondary">
              {ProjectConstant.EMAIL_SUPPORT}
            </a>
          </footer>
        </div>
        <div className="relative hidden min-h-0 overflow-hidden bg-secondary lg:block">
          <img
            src={`https://images.unsplash.com/photo-1597730945481-f35a5cf39021?q=80&w=735&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D`}
            alt="Login illustration"
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        </div>
      </section>
    </main>
  );
}
