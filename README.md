# MoodleXML

MoodleXML helps faculty turn quiz or exam questions and an answer key into a Moodle XML file. Faculty paste the content, review a generated question preview, then download the XML for import into Moodle.

## Repository layout

- [`moodlexml-app/`](moodlexml-app/) — Next.js frontend.
- [`moodlexml-api/`](moodlexml-api/) — NestJS API, Better Auth authentication, PostgreSQL persistence, and Gemini-powered question/XML generation.

## Requirements

- Node.js and npm
- PostgreSQL
- Google OAuth credentials for Google sign-in
- A Gemini API key for quiz generation

## Local setup

Install dependencies in the root and both applications:

```bash
npm install
cd moodlexml-app && npm install
cd ../moodlexml-api && npm install
```

Configure the API environment in `moodlexml-api/.env` using `.env.example`. Set `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GEMINI_API_KEY`. `FRONTEND_ORIGIN` defaults to `http://localhost:3000`, and the API listens on port `3001` by default.

Create the database, apply migrations, and generate the Prisma client from `moodlexml-api/`:

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

The frontend uses `http://localhost:3001/api` by default. To use another API, set `NEXT_PUBLIC_API_BASE_URL` in `moodlexml-app/.env.local`, for example `https://api.example.com/api`. This value is public client configuration and must not contain secrets.

Start the frontend and API together from the repository root:

```bash
npm run dev
```

The frontend is available at [http://localhost:3000](http://localhost:3000). To start either service separately, run `npm run dev` in `moodlexml-app/` or `npm run start:dev` in `moodlexml-api/`.

## API overview

- Account operations are under `/api/v1/account`.
- Better Auth routes, including session lookup and Google sign-in, are under `/api/auth`.
- Quiz generation uses `POST /api/v1/prompt/generate` with a JSON body containing `prompt.questions` and `prompt.answerKeys`.
- Quiz generation requires an authenticated session. Each input field accepts up to 30,000 characters.

See the [API README](moodlexml-api/README.md) and [frontend README](moodlexml-app/README.md) for details. Review [`SECURITY.md`](SECURITY.md) for security findings and remaining production work.

## Security review notes

The source review found and addressed several risks. API requests now use configurable public base URL settings with correctly merged headers. The frontend no longer stores the returned user session in browser storage or applies client-side encryption that could not protect it from JavaScript access. Quiz generation requires authentication and validates input fields with length limits. CORS and trusted frontend origins use the `FRONTEND_ORIGIN` setting. Development-only authentication callbacks no longer log reset or verification links in production.

Operational items remain before a production launch:

- Configure an email provider for verification and password reset. The current callback only logs links in non-production environments.
- Add request rate limits and usage controls for Gemini generation, including per-account quotas and monitoring.
- Use HTTPS for deployed frontend and API origins, rotate secrets, and keep production credentials outside source control.
- Review generated assessment content before importing it into Moodle.

This was a source-level review, not a penetration test or a third-party dependency audit.
