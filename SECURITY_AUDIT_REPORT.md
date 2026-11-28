# Security Audit Report

**Audit date:** 2026-11-28  
**Scope:** Read only static review of the workspace under `88/`. No application code or configuration was changed. The only file created for this audit is this report.

## 1. Executive summary

Overall risk is **High** for production use. The most serious confirmed issue is that the general order creation API accepts browser supplied prices and totals, then creates a pending order and decrements stock without proving payment. Other confirmed concerns include general OTP endpoints without throttling and OTPs stored in plaintext. Long lived refresh tokens are stored in browser `localStorage`, increasing account takeover impact if an XSS flaw is introduced or discovered.

Findings: **0 Critical, 1 High, 4 Medium, 2 Low**. This is a static review, not a penetration test or a complete assurance claim. No code fixes were applied because the pasted prompt requires review and approval before code remediation.

## 2. Project architecture discovered

- **Frontend:** React 19 with Vite, React Router, Axios, and browser storage, in `88/AdaahJewels-Frontend/`.
- **Backend:** TypeScript, Express 4, and Mongoose in `88/server/`; API routes cover authentication, OTP, catalogue, cart, orders, coupons, payments, uploads, dashboard, and shipping.
- **Database:** MongoDB via Mongoose. A local `88/mongodb_data/` directory exists, but it was not opened, connected to, or modified.
- **Authentication:** Bearer JWT access tokens and refresh tokens returned in JSON. Refresh token values are stored in MongoDB and browser `localStorage`. Passwords use bcryptjs (work factor 10).
- **Payments/shipping:** Razorpay order and webhook integration; Shadowfax shipping quotes, booking, tracking, and webhook integration; Cloudinary uploads; email/SMS/MSG91 services.
- **Deployment:** Frontend deployment guide describes static hosting providers. No proxy/container/orchestrator configuration was found in the inspected file list. Production environment validation is implemented in the server entry point.

## 3. Audit scope and files/components inspected

Reviewed the server entry point, Express middleware, auth and OTP routes, order/cart/payment/upload/shipping routes, user/OTP/order models and repositories, Shadowfax order service, frontend API/auth storage code, Vite configuration, package manifests and lockfiles, `.gitignore` files, environment variable **names** in environment and sample files, frontend deployment notes, and the existing frontend `dist` file list. Search checks covered route guards, local storage, unsafe HTML insertion patterns, and source-map configuration.

Secret-bearing `.env` values were not read into output, copied, or reproduced. Only variable names were inspected. Git history/tracked-file status could not be examined: Git is unavailable in this shell and no `.git` directory was present in the workspace root. The dependency audit command was attempted for both package locks but the npm advisory endpoint could not be reached.

## 4. Findings

