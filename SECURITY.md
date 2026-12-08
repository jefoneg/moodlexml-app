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

- Add API rate limiting and per-account usage quotas for Gemini generation. Authentication reduces public abuse but does not control provider cost from authenticated accounts.
- Configure an email provider for password reset and verification. The current callback logs links only outside production and does not deliver email. Email verification is not required for email/password sign-in.
- Deploy frontend and API over HTTPS, set production origins and secrets, and verify cookie settings against the deployed domains.
- Review generated question content and Moodle XML before importing. Inputs are sent to Google's Gemini API for processing.
- Run a dependency vulnerability scan and a penetration test before handling production data.
