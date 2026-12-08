"use client";

import { useTheme } from "next-themes";
import { Moon01, Sun } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { MoodleXmlLogo } from "@/components/foundations/logo/moodlexml-logo";

export default function SettingsPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDarkMode = resolvedTheme === "dark";

  return (
    <main className="min-h-dvh bg-primary text-primary">
      <header className="flex h-16 items-center justify-between border-b border-secondary px-6 md:px-10">
        <a href="/" className="flex items-center gap-3 font-semibold"><MoodleXmlLogo />MoodleXML</a>
        <Button color="secondary" href="/">Back to workspace</Button>
      </header>
      <section className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <p className="text-sm font-semibold text-brand-secondary">PREFERENCES</p>
        <h1 className="mt-2 text-display-xs font-semibold">Settings</h1>
        <p className="mt-2 text-md text-tertiary">Choose how MoodleXML looks on this device.</p>
        <div className="mt-8 flex items-center justify-between gap-4 rounded-xl border border-secondary bg-primary p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary">{isDarkMode ? <Moon01 className="size-5" /> : <Sun className="size-5" />}</span>
            <div><h2 className="font-semibold">Appearance</h2><p className="mt-1 text-sm text-tertiary">Currently using {isDarkMode ? "dark" : "light"} mode.</p></div>
          </div>
          <Button color="secondary" onClick={() => setTheme(isDarkMode ? "light" : "dark")}>{isDarkMode ? "Use light mode" : "Use dark mode"}</Button>
        </div>
      </section>
    </main>
  );
}