| Finding ID | Vulnerability | Severity | Affected file and location | Evidence (redacted) | Potential impact | Recommended fix | Status |
|---|---|---|---|---|---|---|---|
| SEC-01 | Client-controlled order amount, line-item price, and quantity | High | `88/server/src/routes/orders.ts:14-60`; `88/server/src/repositories/order.repository.ts:112-162` | The route maps request `items`, `price`, `qty`, and `totalAmount` into `createOrder`. The repository uses those amounts and decrements product stock and updates sales/revenue counters. The route does not require an already verified payment before creating the order. | A signed-in customer can create manipulated unpaid orders, distort inventory and sales data, submit zero or understated prices/totals, and request arbitrarily high quantities. | Remove or tightly restrict this legacy order path; derive product prices, quantities, availability, and totals from server state; require a verified payment or explicit COD flow; perform stock reservation/decrement atomically with bounds. Add regression tests for tampered values and unpaid online orders. | Open |
| SEC-02 | General OTP send and verify routes have no throttling | Medium | `88/server/src/routes/otp.ts:13-48,52-82`; `88/server/src/index.ts` global limiter | OTP endpoints have no route-specific rate limits. The only general limit is 300 API requests per IP per minute in an in-process map; sending creates a fresh code and deletes earlier unverified codes. A per-code attempt counter does not stop repeated resend cycles. | SMS/email cost abuse and repeated OTP guessing or recipient harassment. Per-process limits reset on restart and do not coordinate across instances. | Add shared-store IP and recipient limits, resend cooldowns, and cumulative verification limits; use generic responses where account existence can be inferred. Keep limits effective across instances. | Open |
| SEC-03 | OTP code stored in plaintext in MongoDB | Medium | `88/server/src/models/Otp.ts:15-28`; `88/server/src/repositories/otp.repository.ts:20-46,48-66` | `Otp.otp` is a required string and repository writes and compares the raw OTP. | Database readers, backups, or diagnostic exports could reveal currently valid OTPs and enable account verification/reset. | Persist a keyed hash of each OTP and compare it safely; enforce expiry and attempt limits at the data operation level. Review any existing database/backups separately; none were accessed here. | Open |
| SEC-04 | Access and refresh tokens are accessible to JavaScript in browser storage | Medium | `88/AdaahJewels-Frontend/src/api/backendServices.js:51,61`; `src/api/apiClient.js`; `src/hooks/useAuth.js` | Authentication tokens are stored in `localStorage`; the backend returns the refresh token in the response body. Cookies are not used for these tokens. | Any successful same-origin script injection can read tokens and use them until expiry/revocation. Refresh token lifetime is seven days. | Consider moving refresh credentials to Secure, HttpOnly, SameSite cookies with CSRF defenses and keeping access tokens in memory; otherwise reduce token lifetime and exposure and maintain strong XSS protections. | Open |
| SEC-05 | Provider error messages returned to clients in production | Medium | `88/server/src/routes/payment.ts:141,254`; `88/server/src/routes/upload.ts:75,87` | These handlers return `error.message` in JSON for payment and Cloudinary failures, including production requests. | Provider details or internal diagnostic messages may be exposed to callers. | Return stable generic client messages and log sanitized diagnostic identifiers server-side. Review service errors for accidental credential or personal-data content. | Open |
| SEC-06 | Upload type validation trusts client-supplied MIME metadata | Low | `88/server/src/routes/upload.ts:8-20` | Multer accepts files based on `file.mimetype`; no content signature inspection or image decode/re-encode is performed before sending to Cloudinary. Size is capped at 5 MB and the route requires admin authorization. | A crafted file with a spoofed MIME type may be processed or hosted contrary to the intended image-only policy. | Inspect file signatures and decode/re-encode accepted raster formats; reject malformed or oversized dimensions and consider disabling GIF if animation is not required. | Open |
| SEC-07 | API lacks a Content Security Policy | Low | `88/server/src/index.ts` security header middleware | The middleware sets `X-Content-Type-Options`, frame protection, Referrer Policy, Permissions Policy, and production HSTS, but no CSP. | Browser protections against injected script/resource execution are reduced if an injection flaw occurs. | Define a deployment-aware CSP based on actual storefront, payment, font, and image origins; validate it in report-only mode before enforcement. | Open |

## 5. Authentication and authorization review

- Passwords are hashed with bcryptjs at work factor 10. Login returns a generic invalid-credentials response. Access tokens expire after two hours; refresh tokens expire after seven days and are checked against the stored token. Logout clears the stored refresh token.
- Password reset uses a cryptographically generated six-digit code, a five-minute expiry, keyed OTP hash, generic response, rate limits, and a single-use reset token. These controls are stronger than the general `/api/otp` flow.
- General `/api/otp/send`, `/verify`, and `/check-verification` are unauthenticated and lack endpoint rate limiting. See SEC-02 and SEC-03.
- Admin-sensitive routes generally apply `authenticate` and `isAdmin`; admin customer/order APIs were observed using these guards. Order ID access checks owner or admin in the order detail, invoice, email, and shipment-booking routes.
- Registration accepts only named profile fields and assigns the default customer role. Profile update similarly selects name/email/phone rather than applying the entire request object.
- Tokens are bearer tokens held in local storage; no cookie-authenticated CSRF issue was identified for this flow. Token revocation does not invalidate already issued access tokens before their two-hour expiry.
- No dynamic allowed/denied authorization testing was performed.

