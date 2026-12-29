# Pilot workflow implementation

Inspection: generation lives in `moodlexml-api/src/gemini`, with a prompt helper
and class-validator request DTOs. Better Auth globally protects non-public Nest
routes. Prisma currently stores only authentication data. The frontend's
`home-screen.tsx` parses model-produced XML and displays raw preview JSON.
The prompt supports multiple choice, true/false, short answer and essay.
Backend Jest tests exist; the frontend has no test runner. Existing JSDoc uses
descriptions with parameter, return and exception annotations.

1. Introduce a pure, shared quiz contract with bounded structural and grading
   validation. Request structured Gemini JSON and build Moodle XML locally.
   Retain the v1 response shape as a compatibility adapter; use v2 for the editor.
2. Add authenticated export of edited data and an accessible review editor using
   the existing Untitled UI Input, TextArea and Button APIs and theme tokens.
3. Reserve generation usage inside a PostgreSQL transaction that locks the user
   row. Enforce configurable daily quotas and rolling request limits across API
   instances. Count every accepted reservation, including provider/model failures.
4. Wire configurable SMTP email delivery into existing Better Auth callbacks,
   with safe development behavior and explicit production configuration checks.
5. Add contract, XML, export, usage/failure and concurrency tests; update setup,
   migration, privacy and pilot documentation; run available checks.

No commits, pushes, deployments, billing, saved question banks or account creation.
