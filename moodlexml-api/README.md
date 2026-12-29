# Moodle XML Generator API

NestJS, Better Auth, Prisma/PostgreSQL and Gemini provide authenticated quiz
conversion. Gemini returns question data; the API validates it and builds XML
using `fast-xml-parser`. Review and export share one contract.

## Setup

Use Node.js compatible with the installed NestJS 12 and Prisma 7 dependencies.
Install with `npm ci`, copy `.env.example` to `.env`, and configure PostgreSQL,
Better Auth, Google OAuth, Gemini and (for production) SMTP.

```sh
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
npm run start:dev
```

The new migration `20261230000000_generation_usage` adds only the usage table,
index and cascading user relation. It does not rewrite users or existing
migrations. Back up the database before deploying. Existing installations should
already have the earlier authentication migrations applied; those historical
migrations include a destructive legacy Post-table removal and must not be
replayed against an unbaselined database with user data.

The API defaults to port 3001; set `PORT`, `BETTER_AUTH_URL`,
`BETTER_AUTH_SECRET` and `FRONTEND_ORIGIN` for your deployment. Use HTTPS and a
strong private auth secret. Frontend and API should use compatible cookie domains
and trusted origins. Authentication settings used at runtime are in
`src/auth/auth.module.ts`; the older `auth.config.ts` export is not wired into the
running Nest app.

## Generation, review and export

All quiz routes require the existing Better Auth session cookie. Client-supplied
user IDs and limits are never accepted.

| Method and path                | Request                                                     | Response                                                |
| ------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------- |
| `POST /api/v2/prompt/generate` | `{ "prompt": { "questions": "...", "answerKeys": "..." } }` | Validated quiz object below (HTTP 201)                  |
| `POST /api/v2/prompt/export`   | Entire edited quiz object below                             | UTF-8 `application/xml` attachment (HTTP 200)           |
| `POST /api/v1/prompt/generate` | Same prompt as before                                       | Compatibility JSON text with `xml` and legacy `preview` |

Questions must contain non-whitespace text. Both input strings are limited to
30,000 characters. Generation requests JSON constrained by a response schema,
then independently validates structure, supported types and grading rules.
Incomplete, blocked, malformed, oversized or unsupported output fails explicitly;
it is never silently repaired into XML. The entire response is rejected if any
question is invalid. AI may still misread or omit source content: validation
checks structure, not educational correctness or source completeness.

Example v2 response and export body (all fields are required):

```json
{
  "schemaVersion": 1,
  "questions": [
    {
      "type": "multiple-choice",
      "title": "Cell biology",
      "text": "What is the basic unit of life?",
      "category": "Pilot/Biology",
      "tags": ["Cells"],
      "defaultGrade": 1,
      "generalFeedback": "Review the cell theory.",
      "answers": [
        { "text": "Cell", "fraction": 100, "feedback": "Correct." },
        {
          "text": "Organ",
          "fraction": 0,
          "feedback": "An organ contains many cells."
        }
      ],
      "single": true,
      "caseSensitive": false,
      "expectedAnswer": "",
      "answerSource": "unknown"
    }
  ]
}
```

The canonical pure TypeScript contract is `src/gemini/quiz-contract.ts`. The
frontend imports this same module, so both project directories must be present
when building the frontend. There are at most 100 questions, 20 answers per
question, 10 distinct tags, and 1,000,000 bytes of UTF-8 quiz JSON. Limits on text
fields and XML-invalid characters are enforced at both boundaries. HTTP JSON
bodies have a 1 MiB parser limit; reverse proxies must allow at least that much.

Export receives current edits, validates them again, and builds XML without any
AI call or generation charge. Export is stateless; this task does not save quiz
drafts or question banks. Any authenticated instructor can export valid data.
Generation and export responses use `Cache-Control: no-store`.

### Compatibility and migration

Existing v1 consumers can continue parsing the returned JSON text's `xml` and
`preview` fields. XML is now generated locally from validated data, and malformed
responses now produce clear HTTP errors. The legacy preview remains read-only
and cannot represent every grading detail. Migrate clients to v2 generation,
edit the returned quiz, and send the complete edited object to v2 export.
Keep `/api` as the frontend base URL; the API helper selects `/v2` for quiz
operations while retaining `/v1` for account routes. No v1 removal is scheduled.

### Supported questions

