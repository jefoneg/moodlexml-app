"use client";

import { useEffect, useState } from "react";
import { redirect } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { getSession } from "@/methods/auth-service";
import { SessionStorageService } from "@/methods/session-storage";
import { Session } from "@/types/session.type";
import { User } from "@/types/user.type";
import Navbar from "./navbar";

export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function checkSession() {
      try {
        const response = await getSession();
        if (isActive) {
          setUser(response?.user ?? null);
          SessionStorageService.setItem<Session>("session", response);
        }
      } catch {
        if (isActive) {
          setError("Could not check your session. Please try again.");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void checkSession();

    return () => {
      isActive = false;
    };
  }, []);

  if (isLoading) {
    return <main className="container flex h-dvh w-full items-center justify-center">Checking your session…</main>;
  }

  if (!user || error) {
    return (
      <main className="container flex h-dvh w-full items-center justify-center">
        <section>
          <div className="flex flex-col gap-2 md:items-center md:justify-center">
            <h1 className="text-4xl font-medium">Welcome👋</h1>
            <p>We're glad you're here. Explore the platform or sign in to access your account and get started.</p>
            <Button className="mt-2 w-[25%]" onClick={() => redirect("/auth")}>
              Sign in
            </Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main>
      <Navbar />
    </main>
  );
}
