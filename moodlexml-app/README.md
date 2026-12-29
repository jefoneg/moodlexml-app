# MoodleXML frontend

Next.js, React, TypeScript, Tailwind, React Aria and Untitled UI provide the
instructor workspace. Existing authentication uses credentialed API requests;
sessions are not persisted in browser storage.

## Setup and commands

Run `npm ci` and optionally copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
```

This is a public URL, never a place for API keys. It must end at `/api`, without
`/v1` or `/v2`. The API helper uses v2 for quiz operations and retains existing
account/Better Auth routes.

```sh
npm run dev
npx tsc --noEmit
npm run build
npm run start
```

The frontend defaults to `http://localhost:3000`. The existing Google Inter font
is fetched at build time, requiring access to Google Fonts. Keep both the frontend
and backend directories in the build context: `src/types/quiz.ts` imports the
pure canonical contract in `../moodlexml-api/src/gemini/quiz-contract.ts`.

There is no dedicated frontend test runner or lint script in the existing
project. Shared editor validation is covered by the backend contract tests;
browser interaction, keyboard navigation and mobile checks remain part of the
[pilot verification checklist](../PILOT.md).

## Workflow

1. Sign in, paste up to 30,000 characters of questions and an optional answer key.
2. Generate questions through `POST /api/v2/prompt/generate`.
3. Review and edit the validated question data in the Untitled UI editor.
4. Edit title/text, category/tags, default grade, answers/fractions and feedback.
   Short answers support case sensitivity; essays have private grading guidance.
   Add/remove answer choices or remove entire questions as needed.
5. Fix inline validation errors and confirm review. Every edit clears confirmation.
6. Download XML through `POST /api/v2/prompt/export`, which validates and exports
   the current edits without contacting Gemini.

Generation failures preserve the previous draft. A successful new generation
replaces it. Drafts live only in memory: leaving or reloading loses them. Export
failures retain edits. No raw model XML is trusted or downloaded.

The editor supports single/multiple-response multiple choice, true/false,
short answer and manually graded essay. Input and feedback are plain text;
embedded HTML/media, matching, cloze, numerical tolerance and short-answer
wildcards are unsupported. The shared contract enforces bounded fields and
Moodle-compatible grade fractions. Backend validation is authoritative.

"AI-suggested" identifies model-reported suggestions. "Unknown" means answer
origin could not be verified; neither establishes that an answer was supplied
by an instructor. Verify content, answer keys, grades and the total question
count before use. Enable **Get category from file** when importing category paths
into Moodle. Test with the pilot's Moodle version first.

## Authentication

`/auth` retains email/password and Google sign-in. `/forgot-password` requests a
reset link without disclosing whether an address has an account. `/reset-password`
accepts the email link, validates the new password and handles expired/invalid
links. Tokens are cleared from the address bar after capture; reload requires
reopening the original link. Passwords must be 8–128 characters.

Verification and reset delivery require backend SMTP configuration. Delivery has
not been verified locally. Production setup and existing Gmail-only OAuth and
optional email-verification policies are described in the [API README](../moodlexml-api/README.md).

The profile and settings pages remain `/profile` and `/settings`; appearance
continues to use `next-themes`. See the [repository README](../README.md).
