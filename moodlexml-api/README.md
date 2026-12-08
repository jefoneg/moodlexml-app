# Moodle XML Generator API

The backend API for the AI Moodle XML Generator. It provides account and session
authentication and AI-powered quiz generation for the frontend using NestJS,
Better Auth, PostgreSQL, and the Gemini API.

## Features

- Email and password sign-up, sign-in, sign-out, and session lookup.
- Google OAuth sign-in, restricted to Google accounts with Gmail addresses.
- Session and authentication cookies forwarded to the client.
- PostgreSQL persistence through Prisma.
- Better Auth's built-in routes mounted at `/api/auth`.
- Authenticated Gemini-powered quiz generation with Moodle XML and preview data.

On sign-up, email verification is enabled, but email delivery is not configured.
Verification and password-reset links are logged only in non-production mode.
Email verification is not currently required for email/password sign-in.
Configure an email provider and decide whether to require verification before
deploying.

## Tech Stack

- **NestJS 12** — API framework.
- **Better Auth** — authentication and session management.
- **Prisma 7** — database access and migrations.
- **PostgreSQL** — user, account, session, and verification storage.

## Getting Started

### 1. Install dependencies

Run this command from the backend project directory:

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and set the values:

```env
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/moodlexml?schema=public
BETTER_AUTH_URL=http://localhost:3001
BETTER_AUTH_SECRET=replace_with_a_long_random_secret
FRONTEND_ORIGIN=http://localhost:3000
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
PORT=3001
```

`DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `FRONTEND_ORIGIN`, and
the Google OAuth credentials are used by the application. `GEMINI_API_KEY` and
`GEMINI_MODEL` configure quiz generation. `FRONTEND_ORIGIN` configures CORS and
Better Auth's trusted origin. Keep secrets private and do not commit `.env`.

Create the PostgreSQL database, then apply its migrations and generate the
Prisma client:

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

### 3. Start the API

```bash
# development with watch mode
npm run start:dev

# production build and start
npm run build
npm run start:prod
```

By default, the API listens on `http://localhost:3001`. Set `PORT` to change the
port. The root endpoint is `GET /api/v1` and returns a simple hello message.

## Authentication API

The account endpoints use the `/api/v1/account` prefix:

| Method | Path | Purpose | Request body |
| --- | --- | --- | --- |
| `POST` | `/api/v1/account/signup` | Create an email/password account | `{ "email": "person@example.com", "name": "Person", "password": "..." }` |
| `POST` | `/api/v1/account/signin` | Sign in with email/password | `{ "email": "person@example.com", "password": "..." }` |
| `POST` | `/api/v1/account/signout` | Sign out the current session | None |
| `GET` | `/api/v1/account/session` | Get the current session | None |
| `POST` | `/api/v1/account/forgot-password/request` | Request a password-reset link | `{ "email": "person@example.com", "redirectTo": "http://localhost:3000/reset-password" }` |
| `POST` | `/api/v1/account/forgot-password/reset` | Reset the password using the reset token | `{ "token": "...", "newPassword": "..." }` |

The direct Better Auth routes are also available under `/api/auth`, including
`POST /api/auth/request-password-reset` and `POST /api/auth/reset-password`.
When requesting a reset, `redirectTo` must be an origin allowed in
`trustedOrigins`. Better Auth sends the reset token to the configured
`sendResetPassword` callback. Replace the development `console.info` callback
with an email provider before deploying.

Sign-out and session requests use the session cookie returned by authentication.
The API also exposes Better Auth's built-in endpoints under `/api/auth`, including
the configured Google OAuth flow. See the [Better Auth API
documentation](https://www.better-auth.com/docs) for provider-flow details.

The API allows credentialed CORS requests from the configured
`FRONTEND_ORIGIN`, which defaults to `http://localhost:3000` for local use.
Set it to the deployed frontend origin in production.

## Quiz Generation API

`POST /api/v1/prompt/generate` sends questions and answer keys to the configured
Gemini model. It requires a signed-in session. Both `questions` and
`answerKeys` must be strings of at most 30,000 characters. The request body
nests them under `prompt`:

```json
{
  "prompt": {
    "questions": "1. What is 2 + 2?\n2. Explain photosynthesis.",
    "answerKeys": "1. 4"
  }
}
```

Provide clearly separated or numbered questions and answer keys when possible.
The model is instructed to produce a JSON object containing Moodle XML and
matching preview data. The endpoint returns the model's response text; review
the generated content before importing it into Moodle.

Global request validation transforms DTOs, rejects unexpected fields, and
enforces the input length limits. This endpoint does not currently enforce
per-user generation quotas or rate limits.

The prompt asks Gemini to infer missing multiple-choice and true/false answers
and generate acceptable answers for short-answer questions. For essay
questions without an expected answer, it avoids inventing an overly restrictive
grading answer. These are model-generated results and may need verification.

## Tests

```bash
# unit tests
npm test

# end-to-end tests
npm run test:e2e

# coverage
npm run test:cov
```

## Data Handling

Account, session, and verification records are stored in the configured
PostgreSQL database. Authentication requests are handled by Better Auth.
Questions and answer keys submitted to the generation endpoint are sent to
Google's Gemini API for processing; do not submit sensitive information. Review
generated assessment content before importing it into Moodle.
