"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { MoodleXmlLogo } from "@/components/foundations/logo/moodlexml-logo";
import { getSession } from "@/methods/auth-service";
import { Session } from "@/types/session.type";

export default function ProfilePage() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let active = true;
    void getSession().then((value) => { if (active) setSession(value); }).catch(() => { if (active) setSession(null); });
    return () => { active = false; };
  }, []);

  return (
    <main className="min-h-dvh bg-primary text-primary">
      <header className="flex h-16 items-center justify-between border-b border-secondary px-6 md:px-10">
        <a href="/" className="flex items-center gap-3 font-semibold"><MoodleXmlLogo />MoodleXML</a>
        <Button color="secondary" href="/">Back to workspace</Button>
      </header>
      <section className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <p className="text-sm font-semibold text-brand-secondary">ACCOUNT</p>
        <h1 className="mt-2 text-display-xs font-semibold">Your profile</h1>
        <p className="mt-2 text-md text-tertiary">Your account details.</p>
        <div className="mt-8 divide-y divide-secondary rounded-xl border border-secondary bg-primary px-5">
          <div className="py-5"><p className="text-sm text-tertiary">Name</p><p className="mt-1 font-medium">{session?.user.name ?? "Loading profile…"}</p></div>
          <div className="py-5"><p className="text-sm text-tertiary">Email</p><p className="mt-1 font-medium">{session?.user.email ?? "—"}</p></div>
          <div className="py-5"><p className="text-sm text-tertiary">Email verification</p><p className="mt-1 font-medium">{session ? (session.user.emailVerified ? "Verified" : "Not verified") : "—"}</p></div>
        </div>
        <Button className="mt-6" color="secondary" href="/settings">Account settings</Button>
      </section>
    </main>
  );
}
