# 100 Dates — Audit & Recovery Plan

_Audit date: 2026-10-21 · Last code commit audited: `b03b2c3` (2026-01-09)_

The project has been inactive since January 2026. This document records the state of the repo at audit time and a phased plan to bring it back to a working, safe state.

## Current state

| Check | Result |
|---|---|
| Server type-check (`tsc --noEmit`) | ✅ passes |
| Client type-check | ❌ 1 error — `b03b2c3` removed the `isMobile` prop from `LanguageChanger`, but `client/src/components/Navbar/index.tsx:257` still passes it |
| Client build (`vite build`) | ✅ builds, but one 720 kB JS chunk |
| Server tests (`vitest run`, in-memory MongoDB) | ❌ **12 failed** / 103 passed |
| `pnpm audit --prod` | server: 7 critical / 59 high · client: 2 critical / 43 high |
| Deployment | ⚠️ Unknown / believed broken — see below |

### Deployment

The repo contains **no deployment configuration** (no Dockerfile, CI workflow, `vercel.json`, Render/Railway/Fly config…). Wherever the app was hosted was configured outside the repo, and it is believed to no longer work. Likely causes once inactive:

- Free-tier hosting suspended or deleted (Render / Railway / Vercel inactivity policies).
- MongoDB Atlas free cluster paused after inactivity.
- Firebase project credentials (service account key) revoked or the project disabled.
- Environment variables lost or never documented (the server needs `PORT`, `MONG_URI`, `SECRET_ACCESS_TOKEN`, `CORS_ORIGIN`, and the four `FIREBASE_*` variables; none of the Firebase ones are documented).

**Important:** because of the authentication bypass below (issue 1), the app must **not** be redeployed as-is.

## Issues

### 🔴 Critical — security

1. **Anyone can log in as anyone.** `POST /api/auth/login/google` (`server/src/controllers/authenticationController.ts`, `signInWithGoogle`) accepts just an `email` in the body and returns a valid JWT. The Google/Firebase ID token is never verified. Posting the admin's email yields an admin session.
2. **Users can edit other users.** `PUT /api/users/:id` only requires being logged in, not owning the account. A regular user can change another user's email/username, then combine with (1) to take over the account. The body is also spread as-is, so fields like `auth_type` and `avatar` can be set.
3. **Users can change other users' avatars.** `POST /api/uploads/avatar/:id` has no ownership check. SVG is accepted and served publicly from the bucket (stored XSS).
4. **Mass assignment on dates.** `updateDate` does `findByIdAndUpdate(id, { ...req.body })`, so a user can rewrite `userId` (move a date to another account) or inject arbitrary `images` URLs.
5. **Categories are global.** No `userId` on the model; any logged-in user can rename/delete any category, and `updateCategory` lets default categories be renamed.
6. **Registration trusts the client.** It sets `auth_type: google` whenever a `photoURL` is sent, and the server fetches that arbitrary URL (SSRF).

### 🟠 High — broken behaviour

7. **Local setup broken without Firebase.** `generateRandomAvatar` throws when Firebase isn't configured, so registration returns 500 _after_ the user was saved → half-created account, retry says "email taken".
8. **Test suite not updated after the Firebase migration.** The 12 failing tests (`uploadController`, `storageConfig`, `saveAvatarFromUrl`, user create/delete, register, one `server.test` case) still expect avatars on local disk. Dates and categories (the core features) have **no tests at all**.
9. **No error-handling middleware.** Multer errors (wrong type, file too large) fall through to Express's default HTML 500.
10. **`GET /api/users` without `size`/`page`** → `NaN` skip/limit.
11. **Client fetches everything and filters in the browser** (`size=500` in DateIdeas/Souvenirs, `size=100` on Home). Home stats are wrong past 100 dates. The server supports pagination/filters but the client doesn't use them.

### 🟡 Medium — hygiene & maintenance

