"use client";

import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { InputNumber } from "@/components/base/input/input-number";
import { NativeSelect } from "@/components/base/select/select-native";
import { TextArea } from "@/components/base/textarea/textarea";
import { GRADE_FRACTIONS, validateQuiz } from "@/types/quiz";
import type { Quiz, QuizAnswer, QuizQuestion } from "@/types/quiz";

interface QuizReviewProps {
  quiz: Quiz;
  onChange: (quiz: Quiz) => void;
  onExport: () => void;
  isExporting: boolean;
  isGenerating: boolean;
  reviewed: boolean;
  onReviewedChange: (reviewed: boolean) => void;
}

/** Edits the same validated question structure sent to the backend XML exporter. */
export function QuizReview({ quiz, onChange, onExport, isExporting, isGenerating, reviewed, onReviewedChange }: QuizReviewProps) {
  const issues = validateQuiz(quiz);
  const locked = isExporting || isGenerating;
  function update(index: number, patch: Partial<QuizQuestion>) {
    onChange({ ...quiz, questions: quiz.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)) });
  }
  function updateAnswer(index: number, answerIndex: number, patch: Partial<QuizAnswer>) {
    update(index, { answers: quiz.questions[index].answers.map((answer, i) => (i === answerIndex ? { ...answer, ...patch } : answer)) });
  }

  return (
    <section aria-labelledby="quiz-review-title" className="mt-8 space-y-6">
      <div>
        <h2 id="quiz-review-title" className="text-xl font-semibold">
          Review and edit {quiz.questions.length} questions
        </h2>
        <p className="mt-2 text-sm text-tertiary">
          Verify every question, answer, grade and feedback before use. AI can make mistakes. Edits stay in this tab until you leave or reload. Content exports
          as plain text.
        </p>
      </div>
      <fieldset disabled={locked} className="space-y-6">
        <legend className="sr-only">Generated questions</legend>
        {quiz.questions.map((q, index) => {
          const path = `questions.${index}`;
          const message = (field: string) =>
            issues
              .filter((issue) => issue.path === `${path}.${field}` || issue.path.startsWith(`${path}.${field}.`))
              .map((issue) => issue.message)
              .join(" ");
          const field = (name: string) => ({ isInvalid: Boolean(message(name)), hint: message(name) || undefined, validationBehavior: "aria" as const });
          const fractions =
            q.type === "short-answer"
              ? GRADE_FRACTIONS.filter((f) => f > 0)
              : q.single
                ? [0, 100]
                : [
                    ...GRADE_FRACTIONS.slice(1)
                      .map((f) => -f)
                      .reverse(),
                    ...GRADE_FRACTIONS,
                  ];
          return (
            <article key={index} className="space-y-5 rounded-xl border border-secondary bg-primary p-4 shadow-xs md:p-6" aria-label={`Question ${index + 1}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">
                    Question {index + 1} · {q.type}
                  </h3>
                  <p className="mt-1 text-sm text-tertiary">
                    {q.answerSource === "ai-suggested"
                      ? "Original answer marked AI-suggested by the model. Verify all edits."
                      : "Original answer origin could not be verified. Check against your source."}
                  </p>
                </div>
                <Button
                  color="secondary-destructive"
                  size="sm"
                  aria-label={`Remove question ${index + 1}`}
                  onClick={() => onChange({ ...quiz, questions: quiz.questions.filter((_, i) => i !== index) })}
                >
                  Remove question
                </Button>
              </div>
              <Input label="Question title" value={q.title} maxLength={200} onChange={(title) => update(index, { title })} {...field("title")} />
              <TextArea label="Question text" rows={4} value={q.text} maxLength={15000} onChange={(text) => update(index, { text })} {...field("text")} />
              <div className="grid gap-5 md:grid-cols-2">
                <Input label="Category path" value={q.category} maxLength={200} onChange={(category) => update(index, { category })} {...field("category")} />
                <InputNumber
                  label="Default grade"
                  value={q.defaultGrade}
                  step={0.25}
                  formatOptions={{ maximumSignificantDigits: 21, useGrouping: false }}
                  onChange={(defaultGrade) => update(index, { defaultGrade })}
                  {...field("defaultGrade")}
                />
              </div>
              <TextArea
                label="Tags (one per line)"
                rows={2}
                value={q.tags.join("\n")}
                onChange={(tags) => update(index, { tags: tags ? tags.split("\n") : [] })}
                {...field("tags")}
              />
              <TextArea
                label="General feedback"
                rows={2}
                maxLength={5000}
                value={q.generalFeedback}
                onChange={(generalFeedback) => update(index, { generalFeedback })}
                {...field("generalFeedback")}
              />
              {q.type === "multiple-choice" && (
                <Checkbox label="Allow multiple responses" isSelected={!q.single} onChange={(multiple) => update(index, { single: !multiple })} />
              )}
              {q.type === "short-answer" && (
                <Checkbox label="Case-sensitive answers" isSelected={q.caseSensitive} onChange={(caseSensitive) => update(index, { caseSensitive })} />
              )}
              {q.type === "essay" ? (
                <TextArea
                  label="Grading guidance (for Moodle graders)"
                  rows={4}
                  maxLength={5000}
                  value={q.expectedAnswer}
                  onChange={(expectedAnswer) => update(index, { expectedAnswer })}
                  {...field("expectedAnswer")}
                />
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-tertiary">
                    {q.type === "short-answer"
                      ? "Add accepted answers and their grades. Include at least one 100% answer."
                      : q.single
                        ? "Set one correct answer to 100% and all others to 0%."
                        : "Positive grades must total 100%. Use negative grades for incorrect choices."}
                  </p>
                  {q.answers.map((answer, answerIndex) => (
                    <fieldset key={answerIndex} className="space-y-3 rounded-lg border border-secondary p-4">
                      <legend className="px-1 text-sm font-medium">
                        {q.type === "short-answer" ? "Accepted answer" : "Choice"} {answerIndex + 1}
                      </legend>
                      <TextArea
                        label="Answer text"
                        rows={2}
                        value={answer.text}
                        isReadOnly={q.type === "true/false"}
                        maxLength={5000}
                        onChange={(text) => updateAnswer(index, answerIndex, { text })}
                        {...field(`answers.${answerIndex}.text`)}
                      />
                      <NativeSelect
                        label="Grade percentage"
                        value={String(answer.fraction)}
                        options={fractions.map((fraction) => ({ value: String(fraction), label: `${fraction}%` }))}
                        onChange={(event) => updateAnswer(index, answerIndex, { fraction: Number(event.target.value) })}
                      />
                      <TextArea
                        label="Answer feedback"
                        rows={2}
                        value={answer.feedback}
                        maxLength={5000}
                        onChange={(feedback) => updateAnswer(index, answerIndex, { feedback })}
                        {...field(`answers.${answerIndex}.feedback`)}
                      />
                      {q.type !== "true/false" && (
                        <Button
                          size="sm"
                          color="secondary"
                          aria-label={`Remove answer ${answerIndex + 1} from question ${index + 1}`}
                          onClick={() => update(index, { answers: q.answers.filter((_, i) => i !== answerIndex) })}
                        >
                          Remove answer
                        </Button>
                      )}
                    </fieldset>
                  ))}
                  {message("answers") && (
                    <p role="alert" className="text-sm text-error-primary">
                      {message("answers")}
                    </p>
                  )}
                  {q.type !== "true/false" && (
                    <Button
                      color="secondary"
                      size="sm"
                      isDisabled={q.answers.length >= 20}
                      onClick={() => update(index, { answers: [...q.answers, { text: "", fraction: q.type === "short-answer" ? 100 : 0, feedback: "" }] })}
                    >
                      Add answer
                    </Button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </fieldset>
      <div className="space-y-4 rounded-xl border border-secondary bg-secondary p-5">
        {issues
          .filter((issue) => !issue.path.startsWith("questions."))
          .map((issue) => (
            <p key={issue.path} role="alert" className="text-sm text-error-primary">
              {issue.message}
            </p>
          ))}
        <p aria-live="polite" className={issues.length ? "text-sm text-error-primary" : "text-sm text-tertiary"}>
          {issues.length
            ? quiz.questions.length
              ? "Correct the highlighted fields before exporting."
              : "All questions were removed. Generate a new set to export."
            : "The question structure is valid. Confirm the content and answers before downloading."}
        </p>
        <Checkbox
          label="I have reviewed the questions, answers and grading for use in Moodle."
          isSelected={reviewed}
          onChange={onReviewedChange}
          isDisabled={locked || Boolean(issues.length)}
        />
        <Button onClick={onExport} isDisabled={!reviewed || Boolean(issues.length) || locked} isLoading={isExporting}>
          Download reviewed Moodle XML
        </Button>
      </div>
    </section>
  );
}
