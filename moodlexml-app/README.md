# MoodleXML frontend

The MoodleXML frontend lets faculty paste quiz or exam questions and an answer key, generate Moodle XML with a question preview, and download the XML for import into Moodle.

## Requirements

- Node.js and npm
- The MoodleXML API running locally or deployed

## Setup

Install dependencies and create an optional local environment file:

```bash
npm install
```

Copy `.env.example` to `.env.local` and set the API base URL when needed:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
```

The API base URL is public frontend configuration. Do not put secrets in `NEXT_PUBLIC_*` variables.

## Run and build

```bash
npm run dev
npm run build
npm run start
```

The development server runs at [http://localhost:3000](http://localhost:3000). A production build requires the API to be configured and available at runtime.

## Main workflow

1. Sign in or create an account.
2. Paste questions and, when available, their answer key.
3. Generate and review the question preview.
4. Download the generated `.xml` file and import it into Moodle.

Generated question content can be incomplete or inaccurate. Review it before importing or using it for assessment.

## Project notes

- Built with Next.js, React, TypeScript, Tailwind CSS, React Aria, and Untitled UI components.
- Authentication uses credentialed requests to the MoodleXML API. The browser does not persist the server session in web storage.
- The selected light or dark appearance is managed by `next-themes`.
- The main route is `/`. The profile and settings pages are `/profile` and `/settings`.

See the [repository README](../README.md) for the full stack setup and security notes.