## 6. API and MongoDB security review

- Express JSON request body limit is 1 MB. MongoDB filters in inspected auth/repository paths are generally constructed from normalized scalar values, not raw request objects.
- Mongoose user schema removes passwords and reset/refresh fields in serialization. User APIs reviewed explicitly remove sensitive fields before responding.
- **SEC-01**: the general order path trusts browser prices/totals and stock changes are not conditional on sufficient stock. Payment checkout separately derives cart prices from products and checks the payment amount, but the legacy `/api/orders` route remains directly callable.
- Most administrative catalogue and management mutations have server-side admin middleware. Owner checks were observed for order detail and invoice routes.
- Global throttling is an in-memory per-process map, not a distributed limiter. Auth-specific reset endpoints have stronger local limits, but general OTP routes do not.
- No live database access, schema migration, query fuzzing, or IDOR tests were performed.

## 7. Frontend and browser security review

- Authentication and refresh tokens are stored in `localStorage` (SEC-04). Targeted source search did not find `dangerouslySetInnerHTML` or direct `innerHTML` usage.
- Vite client environment variables use the `VITE_` prefix and are therefore public bundle configuration. Public widget identifiers, a Cloudinary unsigned upload preset, and the Razorpay public key can be appropriate client-side values; they must not contain private provider credentials. The actual values were not inspected or tested.
- Existing `dist` contained generated JS/CSS and public image assets; no `.map` files were present in that directory. This does not establish that every deployment artifact or hosting configuration is safe.
- No browser runtime/XSS tests were run.

## 8. Secrets and deployment configuration review

- Backend and frontend `.env` files exist locally. Both project `.gitignore` files contain ignore rules for `.env` and local environment files. Because Git status/history could not be inspected, whether any secret was committed or exposed previously is **Needs manual verification**.
- A local in-memory comparison of credential-named backend environment values (length 12 or more) against existing frontend `dist` files found no matches. Values were not printed. This check cannot rule out shorter values, other build artifacts, or exposure through Git/deployment logs.
- Example environment files list variable names/placeholders rather than actual values in the inspected lines. No secret values are reproduced in this report.
- Backend production startup requires JWT, MongoDB, Razorpay, and CORS variables. HSTS is set only in production. CORS is allowlist-based from `CORS_ORIGIN`; production startup rejects a missing origin setting. Deployment DNS, TLS termination, database network restrictions, TLS, least-privilege credentials, backups, monitoring, and secret manager configuration were not verifiable from this workspace.
- Frontend build-time `VITE_` values are public. Review the actual Vite production environment and built bundle before deployment for any private credential accidentally assigned to a `VITE_` variable.

## 9. Dependency audit results

- Lockfiles and declared direct dependency versions were inspected. `npm audit --omit=dev --audit-level=low` was attempted in both `88/server/` and `88/AdaahJewels-Frontend/`.
- Both commands failed because the npm advisory endpoint was unreachable; npm returned `audit endpoint returned an error`. No vulnerability count can be claimed from this check.
- No automated package review or dependency upgrades were performed. Retry npm audit from an environment with registry access and review advisories against the locked versions before release.

## 10. Tests performed and their results

- Static source searches and code inspection only; no application, auth, payment, upload, database, or browser tests were run.
- No tests or builds were run because this is the requested pre-approval audit phase; the pasted workflow reserves tests/builds for after code fixes are approved.
- `npm audit` attempts are recorded above and did not complete.
- Git status/history inspection could not run because Git is unavailable and no workspace `.git` directory was found.

## 11. Items not tested and why

- Production or staging database access, migrations, live customer data, payment/shipping provider calls, real OTP delivery, and external service interactions were not performed.
- Dynamic penetration tests, destructive tests, load tests, brute-force tests, and endpoint integration tests were not performed.
- Git tracked-file and commit history secret scan could not be run due missing Git metadata/tooling.
- Deployment host configuration, TLS, reverse proxy, MongoDB firewall/roles/TLS/backups, webhook provider settings, secret rotation history, and monitoring were outside the inspected local workspace.
- Package advisories could not be fetched from npm.

