import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { XMLBuilder } from 'fast-xml-parser';
import { MAX_QUIZ_BYTES, validateQuiz } from './quiz-contract';
import type { Quiz } from './quiz-contract';

/**
 * Validates a quiz at either trust boundary without returning assessment text in errors.
 * @param {unknown} value The parsed model response or export request.
 * @param {boolean} model Whether validation errors originated at the provider.
 * @returns {Quiz} The validated quiz.
 * @throws {BadGatewayException} For invalid model output.
 * @throws {BadRequestException} For invalid edits.
 */
export function requireQuiz(value: unknown, model = false): Quiz {
  const issues = validateQuiz(value);
  if (issues.length) {
    const body = {
      code: model ? 'INVALID_MODEL_OUTPUT' : 'INVALID_QUIZ',
      message: model
        ? 'The AI returned incomplete or unsupported questions. Check the input and answer key, then generate again.'
        : 'Correct the highlighted question fields before exporting.',
      issues,
    };
    throw model ? new BadGatewayException(body) : new BadRequestException(body);
  }
  return value as Quiz;
}

/**
 * Parses strict structured JSON, rejecting truncation, code fences and non-JSON output.
 * @param {string | undefined} response The provider response text.
 * @returns {Quiz} A validated quiz.
 */
export function parseModelQuiz(response: string | undefined): Quiz {
  if (!response || Buffer.byteLength(response, 'utf8') > MAX_QUIZ_BYTES) {
    throw new BadGatewayException({
      code: 'INVALID_MODEL_OUTPUT',
      message:
        'The AI response was empty or too large. Try fewer clearly numbered questions.',
    });
  }
  let value: unknown;
  try {
    value = JSON.parse(response);
  } catch {
    throw new BadGatewayException({
      code: 'INVALID_MODEL_OUTPUT',
      message:
        'The AI response was not complete JSON. Try fewer clearly numbered questions and generate again.',
    });
  }
  return requireQuiz(value, true);
}

/**
 * Builds Moodle XML solely from validated data, using literal plain text.
 * @param {unknown} value A model quiz or the instructor's latest edits.
 * @returns {string} A UTF-8 Moodle XML document with escaped text and attributes.
 */
export function exportQuiz(value: unknown): string {
  const quiz = requireQuiz(value);
  const nodes: Record<string, unknown>[] = [];
  const formatted = (text: string) => ({ '@_format': 'plain_text', text });
  for (const q of quiz.questions) {
    nodes.push({
      '@_type': 'category',
      category: { text: `$course$/${q.category}` },
    });
    const type = {
      'multiple-choice': 'multichoice',
      'true/false': 'truefalse',
      'short-answer': 'shortanswer',
      essay: 'essay',
    }[q.type];
    nodes.push({
      '@_type': type,
      name: { text: q.title },
      questiontext: formatted(q.text),
      defaultgrade: q.defaultGrade,
      penalty: 0,
      hidden: 0,
      generalfeedback: formatted(q.generalFeedback),
      ...('multiple-choice' === q.type
        ? { single: q.single, shuffleanswers: 1, answernumbering: 'abc' }
        : {}),
      ...('short-answer' === q.type
        ? { usecase: q.caseSensitive ? 1 : 0 }
        : {}),
      ...('essay' === q.type
        ? {
            responseformat: 'editor',
            responserequired: 1,
            responsefieldlines: 15,
            attachments: 0,
            attachmentsrequired: 0,
            graderinfo: formatted(q.expectedAnswer),
          }
        : {
            answer: q.answers.map((a) => ({
              '@_fraction': a.fraction,
              '@_format': 'plain_text',
              text: a.text,
              feedback: formatted(a.feedback),
            })),
          }),
      tags: { tag: q.tags.map((tag) => ({ text: tag })) },
    });
  }
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    format: true,
    processEntities: true,
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    builder.build({ quiz: { question: nodes } })
  );
}

/** Adapts validated questions to the original v1 read-only preview shape. */
export function legacyPreview(quiz: Quiz) {
  return quiz.questions.map((q, i) => ({
    number: i + 1,
    type: q.type,
    question: q.text,
    tags: q.tags,
    ...('short-answer' === q.type
      ? { acceptableAnswers: q.answers.map((a) => a.text) }
      : 'essay' === q.type
        ? { expectedAnswer: q.expectedAnswer }
        : {
            choices: q.answers.map((a) => a.text),
            correctAnswer: q.answers
              .filter((a) => a.fraction > 0)
              .map((a) => a.text)
              .join('; '),
          }),
  }));
}