12. **Outdated, vulnerable dependencies** (≈166 advisories). Mixed exact/caret version pins.
13. **No CI.** Client has no `build` / `typecheck` / `lint` scripts. The Husky pre-commit only formats, and isn't wired (no root `package.json`; root `package-lock.json` is empty).
14. **Weak sessions.** 30-day JWT in `localStorage`, not revocable; logout is a no-op server-side; the socket trusts a `userId` from the query string.
15. **No brute-force protection.** No rate limiting, no `helmet`; login reveals whether a user exists (`no_such_user` vs `invalid_credentials`).
16. **Stale docs.** README references a `dates.json` that isn't in the repo; no `server/.env.example`; Firebase env vars undocumented; client example uses port 3000 while README says 5000.
17. **Boilerplate leftovers.** `author: villett` in both `package.json`; `@types/*`, `vitest`, `sinon`, `supertest` in server `dependencies`; `console.log` request logging; tests leave a stray `hello-world.png`.

## Plan

_Status on 2026-12-25: phases 0 to 3 are done, except the redeployment. The sections above describe the project as it was at audit time._

Still open, outside the phases below:

- Changing an email address does not verify the new one, and Google sign-in finds the account by email.
- Deleting an account leaves its dates, categories and date images behind.
- The Husky pre-commit hook is still not wired (issue 13); the CI covers type-check, lint and tests.

### Phase 0 — Working baseline (~½ day)

- [x] Fix the `isMobile` type error; add `build`, `typecheck`, `lint` scripts to the client.
- [x] Add `server/.env.example` (incl. `FIREBASE_*`), fix README ports, replace the missing `dates.json` with a seed script.
- [x] Make storage pluggable: local/no-op backend when Firebase isn't configured, so registration works locally (issue 7).
- [x] Run tests on `mongodb-memory-server` so they don't need a real `MONG_URI_TEST`.

### Phase 1 — Close the security holes (~1–2 days) — **required before any redeploy**

- [x] Google auth: client sends `await user.getIdToken()`; server calls `admin.auth().verifyIdToken()` and uses the verified email/picture. Same for Google registration.
- [x] Add a `requireSelfOrAdmin` middleware on `PUT /users/:id`, `PUT /users/:id/password`, `POST /uploads/avatar/:id`.
- [x] Replace every `...req.body` with explicit field whitelists (users: `name`, `forename`, `email`, `username`; dates: `title`, `notes`, `category`). Add server-side `zod` validation.
- [x] Categories: add `userId`, scope every query by it; defaults become per-user seeds (or read-only globals); block edits to defaults.
- [x] Drop SVG avatars; re-encode uploads with `sharp`; exact filename match in `deleteDateImage` instead of `includes`.
- [x] `helmet`, rate limiting on `/api/auth/*`, a single generic login error, JWT verification on the socket handshake.

### Phase 2 — Correctness & tests (~1–2 days)

- [x] Global error middleware (covers Multer errors).
- [x] Sane pagination defaults; server-side search; an aggregate stats endpoint for Home.
- [x] Rewrite the 12 failing tests by mocking `firebaseConfig`; add `dates` and `categories` suites including ownership/isolation between users.

### Phase 3 — Maintenance & redeploy (~1 day)

- [x] `pnpm update` + audit fixes (one moderate advisory left, in `uuid`, pulled in by `firebase-admin`); move dev-only packages to `devDependencies`; approve `sharp` build scripts.
- [x] GitHub Actions: install → typecheck → lint → test (both apps) → build client.
- [x] Route-level code splitting (`React.lazy`) to break up the 720 kB bundle.
- [ ] **Redeploy, with the config committed to the repo** (Dockerfile or platform config) and every required env var documented. Check MongoDB Atlas cluster and Firebase service account are still alive; rotate `SECRET_ACCESS_TOKEN` and the Firebase key.
- [ ] Optional: JWT in an httpOnly cookie with short expiry + refresh token.

### Phase 4 — Features

Resume from `ideas.md` (partner invitation, PDF export, "On this day"…). Partner invitation depends on the per-user category work from Phase 1.
