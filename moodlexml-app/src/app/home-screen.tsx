"use client";

import { useEffect, useState } from "react";
import { redirect } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import { MoodleXmlLogo } from "@/components/foundations/logo/moodlexml-logo";
import { api, getFriendlyError } from "@/methods/api";
import { getSession } from "@/methods/auth-service";
import { validateQuiz } from "@/types/quiz";
import type { Quiz } from "@/types/quiz";
import { User } from "@/types/user.type";
import Navbar from "./navbar";
import { QuizReview } from "./quiz-review";

const steps = [
  { number: "01", title: "Paste your questions", detail: "Bring the quiz or exam questions you already prepared." },
  { number: "02", title: "Add your answer key", detail: "Paste the answers so they can be matched to each question." },
  { number: "03", title: "Review and export", detail: "Generate a Moodle XML file and preview the questions before importing." },
];

export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState("");
  const [answerKeys, setAnswerKeys] = useState("");
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null);
  const [generationElapsed, setGenerationElapsed] = useState(0);

  useEffect(() => {
    let isActive = true;
    async function checkSession() {
      window.sessionStorage.removeItem("session");
      try {
        const response = await getSession();
        if (isActive) {
          setUser(response?.user ?? null);
        }
      } catch (sessionError) {
        if (isActive) setError(getFriendlyError(sessionError, "We couldn’t check your sign-in status. Please try again."));
      } finally {
        if (isActive) setIsLoading(false);
      }
    }
    void checkSession();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!isGenerating || generationStartedAt === null) return;
    const updateElapsed = () => setGenerationElapsed(Math.floor((Date.now() - generationStartedAt) / 1000));
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating, generationStartedAt]);

  async function generateMoodleXml() {
    setIsGenerating(true);
    setGenerationStartedAt(Date.now());
    setGenerationElapsed(0);
    setError(null);
    try {
      const response = await api("POST", false, "prompt/generate", { prompt: { questions, answerKeys } }, undefined, "2");
      if (validateQuiz(response).length) throw new Error("The API returned an unsupported quiz format.");
      setQuiz(response as Quiz);
      setReviewed(false);
    } catch (generationError) {
      setError(getFriendlyError(generationError, "We couldn’t generate your Moodle XML. Please try again."));
    } finally {
      setIsGenerating(false);
      setGenerationStartedAt(null);
    }
  }

  async function downloadMoodleXml() {
    if (!quiz || !reviewed || validateQuiz(quiz).length) return;
    setIsExporting(true);
    setError(null);
    try {
      const xml = await api("POST", false, "prompt/export", quiz, undefined, "2");
      if (typeof xml !== "string" || !xml.startsWith("<?xml")) throw new Error("Invalid export response.");
      const file = new Blob([xml], { type: "application/xml;charset=utf-8" });
      const downloadUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `moodlexml-quiz-${new Date().toISOString().slice(0, 10)}.xml`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (exportError) {
      setError(getFriendlyError(exportError, "We could not export your quiz. Your edits are still available; please try again."));
    } finally {
      setIsExporting(false);
    }
  }

  if (isLoading) return <main className="flex min-h-dvh items-center justify-center bg-primary text-sm text-tertiary">Getting your workspace ready…</main>;

  if (!user) {
    return (
      <main className="min-h-dvh bg-primary text-primary">
        <header className="flex h-[76px] items-center justify-between border-b border-secondary px-6 md:px-12">
          <a className="flex items-center gap-3 font-semibold tracking-tight" href="/">
            <MoodleXmlLogo className="size-9" />
            MoodleXML
          </a>
          <Button onClick={() => redirect("/auth")}>Sign in</Button>
        </header>
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 md:px-10 md:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_.9fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-secondary bg-primary px-3 py-1.5 text-xs font-medium text-brand-secondary">
                <span className="size-1.5 rounded-full bg-brand-solid" /> FOR MOODLE EDUCATORS
              </span>
              <h1 className="mt-7 max-w-2xl text-5xl leading-[1.08] font-semibold tracking-[-.055em] md:text-7xl">
                Turn your quiz into a <span className="text-brand-secondary">Moodle-ready file.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-tertiary">
                Paste in your quiz or exam questions and answer key. MoodleXML generates a Moodle XML file and a preview for you to review.
              </p>
              {error && <p className="mt-4 text-sm text-error-primary">{error}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={() => redirect("/auth")}>
                  Get started <span aria-hidden="true">→</span>
                </Button>
                <span className="text-sm text-tertiary">Bring your questions and answer key</span>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[470px]">
              <div className="absolute -inset-5 rounded-[36px] bg-brand-primary" />
              <div className="relative rounded-[28px] border border-secondary bg-primary p-5 shadow-xl md:p-7">
                <div className="flex items-center justify-between border-b border-secondary pb-5">
                  <div>
                    <p className="text-xs text-tertiary">QUESTION INPUT</p>
                    <p className="mt-1 font-semibold">Biology quiz</p>
                  </div>
                  <span className="rounded-lg bg-brand-primary px-2.5 py-1.5 text-xs font-medium text-brand-secondary">Ready to generate</span>
                </div>
                <div className="mt-5 space-y-4">
                  <div>
                    <p className="mb-2 text-sm font-medium">Questions</p>
                    <div className="rounded-xl border border-secondary bg-secondary p-3.5 text-sm leading-6 text-tertiary">
                      1. What is the basic unit of life?
                      <br />
                      2. Which organelle produces energy for the cell?
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">Answer key</p>
                    <div className="rounded-xl border border-secondary bg-secondary p-3.5 text-sm leading-6 text-tertiary">
                      1. The cell
                      <br />
                      2. Mitochondrion
                    </div>
                  </div>
                </div>
                <div className="mt-5 rounded-xl bg-brand-primary p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary text-brand-secondary shadow-xs">✓</span>
                    <div className="flex-1">
                      <p className="text-sm font-medium">Moodle XML + question preview</p>
                      <p className="mt-0.5 text-xs text-tertiary">Review the generated quiz before importing</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-24 border-t border-secondary pt-9">
            <p className="text-xs font-semibold tracking-[.14em] text-tertiary">THREE SIMPLE STEPS</p>
            <div className="mt-7 grid gap-8 md:grid-cols-3">
              {steps.map((step) => (
                <article key={step.number} className="border-t border-secondary pt-5">
                  <span className="text-xs font-medium text-brand-secondary">{step.number}</span>
                  <h2 className="mt-4 text-lg font-semibold tracking-tight">{step.title}</h2>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-tertiary">{step.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-primary text-primary">
      <Navbar user={user} />
      <section className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-semibold text-brand-secondary">QUIZ AND EXAM BUILDER</p>
          <h1 className="mt-2 text-display-xs font-semibold text-primary md:text-display-sm">Bring your questions to Moodle</h1>
          <p className="mt-3 text-md text-tertiary">Paste your questions and answer key. We’ll prepare Moodle XML and a preview for you to review.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <TextArea
            label="Questions"
            name="questions"
            value={questions}
            maxLength={30000}
            onChange={setQuestions}
            placeholder={"Paste quiz or exam questions here…\n\n1. What is the basic unit of life?\n2. Which organelle produces energy for the cell?"}
            hint="Paste or type your questions. Numbering them helps match the answer key."
            rows={14}
          />
          <TextArea
            label="Answer key"
            name="answerKeys"
            value={answerKeys}
            maxLength={30000}
            onChange={setAnswerKeys}
            placeholder={"Paste answer key here…\n\n1. The cell\n2. Mitochondrion"}
            hint="Include the answers for your questions when available."
            rows={14}
          />
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-error-primary p-3 text-sm text-error-primary">
            {error}
          </p>
        )}
        {isGenerating && error === null && (
          <p role="status" aria-live="polite" className="mt-3 text-sm text-tertiary">
            Preparing your questions. This can take a little while. Please keep this page open.
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            aria-describedby={isGenerating ? "generation-status" : undefined}
            isDisabled={!questions.trim() || isGenerating || isExporting}
            isLoading={isGenerating}
            onClick={generateMoodleXml}
          >
            {quiz ? "Generate a new question set" : "Generate questions for review"}
          </Button>
          <p
            id={isGenerating ? "generation-status" : undefined}
            role={isGenerating ? "status" : undefined}
            aria-live="polite"
            className="text-sm text-tertiary"
          >
            {isGenerating
              ? `Preparing and checking your questions… ${generationElapsed}s elapsed. Larger quizzes can take longer.`
              : quiz
                ? "A successful new generation replaces this draft."
                : "Review generated questions and answers before importing into Moodle."}
          </p>
        </div>

        {quiz && (
          <QuizReview
            quiz={quiz}
            onChange={(edited) => {
              setQuiz(edited);
              setReviewed(false);
            }}
            reviewed={reviewed}
            onReviewedChange={setReviewed}
            onExport={downloadMoodleXml}
            isExporting={isExporting}
            isGenerating={isGenerating}
          />
        )}
      </section>
    </main>
  );
}
