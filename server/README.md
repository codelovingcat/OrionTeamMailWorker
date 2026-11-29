# Mailer Compose Backend (Express)

Bu klasör, compose ekranının ihtiyaç duyduğu backend endpoint’lerini sağlar.

- GET  /api/recipients
- POST /api/compose/send
- GET  /api/compose/history

Not: Proje mevcut Vite/React ile çalışır; express server ayrı çalıştırılmalıdır.


## Mail API authorization (issue #1)

All /api routes require a valid Supabase Auth access token and an explicitly assigned
server-controlled app_metadata.mail_role of "admin" or "operator".
The ordinary authenticated role, user_metadata, and membership roles alone do not grant access.
Provision existing operator accounts through a trusted Supabase Auth admin process
using updateUserById and app_metadata; preserve existing metadata. Never place the
service-role key in browser configuration. No accounts or roles are provisioned by this PR.

Before deploying, assign roles to intended mail operators and verify SUPABASE_URL /
SUPABASE_SERVICE_ROLE_KEY are configured on the Express host, the browser uses the
same Supabase project, and /api is routed to the Express server. Rebuild the UI.
Use npm start (server/index.ts), not obsolete server.cjs.

Manual compose, enqueue, and single-queue send share a per-process rate limit (5
requests/minute per operator). Compose limits: 50 To, 20 CC, 100 effective deliveries,
200-character subject, 200,000-character HTML, 512 KB JSON. Distributed rate limiting
and daily quotas remain separate deployment/queue concerns.

npm run test:security runs isolated middleware and validation tests with a fake
token verifier. No live Supabase or Brevo calls.

Remaining: direct browser data access and browser queue worker must be removed
under issues #2/#3. The UI gate is not a substitute for Supabase RLS. Do not
re-enable anonymous access. Review existing sent_by foreign-key compatibility
with the Supabase Auth user UUID before production sending.
