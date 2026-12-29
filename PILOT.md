# Pilot release checklist

This implementation is preparation for a limited instructor pilot. It does not
assert that production delivery or Moodle imports have been verified.
No accounts, deployments, commits, pushes or payments were created by this task.

## Operator setup

1. Back up PostgreSQL. Confirm existing auth migrations are applied. Apply only
   pending migrations with `npx prisma migrate deploy --config prisma7.config.ts`,
   then run `npx prisma generate --config prisma7.config.ts`. The new
   `20261230000000_generation_usage` migration adds a usage table and preserves
   existing account data. Do not replay the destructive historical migrations
   against an unbaselined database with existing users.
2. Set private auth, Google OAuth, PostgreSQL and Gemini settings. Use deployed
   HTTPS origins and the same primary database and quota configuration on all API
   instances. Verify cookies, CORS and trusted origins against the actual domains.
3. Start with 20 accepted attempts per user per UTC day and 3 per 60 seconds.
   Failed/partial attempts count. Set a provider-level spending cap/budget alert
   in the existing Gemini account; application quotas do not cap spending from
   other clients or newly created accounts. No billing integration is installed.
4. Configure approved SMTP infrastructure and sender DNS/authentication. Verify
   sign-up verification and reset delivery in real inboxes, including spam folders,
   expiry, reused links and sign-in after reset. No provider has been selected or
   delivery verified. Production fails startup without SMTP_HOST and MAIL_FROM.
5. Run unit tests, lint, type checks and both builds. Set TEST_DATABASE_URL to a
   disposable PostgreSQL database, then run the e2e suite. The isolated-schema
   concurrency tests must pass before relying on multi-instance limit enforcement.
6. Configure ingress limits and ensure logs/telemetry redact request/response
   bodies, authorization, cookies and secret reset URLs. Set a usage retention
   schedule (for example 30 days); never remove records still needed for today's
   quota or the rolling rate window. Monitor fixed outcome codes and stuck
   STARTED reservations without collecting question content.
7. Review dependency audit findings. The current API runtime audit reports a
   critical cross-spawn advisory plus high Prisma-related dependency findings;
   investigate and upgrade through a separate tested dependency change before
   production. This task does not run broad automatic dependency upgrades.

## Instructor trial

- Invite a small known group (for example 3–5 instructors), starting with
  non-sensitive assessments. Public signup remains enabled: this is not an
  invite-only access-control implementation. If access must be restricted,
  enforce invitation/access policy before opening the deployment.
- Explain what assessment data goes to Gemini, that drafts disappear on reload,
  that model answers may be wrong, and that failed attempts count toward quota.
  Obtain institutional approval for assessment content/provider terms.
- Confirm each instructor's sign-in path. Existing Google OAuth accepts only
  Gmail addresses; university Workspace addresses must use email/password.
  Existing email/password accounts still do not require verification. Plan
  verification enforcement and resend/onboarding before expanding access.
- Exercise each of the four supported question types. Compare question counts
  against source text; review all answers, fractions, category paths and feedback.
  Edit answers after generation, remove questions, export, and verify the result
  reflects those edits. Check markup-looking text and Unicode as literal text.
- Check keyboard-only navigation, labels, inline errors, review confirmation,
  session expiry, quota/rate messages, failed export retry, and mobile layouts.
- Import into the pilot Moodle version with Get category from file enabled.
  Inspect categories, tags, grading, feedback and essay grader guidance. Attempt
  the imported quiz as a student. XML well-formedness tests do not replace this.
- Collect instructor feedback without requesting sensitive quiz content or tokens.
  Track successful imports, error outcomes and quota hit rates. Adjust the pilot
  defaults using observed usage before adding unrelated product features.

## Verification notes from this task

Unit tests and HTTP checks pass. All three real database tests also passed on a
temporary loopback-only PostgreSQL 19.0 server, including migration application,
concurrent quota/rate admission across independent clients, per-user isolation,
expired windows and failure/crash counting. The server was stopped and its data
removed. The configured remote application database was left untouched. Re-run
these tests on the pilot's target PostgreSQL version using TEST_DATABASE_URL.

Both application type checks and the backend build pass. The frontend production
build passes with `npm run build -- --webpack`. The default Turbopack build
crashes while starting its CSS worker in this environment (Node 26 and Node 24).
Do not treat the successful Webpack build as a successful Turbopack check.

Browser checks require the local next-dev-loop skill's agent-browser CLI, which
was unavailable. Live Gemini behavior, real email delivery and Moodle import
remain manual checks. See the final task report for current command results.
