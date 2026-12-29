/* oxlint-disable no-control-regex -- XML 1.0 requires rejecting forbidden controls. */
/** The shared, versioned source of truth for review and Moodle export. */
export interface Quiz {
  schemaVersion: 1;
  questions: QuizQuestion[];
}

export interface QuizAnswer {
  text: string;
  fraction: number;
  feedback: string;
}

export interface QuizQuestion {
  type: 'multiple-choice' | 'true/false' | 'short-answer' | 'essay';
  title: string;
  text: string;
  category: string;
  tags: string[];
  defaultGrade: number;
  generalFeedback: string;
  answers: QuizAnswer[];
  single: boolean;
  caseSensitive: boolean;
  expectedAnswer: string;
  answerSource: 'ai-suggested' | 'unknown';
}

export interface QuizIssue {
  path: string;
  message: string;
}

// Moodle's standard positive/negative grade fractions. Arbitrary percentages
// may be rejected by Moodle's importer's "match grades" setting.
export const GRADE_FRACTIONS = [
  0, 5, 10, 11.11111, 12.5, 14.28571, 16.66667, 20, 25, 30, 33.33333, 40, 50,
  60, 66.66667, 70, 75, 80, 83.33333, 90, 100,
];
export const MAX_QUIZ_BYTES = 1_000_000;

/**
 * Validates untrusted JSON without coercing or repairing assessment content.
 * Used by the API and the frontend editor; messages never include user content.
 * @param {unknown} value The untrusted model response or edited quiz.
 * @returns {QuizIssue[]} Field paths and actionable validation messages; empty when valid.
 */
