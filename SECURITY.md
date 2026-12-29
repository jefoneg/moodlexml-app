# Security review

Reviewed on 2026-12-08. This was a source-level review of frontend API calls, browser storage, authentication configuration, request validation, and logging. It was not a penetration test or a third-party dependency audit.

## Changes made

- Moodle XML generation now uses the authenticated API route. The API validates the complete request, rejects unexpected fields, requires non-empty questions, and limits questions and answer keys to 30,000 characters each.
- CORS and Better Auth trusted origins use the same `FRONTEND_ORIGIN` configuration instead of a hard-coded production-incompatible localhost value.
- Frontend API requests use `NEXT_PUBLIC_API_BASE_URL` for public endpoint configuration, merge request headers correctly, and avoid adding a JSON content type to GET requests.
- The frontend no longer stores the server session in web storage. The prior CryptoJS encryption used a client-visible key and did not protect the session from JavaScript access. The obsolete CryptoJS implementation and frontend dependency were removed. A stale session entry is cleared when the home route loads.
- Password reset and email verification links are no longer written to logs in production.
- Root ignore rules cover local `.env*` files while keeping `.env.example` files trackable.

## Remaining work before production

- Generation now has PostgreSQL-backed per-user UTC daily quotas and rolling rate limits, including atomic admission across instances. Validate the new migration and run the real database concurrency suite before the pilot. Input/auth/limit rejections do not count; every admitted attempt, including failures and abandoned reservations, does. Ingress and account-creation abuse protections remain deployment work.
- SMTP delivery for password reset and verification is configurable through the first-party Nest mail transport. Production refuses startup without SMTP_HOST and MAIL_FROM. Development without SMTP delivers nothing and logs no links/tokens. Configure and verify real delivery; email verification remains optional for existing email/password accounts.
- Deploy frontend and API over HTTPS, set production origins and secrets, and verify cookie settings against the deployed domains.
- Review generated question content and Moodle XML before importing. Inputs are sent to Google's Gemini API for processing.
- Run a dependency vulnerability scan and a penetration test before handling production data.

## Pilot workflow update (2026-12-30)

Gemini returns structured questions, validated against a shared contract. The
frontend reviews/edits that data; the backend validates current edits and builds
escaped plain-text Moodle XML. Unsupported types and invalid grading are
rejected. The v1 response is retained as a compatibility adapter; new clients
use v2 generation and export. Export does not contact Gemini or persist content.
Model-reported answer suggestions are labelled conservatively; no claim of
instructor-supplied provenance is made. Structural validation does not establish
educational correctness or completeness.

Usage records contain only user ID, timestamps, configured model, outcome and a
fixed error code. Assessment content and raw provider errors are not logged.
Set an operator retention policy and redact request bodies and secret URLs in
proxies/APM. See [PILOT.md](PILOT.md) and the [API README](moodlexml-api/README.md).

The runtime dependency audit performed during this task reports five findings:
one critical cross-spawn finding and four high Prisma-related dependency
findings. These require a separately tested dependency update; broad automatic
upgrades were not applied. This is not an assertion that any deployment is
exploitable, nor a completed dependency security audit.