| Contract type     | Moodle type   | Rules                                                                                                                                                                                                 |
| ----------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `multiple-choice` | `multichoice` | At least two distinct choices. Single response: exactly one 100%, others 0%. Multiple response: positive fractions total 100% (rounding tolerance 0.001), with negative credit for incorrect choices. |
| `true/false`      | `truefalse`   | Exactly `true` and `false`, one 100% and the other 0%.                                                                                                                                                |
| `short-answer`    | `shortanswer` | Explicit accepted answers, positive fractions and at least one 100% answer; optional case sensitivity. Wildcards (`*`) are rejected.                                                                  |
| `essay`           | `essay`       | Manually graded, no automatic answers; optional private grading guidance in `expectedAnswer`.                                                                                                         |

Default grades must be greater than 0 and at most 100. Grade fractions use
Moodle's standard percentage values listed in the shared contract; arbitrary
percentages are rejected. Non-applicable fields must be neutral (`single=true`
outside multiple choice, `caseSensitive=false` outside short answer, empty
`expectedAnswer` outside essay).

All content is literal plain text, including angle brackets, code, Unicode and
entity-like text. XML text and attributes are escaped by the XML builder; HTML,
images, attachments, embedded media, numerical tolerance, matching and cloze are
not supported. Do not paste rich text expecting its formatting to survive.
Category paths are relative to `$course$/`; enable **Get category from file** in
Moodle import settings. An explicit category node precedes each question so
removal/reordering cannot accidentally inherit another category.
See the [Moodle XML reference](https://docs.moodle.org/en/Moodle_XML_format).
Import compatibility still needs verification against the pilot's Moodle version.

`answerSource=ai-suggested` is a model-reported suggestion, not proven provenance.
`unknown` means origin could not be verified. No answer is asserted to be
instructor-supplied. Instructors must verify every question, answer, fraction,
feedback and question count against the source before use.

### Errors

- 400 `INVALID_QUIZ`: fix the export fields listed in `issues` (`path`, `message`).
- 401: sign in again.
- 429 `GENERATION_QUOTA_REACHED` or `GENERATION_RATE_LIMITED`: the JSON includes
  an actionable message and `retryAfterSeconds`.
- 502 `INVALID_MODEL_OUTPUT`: check numbering, types and answer keys; try a smaller
  input. Field paths are included when structured validation can identify them.
- 503 `GENERATION_PROVIDER_FAILED`: the provider failed or timed out; the attempt
  counts. Provider error bodies, credentials and assessment content are not echoed.

## Usage limits and counting policy

| Environment variable             | Pilot default      | Meaning                                                |
| -------------------------------- | ------------------ | ------------------------------------------------------ |
| `GENERATION_DAILY_LIMIT`         | `20`               | Accepted attempts per user per UTC calendar day        |
| `GENERATION_RATE_LIMIT`          | `3`                | Accepted attempts per rolling window                   |
| `GENERATION_RATE_WINDOW_SECONDS` | `60`               | Rolling window in seconds                              |
| `GENERATION_TIMEOUT_MS`          | `60000`            | Provider timeout; maximum 120000                       |
| `GEMINI_MODEL`                   | `gemini-2.5-flash` | Model identifier; verify availability for your account |

Limits must be positive bounded integers; invalid settings fail startup.
Every admitted generation reserves usage **before** calling Gemini. Success,
provider/network errors, timeouts, invalid output and partial output all count.
Requests failing input validation, authentication or admission do not count.
No automatic provider retries are enabled. A process crash leaves `STARTED`
reserved and counted, including if it happened before the provider was called.
If terminal outcome storage fails, a static error with the usage ID is logged;
the reservation remains counted. There are no automatic refunds or payments.

Admission locks the existing user row inside a short READ COMMITTED PostgreSQL transaction,
reads database time after acquiring the lock, counts today's and the rolling
window's attempts, and creates the reservation. The provider call occurs after
the transaction commits. This works across instances sharing the same primary
PostgreSQL database; **do not read admission counts from replicas**. Database
failure fails closed. Lock waits may fail under extreme contention. This is a
cost/admission control, not an edge DDoS defense; configure ingress protections
and use a consistent server configuration on every instance.

Usage records store user ID, request timestamp, completion timestamp, model,
outcome (`STARTED`, `SUCCEEDED`, `FAILED`) and a fixed error code. They contain no
question text, answer key, raw response, IP address or auth token. Retention is
operator-managed: retain at least the current UTC day and full rolling window
before pruning older usage. For a pilot, a 30-day operational retention window
is reasonable; schedule a restricted maintenance job and align it with your
institution's policy. No cleanup job is installed by this change.

## Authentication and email setup

The existing endpoints remain available:

| Method | Path under `/api/v1/account` | Request                                                                       |
| ------ | ---------------------------- | ----------------------------------------------------------------------------- |
| POST   | `/signup`                    | `{ "email": "...", "name": "...", "password": "..." }`                        |
| POST   | `/signin`                    | `{ "email": "...", "password": "..." }`                                       |
| POST   | `/signout`                   | Session cookie                                                                |
| GET    | `/session`                   | Session cookie                                                                |
| POST   | `/forgot-password/request`   | `{ "email": "...", "redirectTo": "https://frontend.example/reset-password" }` |
| POST   | `/forgot-password/reset`     | `{ "token": "...", "newPassword": "..." }`                                    |

Better Auth's direct routes remain mounted at `/api/auth`. Google OAuth retains
its existing Gmail-only registration restriction. University Google Workspace
addresses are currently rejected; use email/password for those instructors.
Passwords are 8–128 characters. Reset links expire after one hour. The frontend
now supplies `/forgot-password` and `/reset-password` forms, including invalid
link handling. Reset tokens are removed from the address bar after capture; a
reload requires reopening the email link.

Verification is requested at sign-up; password-reset and verification callbacks
now use the first-party `@nestjs/mail` SMTP transport. This library does not
require a paid service. Use existing institutional SMTP infrastructure or an
SMTP provider of your choice; any external provider may impose its own costs.
No provider account has been created or selected.

Production refuses startup without `SMTP_HOST` and `MAIL_FROM`. Set `SMTP_PORT`
(587 for STARTTLS, 465 for implicit TLS), and both `SMTP_USER`/`SMTP_PASSWORD` if
authentication is required. Production requires TLS and certificate validation.
Use a sender permitted by your SMTP service. Configure SPF/DKIM/DMARC with your
mail administrator, allow outbound SMTP, and verify real mailbox delivery of
both flows. SMTP acceptance is not proof of inbox delivery. Delivery has a
20-second overall timeout, sanitized failures, and no automatic retries/outbox.
Users may request a new link after a temporary failure.

Without SMTP configuration in development, callbacks log only a static notice
and **do not deliver email or log links/tokens**. To test locally, run a local
SMTP catcher (for example Mailpit) and set `SMTP_HOST=localhost`, `SMTP_PORT=1025`,
`MAIL_FROM=no-reply@example.test`, leaving credentials empty. Read messages in
that local catcher's UI; do not expose it publicly.

Email verification is intentionally still not required for email/password
sign-in, preserving existing accounts. Before expanding beyond an invited pilot,
plan verification enforcement and a resend/verification onboarding flow for
existing users. Configure deployed trusted origins, OAuth redirect URLs, and
HTTPS cookies and manually test sign-up, verification, reset (including expired
and reused links), sign-in, sign-out and session expiry. **Email delivery has not
been verified by these code changes.**

## Data handling

Generation sends the pasted questions and answer key to Google's Gemini API,
including any personal or confidential data in those fields. Do not submit
student records or sensitive assessments without institutional permission and
review of the provider's data-processing terms. Account identity and email are
not added to the Gemini prompt. Export sends edited questions to this backend
only and does not call Gemini.

PostgreSQL stores the existing account/session/verification data plus minimal
usage metadata. Quiz content is not persisted in a question bank, usage table or
application logs. Drafts live in browser memory and disappear on reload. Ensure
reverse proxies, APM/error reporters and hosting logs do not capture request or
response bodies, auth headers, reset-token URLs or assessment content. Google
and email providers have their own data handling policies.

## Verification

```sh
npm test -- --runInBand
npm run lint
npx tsc --noEmit
npm run build
npm run test:e2e -- --runInBand
```

Unit tests cover structured validation, malformed responses, XML escaping and
all supported types, edited exports, usage admission/counting and email delivery
configuration. HTTP tests exercise versioning, the real auth guard with controlled
session lookup, nested DTO validation, and edited XML attachments.

Real PostgreSQL concurrency tests run only when `TEST_DATABASE_URL` is explicitly
set to a **disposable PostgreSQL test database**; they never fall back to
`DATABASE_URL`. The role must be able to create/drop schemas. Tests create a
unique `moodlexml_test_*` schema, apply the existing and new migrations only
there, exercise independent clients and clean up that schema. On PowerShell:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5432/moodlexml_test'
npm run test:e2e -- --runInBand
```

Those tests cover concurrent daily/rate admission across clients, per-user
isolation, expired windows, UTC day reset, failed requests and abandoned
reservations. Without this variable they are explicitly skipped. Never point
this test variable at production. See [PILOT.md](../PILOT.md) for release checks.