export function validateQuiz(value: unknown): QuizIssue[] {
  const issues: QuizIssue[] = [];
  const issue = (path: string, message: string) => {
    issues.push({ path, message });
  };
  const record = (v: unknown): v is Record<string, unknown> =>
    null !== v && 'object' === typeof v && !Array.isArray(v);
  const keys = (
    v: Record<string, unknown>,
    allowed: string[],
    path: string,
  ) => {
    if (Object.keys(v).some((key) => !allowed.includes(key)))
      issue(path, 'Remove unsupported fields.');
  };
  const text = (v: unknown, path: string, max: number, required = false) => {
    if ('string' !== typeof v || v.length > max || (required && !v.trim())) {
      issue(
        path,
        `${required ? 'Enter non-blank text' : 'Enter text'} of at most ${max} characters.`,
      );
    } else if (
      /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(
        v,
      )
    ) {
      issue(path, 'Remove characters that XML 1.0 cannot represent.');
    }
  };
  if (!record(value))
    return [{ path: 'quiz', message: 'Provide a quiz object.' }];
  if (
    new TextEncoder().encode(JSON.stringify(value)).byteLength > MAX_QUIZ_BYTES
  )
    issue('quiz', 'Reduce the quiz to at most 1 MB of UTF-8 JSON.');
  keys(value, ['schemaVersion', 'questions'], 'quiz');
  if (1 !== value.schemaVersion)
    issue('schemaVersion', 'Use quiz schemaVersion 1.');
  if (
    !Array.isArray(value.questions) ||
    !value.questions.length ||
    value.questions.length > 100
  ) {
    issue('questions', 'Include between 1 and 100 questions.');
    return issues;
  }
  value.questions.forEach((q: unknown, index: number) => {
    const p = `questions.${index}`;
    if (!record(q)) {
      issue(p, 'Provide a question object.');
      return;
    }
    keys(
      q,
      [
        'type',
        'title',
        'text',
        'category',
        'tags',
        'defaultGrade',
        'generalFeedback',
        'answers',
        'single',
        'caseSensitive',
        'expectedAnswer',
        'answerSource',
      ],
      p,
    );
    if (
      !['multiple-choice', 'true/false', 'short-answer', 'essay'].includes(
        q.type as string,
      )
    ) {
      issue(
        `${p}.type`,
        'Supported types: multiple-choice, true/false, short-answer, essay.',
      );
    }
    text(q.title, `${p}.title`, 200, true);
    text(q.text, `${p}.text`, 15000, true);
    text(q.category, `${p}.category`, 200, true);
    text(q.generalFeedback, `${p}.generalFeedback`, 5000);
    text(q.expectedAnswer, `${p}.expectedAnswer`, 5000);
    if (!Array.isArray(q.tags) || q.tags.length > 10)
      issue(`${p}.tags`, 'Use at most 10 tags.');
    else {
      q.tags.forEach((tag: unknown, i: number) =>
        text(tag, `${p}.tags.${i}`, 100, true),
      );
      if (new Set(q.tags).size !== q.tags.length)
        issue(`${p}.tags`, 'Remove duplicate tags.');
    }
    if (
      'number' !== typeof q.defaultGrade ||
      !Number.isFinite(q.defaultGrade) ||
      q.defaultGrade <= 0 ||
      q.defaultGrade > 100
    ) {
      issue(
        `${p}.defaultGrade`,
        'Enter a grade greater than 0 and at most 100.',
      );
    }
    if ('boolean' !== typeof q.single)
      issue(`${p}.single`, 'Specify whether one answer is selected.');
    if ('boolean' !== typeof q.caseSensitive)
      issue(`${p}.caseSensitive`, 'Specify case sensitivity.');
    if (!['ai-suggested', 'unknown'].includes(q.answerSource as string))
      issue(
        `${p}.answerSource`,
        'Use ai-suggested or unknown; supplied answers cannot be verified.',
      );
    if ('multiple-choice' !== q.type && true !== q.single)
      issue(`${p}.single`, 'Use single=true for this type.');
    if ('short-answer' !== q.type && false !== q.caseSensitive)
      issue(
        `${p}.caseSensitive`,
        'Case sensitivity applies only to short answers.',
      );
    if ('essay' !== q.type && '' !== q.expectedAnswer)
      issue(`${p}.expectedAnswer`, 'Expected answer applies only to essays.');
    if (!Array.isArray(q.answers) || q.answers.length > 20) {
      issue(`${p}.answers`, 'Use an answer array with at most 20 answers.');
      return;
    }
    const answers = q.answers;
    answers.forEach((a: unknown, i: number) => {
      const ap = `${p}.answers.${i}`;
      if (!record(a)) {
        issue(ap, 'Provide an answer object.');
        return;
      }
      keys(a, ['text', 'fraction', 'feedback'], ap);
      text(a.text, `${ap}.text`, 5000, true);
      if (
        'short-answer' === q.type &&
        'string' === typeof a.text &&
        a.text.includes('*')
      )
        issue(
          `${ap}.text`,
          'Short-answer wildcards are not supported. Enter an explicit accepted answer.',
        );
      text(a.feedback, `${ap}.feedback`, 5000);
      if (
        'number' !== typeof a.fraction ||
        !GRADE_FRACTIONS.includes(Math.abs(a.fraction))
      ) {
        issue(`${ap}.fraction`, 'Choose a supported Moodle grade percentage.');
      }
    });
    const fractions = answers.map((a: unknown) =>
      record(a) && 'number' === typeof a.fraction ? a.fraction : NaN,
    );
    if ('essay' === q.type) {
      if (answers.length)
        issue(
          `${p}.answers`,
          'Essays are manually graded; remove automatic answers.',
        );
    } else {
      if (!answers.length) issue(`${p}.answers`, 'Add at least one answer.');
      const names = answers.map((a: unknown) =>
        record(a) && 'string' === typeof a.text ? a.text.trim() : '',
      );
      const distinctNames =
        'short-answer' === q.type && !q.caseSensitive
          ? names.map((name) => name.toLowerCase())
          : names;
      if (new Set(distinctNames).size !== distinctNames.length)
        issue(`${p}.answers`, 'Answer texts must be distinct.');
      if ('multiple-choice' === q.type && answers.length < 2)
        issue(`${p}.answers`, 'Add at least two choices.');
      if (
        'true/false' === q.type &&
        (2 !== answers.length ||
          !answers.some((a: unknown) => record(a) && 'true' === a.text) ||
          !answers.some((a: unknown) => record(a) && 'false' === a.text))
      )
        issue(`${p}.answers`, 'Use exactly true and false answers.');
      if (
        'true/false' === q.type ||
        ('multiple-choice' === q.type && q.single)
      ) {
        if (
          1 !== fractions.filter((f) => f === 100).length ||
          fractions.some((f) => 0 !== f && 100 !== f)
        )
          issue(
            `${p}.answers`,
            'Set exactly one answer to 100% and the others to 0%.',
          );
      }
      if ('multiple-choice' === q.type && false === q.single) {
        const total = fractions
          .filter((f) => f > 0)
          .reduce((sum, f) => sum + f, 0);
        if (Math.abs(total - 100) > 0.001)
          issue(
            `${p}.answers`,
            'Positive fractions must sum to 100% for multiple responses.',
          );
        if (!fractions.some((f) => f < 0))
          issue(
            `${p}.answers`,
            'Include a negative fraction to penalize selecting every choice.',
          );
      }
      if (
        'short-answer' === q.type &&
        (!fractions.includes(100) || fractions.some((f) => f <= 0))
      )
        issue(
          `${p}.answers`,
          'Provide at least one 100% answer; all accepted answers must have positive grades.',
        );
    }
  });
  return issues;
}

/** JSON structure requested from Gemini; semantic grading validation remains local. */
export const QUIZ_JSON_SCHEMA = {
  type: 'object',
  properties: {
    schemaVersion: { type: 'integer' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          title: { type: 'string' },
          text: { type: 'string' },
          category: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          defaultGrade: { type: 'number' },
          generalFeedback: { type: 'string' },
          single: { type: 'boolean' },
          caseSensitive: { type: 'boolean' },
          expectedAnswer: { type: 'string' },
          answerSource: { type: 'string', enum: ['ai-suggested', 'unknown'] },
          answers: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                fraction: { type: 'number' },
                feedback: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
} as const;
