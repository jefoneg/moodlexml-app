import type { Quiz } from './quiz-contract';

/** Creates independent structured assessment fixtures for contract and boundary tests. */
export function quizFixture(): Quiz {
  return {
    schemaVersion: 1,
    questions: [
      {
        type: 'multiple-choice',
        title: 'Arithmetic',
        text: 'What is 2 + 2?',
        category: 'Pilot',
        tags: ['Math'],
        defaultGrade: 1,
        generalFeedback: '',
        single: true,
        caseSensitive: false,
        expectedAnswer: '',
        answerSource: 'unknown',
        answers: [
          { text: '4', fraction: 100, feedback: 'Correct' },
          { text: '5', fraction: 0, feedback: '' },
        ],
      },
    ],
  };
}
