import { BadGatewayException, BadRequestException } from '@nestjs/common';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { exportQuiz, parseModelQuiz, requireQuiz } from './quiz';
import { validateQuiz } from './quiz-contract';
import { quizFixture } from './quiz.fixture';

describe('shared quiz validation and Moodle export', () => {
  it.each([
    undefined,
    '',
    '{}',
    '{"schemaVersion":1,"questions":[',
    '```json\n{}\n```',
    'null',
  ])('rejects malformed model responses: %s', (text) => {
    expect(() => parseModelQuiz(text)).toThrow(BadGatewayException);
  });

  it('accepts the exact structured contract and rejects unknown fields', () => {
    const quiz = quizFixture();
    expect(parseModelQuiz(JSON.stringify(quiz))).toEqual(quiz);
    expect(() => requireQuiz({ ...quiz, xml: '<quiz/>' })).toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['type', 'matching'],
    ['title', ' '],
    ['text', '\u0000'],
    ['text', '\uD800'],
    ['defaultGrade', NaN],
    ['defaultGrade', 0],
    ['tags', ['same', 'same']],
    ['answerSource', 'instructor-supplied'],
    ['single', 'true'],
  ])('rejects an invalid %s field', (field, value) => {
    const quiz = quizFixture();
    Object.assign(quiz.questions[0], { [field]: value });
    expect(validateQuiz(quiz).length).toBeGreaterThan(0);
    expect(() => exportQuiz(quiz)).toThrow(BadRequestException);
  });

  it('rejects empty/oversized quizzes and oversized UTF-8 payloads', () => {
    expect(validateQuiz({ schemaVersion: 1, questions: [] })).not.toHaveLength(
      0,
    );
    const quiz = quizFixture();
    quiz.questions = Array.from(
      { length: 101 },
      () => quizFixture().questions[0],
    );
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'questions' }),
    );
    quiz.questions = Array.from({ length: 30 }, () => ({
      ...quizFixture().questions[0],
      text: '文'.repeat(15000),
    }));
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'quiz' }),
    );
  });

  it('escapes XML/HTML, quotes, entity-like text and CDATA terminators without changing content', () => {
    const quiz = quizFixture();
    const literal = '<script>"x" & \'y\'</script> ]]> &amp; 🧪\nNext line';
    Object.assign(quiz.questions[0], {
      title: literal,
      text: literal,
      generalFeedback: literal,
      category: 'A&B/<C>',
      tags: [literal],
    });
    quiz.questions[0].answers[0].text = literal;
    quiz.questions[0].answers[0].feedback = literal;
    const xml = exportQuiz(quiz);
    expect(XMLValidator.validate(xml)).toBe(true);
    expect(xml).not.toContain('<script>');
    expect(xml).toContain('&amp;amp;');
    const parsed = new XMLParser({
      ignoreAttributes: false,
      trimValues: false,
    }).parse(xml);
    const question = parsed.quiz.question[1];
    expect(question.questiontext.text).toBe(literal);
    expect(question.questiontext['@_format']).toBe('plain_text');
    expect(question.answer[0].text).toBe(literal);
    expect(question.answer[0].feedback.text).toBe(literal);
    expect(question.tags.tag.text).toBe(literal);
  });

  it('exports all four types, multiple responses, categories and grading settings', () => {
    const quiz = quizFixture();
    const base = quiz.questions[0];
    quiz.questions.push(
      {
        ...base,
        type: 'true/false',
        answers: [
          { text: 'true', fraction: 0, feedback: '' },
          { text: 'false', fraction: 100, feedback: '' },
        ],
      },
      {
        ...base,
        type: 'short-answer',
        caseSensitive: true,
        answers: [
          { text: 'four', fraction: 100, feedback: '' },
          { text: 'IV', fraction: 50, feedback: 'Partial' },
        ],
      },
      {
        ...base,
        type: 'essay',
        answers: [],
        expectedAnswer: 'Discuss evidence.',
      },
      {
        ...base,
        single: false,
        answers: [
          { text: 'A', fraction: 50, feedback: '' },
          { text: 'B', fraction: 50, feedback: '' },
          { text: 'C', fraction: -100, feedback: '' },
        ],
      },
    );
    const xml = exportQuiz(quiz);
    expect(XMLValidator.validate(xml)).toBe(true);
    for (const type of ['multichoice', 'truefalse', 'shortanswer', 'essay'])
      expect(xml).toContain(`type="${type}"`);
    expect(xml).toContain('<single>false</single>');
    expect(xml).toContain('<usecase>1</usecase>');
    expect(xml).toContain('fraction="-100"');
    expect(xml).toContain('<graderinfo format="plain_text">');
    expect(xml).toContain('Discuss evidence.');
  });

  it('exports edited fields, grades and removals instead of the original response', () => {
    const quiz = quizFixture();
    quiz.questions.push({ ...quizFixture().questions[0], title: 'Remove me' });
    quiz.questions[0].text = 'Edited prompt & detail';
    quiz.questions[0].category = 'Edited category';
    quiz.questions[0].tags = ['Edited tag'];
    quiz.questions[0].answers[0].fraction = 0;
    quiz.questions[0].answers[1].fraction = 100;
    quiz.questions.pop();
    const parsed = new XMLParser({ ignoreAttributes: false }).parse(
      exportQuiz(quiz),
    );
    expect(parsed.quiz.question).toHaveLength(2);
    expect(parsed.quiz.question[0].category.text).toBe(
      '$course$/Edited category',
    );
    expect(parsed.quiz.question[1].questiontext.text).toBe(
      'Edited prompt & detail',
    );
    expect(parsed.quiz.question[1].answer[1]['@_fraction']).toBe('100');
  });

  it.each([
    [
      { text: 'A', fraction: 100, feedback: '' },
      { text: 'B', fraction: 100, feedback: '' },
    ],
    [
      { text: 'A', fraction: 75, feedback: '' },
      { text: 'B', fraction: 0, feedback: '' },
    ],
    [
      { text: '', fraction: 100, feedback: '' },
      { text: 'B', fraction: 0, feedback: '' },
    ],
  ])('rejects invalid single-answer grading', (...answers) => {
    const quiz = quizFixture();
    quiz.questions[0].answers = answers;
    expect(validateQuiz(quiz).length).toBeGreaterThan(0);
  });

  it('rejects unsafe short-answer wildcards and essay automatic grading', () => {
    const quiz = quizFixture();
    quiz.questions[0].type = 'short-answer';
    quiz.questions[0].answers = [{ text: '*', fraction: 100, feedback: '' }];
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'questions.0.answers.0.text' }),
    );
    quiz.questions[0].type = 'essay';
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'questions.0.answers' }),
    );
  });

  it('rejects duplicate case-insensitive short answers and noncanonical true/false texts', () => {
    const quiz = quizFixture();
    quiz.questions[0].type = 'short-answer';
    quiz.questions[0].answers = [
      { text: 'Cell', fraction: 100, feedback: '' },
      { text: 'cell', fraction: 50, feedback: '' },
    ];
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'questions.0.answers' }),
    );
    quiz.questions[0].caseSensitive = true;
    expect(validateQuiz(quiz)).toHaveLength(0);
    quiz.questions[0].caseSensitive = false;
    quiz.questions[0].type = 'true/false';
    quiz.questions[0].answers = [
      { text: ' true ', fraction: 100, feedback: '' },
      { text: 'false', fraction: 0, feedback: '' },
    ];
    expect(validateQuiz(quiz)).toContainEqual(
      expect.objectContaining({ path: 'questions.0.answers' }),
    );
  });
});