## 12. Prioritized remediation plan

1. **SEC-01:** Disable or redesign the general order endpoint so only server-priced items and verified payment/COD orders affect stock or order state. Add atomic stock checks and regression tests.
2. **SEC-02/03:** Add shared-store OTP rate limits/cooldowns, hash OTPs at rest, and add tests for attempts, expiry, and resend abuse.
3. **SEC-04:** Move refresh tokens to HttpOnly Secure SameSite cookies or otherwise reduce browser-readable token exposure, with a compatible CSRF/session design.
4. **SEC-05/06/07:** Redact provider failures, inspect uploaded file content, and design a tested CSP for actual production origins.
5. Run Git history secret scanning and dependency audit with required tooling/network. Rotate any credentials confirmed to have been committed or exposed.
6. Verify production deployment controls and run authorized local/staging tests after remediation.

## 13. Production deployment checklist

- [ ] Production secrets configured securely outside source control — **Not verified**; local `.env` exists, deployment secret store was not inspected.
- [ ] Exposed or previously committed secrets rotated — **Not verified**; Git history could not be scanned.
- [ ] Production frontend/backend URLs configured correctly — **Not verified**; deployment configuration not available.
- [ ] CORS allows only trusted production origins — **Partially verified** in code; actual production origin values not inspected.
- [ ] Development routes, test endpoints, debug pages, and sample credentials removed/disabled — **Not verified** across deployment; test files exist in server root and their use was not evaluated.
- [ ] Admin APIs enforce server-side authorization — **Partially verified**; inspected admin APIs generally use middleware, no dynamic test performed.
- [ ] Authentication, OTP, and password-reset endpoints have rate limits — **Not verified / incomplete**; general OTP routes lack endpoint-specific limits.
- [ ] Cookies and security headers configured for HTTPS — **Not verified**; JWTs use local storage; several headers and production HSTS exist, CSP is absent.
- [ ] MongoDB access restricted and least privilege — **Not verified**; no deployment database configuration checked.
- [ ] Sensitive fields excluded from API responses — **Partially verified** for user serialization and auth responses; all routes were not dynamically checked.
- [ ] Uploads validated, size-limited, safely stored — **Incomplete**; 5 MB limit and admin guard exist, content inspection is absent.
- [ ] Webhooks verified where applicable — **Partially verified**; Razorpay signature check and Shadowfax shared-secret check observed; replay behavior/configuration not dynamically verified.
- [ ] Dependency/build checks reviewed — **Incomplete**; audit endpoint unavailable, no post-fix build run.
- [ ] Production errors do not reveal internal details — **Incomplete**; payment/upload handlers return provider error messages.
- [ ] Backups and recovery configured — **Not verified**.
- [ ] Tests pass and production build completes — **Not run** during read-only audit.
- [ ] HTTPS enabled and renewal configured — **Not verified**.
- [ ] Monitoring and security-event logging configured without logging secrets — **Not verified**; some operational logging exists, logging policy was not reviewed end to end.

## 14. Residual risks and manual actions required

- Review the seven findings and approve or reject proposed code remediation. No fixes are included yet.
- Use Git-capable tooling to inspect tracked files and full history for secret values without printing them. If any credential was committed or exposed, revoke and rotate it, then remove it from history as a separately reviewed operation.
- Rerun dependency audit with registry access. Confirm the deployment platform, CORS origins, HTTPS, database access controls, secret storage, backup/restore, and monitoring settings.
- Confirm whether the legacy `/api/orders` route is intentionally used by the frontend or another client before removing or restricting it; the security requirement remains that untrusted client prices/totals must not drive inventory or order state.

**Deployment recommendation:** Not ready for public production until SEC-01 and OTP controls are addressed and the unverified deployment, secret-history, and dependency items are reviewed.
