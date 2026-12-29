"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { MoodleXmlLogo } from "@/components/foundations/logo/moodlexml-logo";
import { ApiError, api, getFriendlyError } from "@/methods/api";

/** Completes the existing Better Auth request/reset flow using instructor-facing forms. */
export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const readToken = useRef(false);
  useEffect(() => {
    if (!reset || readToken.current) return;
    readToken.current = true;
    const params = new URLSearchParams(window.location.search);
    const suppliedToken = params.get("token");
    setToken(suppliedToken);
    if (!suppliedToken || params.has("error")) setError("This reset link is missing, invalid or expired. Request a new link.");
    // Keep the bearer token out of later referrers and the address bar.
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [reset]);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (reset) {
        await api("POST", false, "account/forgot-password/reset", { token, newPassword: password });
        setToken(null);
        setPassword("");
        setConfirmPassword("");
        setStatus("Your password has been reset. You can now sign in.");
      } else {
        await api("POST", false, "account/forgot-password/request", { email, redirectTo: `${window.location.origin}/reset-password` });
        setStatus("Request received. If this email has an account, check its inbox for reset instructions.");
      }
    } catch (cause) {
      setError(
        reset && cause instanceof ApiError && 400 === cause.status
          ? "This reset link may have expired or already been used. Request a new link."
          : getFriendlyError(cause, "We could not complete your request. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  const passwordInvalid = password.length > 0 && (password.length < 8 || password.length > 128);
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-primary px-4 py-12 text-primary">
      <section className="w-full max-w-sm space-y-6">
        <a href="/" aria-label="MoodleXML home">
          <MoodleXmlLogo className="size-10" />
        </a>
        <h1 className="text-display-xs font-semibold">{reset ? "Reset your password" : "Forgot password?"}</h1>
        {error && (
          <p role="alert" className="text-sm text-error-primary">
            {error}
          </p>
        )}
        {status && (
          <p role="status" className="text-sm text-tertiary">
            {status}
          </p>
        )}
        {!status && (
          <form onSubmit={submit} className="space-y-5">
            {reset ? (
              <>
                <Input
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={setPassword}
                  minLength={8}
                  maxLength={128}
                  isRequired
                  isInvalid={passwordInvalid}
                  hint="Use between 8 and 128 characters."
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  isRequired
                  isInvalid={mismatch}
                  hint={mismatch ? "Passwords must match." : undefined}
                />
              </>
            ) : (
              <Input label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} isRequired />
            )}
            <Button
              type="submit"
              isLoading={busy}
              isDisabled={busy || (reset ? !token || password.length < 8 || passwordInvalid || password !== confirmPassword : !email.trim())}
            >
              {reset ? "Reset password" : "Request reset instructions"}
            </Button>
          </form>
        )}
        <div className="flex flex-wrap gap-4">
          <Button href="/auth" color="link-color">
            Back to sign in
          </Button>
          {reset && !status && (
            <Button href="/forgot-password" color="link-color">
              Request a new link
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
