# Common Record security baseline

This is a review checklist for code and production, not a certification. The
controls in this document are code-ready on the security branch; they do not
describe a completed production penetration test or a completed credential
rotation.

## Current controls

- Cloudflare Access assertions are verified for signature, issuer, audience,
  expiry and subject in the Worker. A matching staff row and an operator role
  are required for the operator API. The direct workers.dev address is subject
  to the same Worker verification.
- Operator writes require an exact same-origin `Origin` header, or an exact
  same-origin `Referer` when `Origin` is absent. Missing, opaque and foreign
  origins fail closed. Writes require `application/json` and have an 8 KiB
  body limit. These checks supplement authentication; they do not replace it.
- Public campaign endpoints return a narrow projection only after a public
  event is approved. Requester, note and staff tables are not joined.
  Operator responses have `Cache-Control: no-store`.
- The static site serves a Content Security Policy, frame and object blocking,
  restrictive browser permissions and other security headers. The Worker adds
  defensive headers to API responses. The CSP permits Google Fonts CSS and
  font files; no third-party scripts are allowed.
- CI audits all npm dependencies on every pull request. Dependabot checks npm
  and GitHub Actions dependencies weekly. On 2026-12-04 the lockfile audit
  had zero reported vulnerabilities after compatible updates.

## Required before a live operational launch

- Fill and test personally owned 1Password items, rotate previously shared
  Cloudflare and Neon credentials, and verify scoped service-account access.
- Provision the exact staff Access identity, require MFA, and test authorized,
  unauthorized, expired and cross-origin requests against production.
- Apply the operator migration only after a recoverable backup and no-change
  verification; run the isolated restore drill.
- Recheck the five filing routes and fees against their official sources.
- Before enabling public forms, uploads or payments: add abuse controls,
  consent and retention handling, file quarantine and malware scanning,
  financial reconciliation and independent security review.

References: [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html),
[Hono body limits](https://hono.dev/docs/middleware/builtin/body-limit), and
[Cloudflare static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/).
