# MoodleXML

MoodleXML helps university instructors turn pasted questions and an answer key
into a reviewed Moodle XML file. Gemini prepares structured question data; the
backend validates it. Instructors edit the questions, answers and grading, then
the backend validates the latest edits and builds the downloadable XML.

## Repository layout

- [moodlexml-app](moodlexml-app/): Next.js, React Aria and Untitled UI frontend.
- [moodlexml-api](moodlexml-api/): NestJS, Better Auth, Prisma/PostgreSQL and Gemini.
- [Pilot checklist](PILOT.md): deployment prerequisites and instructor trial steps.

## Local setup

Install dependencies in the root and both applications (`npm ci` in each).
Configure `moodlexml-api/.env` from its `.env.example`: PostgreSQL, Better Auth,
Google OAuth credentials and Gemini. Apply database migrations and generate the
Prisma client from the backend directory:

```sh
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

From the root, `npm run dev` starts the frontend at `http://localhost:3000` and
the API at `http://localhost:3001`. The optional frontend `.env.local` setting
`NEXT_PUBLIC_API_BASE_URL` defaults to `http://localhost:3001/api`. It is public
configuration and must never contain secrets. Keep both project directories in
the checkout: they share the pure question contract from the backend source.

## Review workflow

1. Sign in and paste questions and an optional answer key.
2. Generate structured questions. Review the question count against your source.
3. Edit titles, text, answers, grades, feedback, categories and tags; remove items.
4. Resolve inline validation errors and confirm you reviewed the content.
5. Download XML generated from those edits, then test the import in Moodle.

Supported types are multiple choice (single or multiple response), true/false,
short answer and manually graded essay. Content is plain text; rich text,
attachments, matching, cloze, numerical tolerance and short-answer wildcards are
unsupported. Answer provenance is model-reported or unknown. Instructors must
verify every answer and grade; structural validation cannot establish accuracy.
Drafts exist only in tab memory and are lost on reload.

## API and pilot controls

- Account routes remain under `/api/v1/account`; Better Auth is at `/api/auth`.
- `/api/v2/prompt/generate` returns a validated quiz; `/api/v2/prompt/export`
  accepts the complete edited quiz and returns XML. Both require a session.
- The existing `/api/v1/prompt/generate` XML/preview response text is retained as
  a compatibility adapter. The model no longer builds its XML.
- PostgreSQL enforces per-user UTC daily quotas (default 20) and rolling request
  limits (default 3 per minute), safely across instances and concurrent requests.
- Every admitted attempt counts, including provider failures and invalid output.
  Validation failures and limit rejections do not count. Export does not use AI.
- Migration `20261230000000_generation_usage` adds minimal operational metadata;
  questions and answer keys are not stored in usage records.

Generation sends pasted assessment text to Gemini. Export sends current edits
only to this API. Do not submit sensitive or identifiable student data without
institutional permission. Configure proxies and telemetry to avoid body/token
logging. See the [API README](moodlexml-api/README.md) for contracts, configuration,
counting, privacy, tests and deployment assumptions.

## Authentication setup

Production requires configured SMTP (`SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, and
credentials when required) for verification and reset email. No paid provider is
selected. Development without SMTP delivers nothing and logs no secret links;
use a local SMTP catcher to exercise email flows. Email verification remains
optional for existing email/password accounts. Google OAuth retains its existing
Gmail-only restriction. HTTPS, provider delivery, reset/verification flows and
Moodle imports need environment-level verification before the pilot.

Read the [frontend README](moodlexml-app/README.md), [API README](moodlexml-api/README.md)
and [security notes](SECURITY.md). No payments, billing or saved question bank
are implemented.
