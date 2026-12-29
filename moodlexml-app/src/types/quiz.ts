// One pure contract is used for model validation, review and backend export.
// Keep this module free of server dependencies: Next bundles it into the editor.
export { validateQuiz, GRADE_FRACTIONS } from "../../../moodlexml-api/src/gemini/quiz-contract";
export type { Quiz, QuizQuestion, QuizAnswer, QuizIssue } from "../../../moodlexml-api/src/gemini/quiz-contract";
