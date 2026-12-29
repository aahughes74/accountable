# Independent Review: `multi-user` vs `main`

Reviewed branch `multi-user` (`731d6f65568036086be8cf27e650e7267234e728`) against `main` (`84c6769986fba1f2ce0d93340ea8da695b9314a3`) using `docs/REVIEW.md`. Style items are omitted as requested.

## Scope & Limitations

- Inspected `git diff --stat main...HEAD` (109 files changed, +4,275 / -766 lines) and read the implementation, migrations, config/scripts, tests, `docs/STANDARDS.md`, `docs/spec.md`, `docs/changes/multi-user/intent.md`, `docs/changes/multi-user/plan.md`, and the relevant files in `docs/specs/`.
- `course/instructions/week1day5.md` has an unrelated unstaged modification in the working tree (left untouched).
- `npm run check` was not run as part of this read-only review.

## Pass Summary

- **Bugs:** No merge-blocking breakage found in the happy paths. Edge-case error-handling issues found in `backend/accountable/auth.py` (JWKS failure classification), `frontend/src/lib/auth.ts` (`endSession` throwing), and `frontend/src/components/UserMenu.tsx` (`/api/me` error state).
- **Security:** Token validation enforces `ES256`/`RS256`, `iss`, `aud`, `exp`, and `sub`; `app_metadata` (not `user_metadata`) is used for `full_name`; request schemas use `extra="forbid"` so clients cannot set `created_by`/`updated_by`; `TrustedHostMiddleware` restricts allowed hosts; the built app disables OpenAPI/docs routes; Postgres migrations enable RLS on all 8 tables in `public` (`alembic_version`, `app_meta`, `organizations`, `contacts`, `deals`, `activities`, `stage_changes`, `people`). Minor claim-validation hardening noted below.
- **Matches the spec and `plan.md`:** Sign-in, search, user menu, theme (`Light`/`Dark`/`System`), authorship (`A6`–`A10`), `npm start`/`render.yaml`, and stand-in test isolation match `docs/changes/multi-user/intent.md`, `plan.md`, and `docs/specs/`.
- **Described in the spec:** No unspec'd user-facing behavior found.
- **Spec kept up to date:** Small staleness gaps noted below (`docs/specs/architecture.md` and `pyproject.toml`).
- **Standards (`docs/STANDARDS.md`):** SQLAlchemy Core is used throughout with raw SQL only for `ENABLE ROW LEVEL SECURITY` in migrations; Pydantic validates inputs/outputs; `npm run dev`, `npm run seed`, and tests ignore `DATABASE_URL`.

## Important

None.

## Other Findings (non-style)

1. **JWKS fetch errors other than connection errors can sign users out (`A5`)**
   - **Where:** `backend/accountable/auth.py` (lines 48–52) and `frontend/src/api.ts` (line 20)
   - **What:** `_sign_in` returns `503` only for `jwt.PyJWKClientConnectionError`. Any other `jwt.PyJWKClientError` (for example, a proxy or upstream error page returning non-JSON with HTTP 200, or a key rotation mismatch while keys are cached) falls into `except jwt.PyJWTError:` and returns `401`. In `frontend/src/api.ts`, a `401` calls `endSession(token)` and signs the user out, violating A5 ("If it can't fetch the keys that check the token, the request fails without signing the person out.").
   - **Suggestion:** Catch `jwt.PyJWKClientError` (or distinguish invalid-response/fetch errors from unknown `kid` with a single cache bypass) so transient JWKS failures return `503`.

2. **`endSession` can mask a `401` error if `getSession()` fails**
   - **Where:** `frontend/src/lib/auth.ts` (lines 53–55) and `frontend/src/api.ts` (line 20)
   - **What:** `endSession(refused)` awaits `accessToken()` without a `try/catch`. If token refresh fails at the exact moment an API request returns `401`, `request()` rejects with the Supabase refresh error instead of throwing `ApiError(401)`.
   - **Suggestion:** Guard `accessToken()` inside `endSession` (or call `endSession` best-effort) so `request()` still throws `ApiError(401)`.

3. **User menu shows no initials or error state if `/api/me` fails (`A11`)**
   - **Where:** `frontend/src/components/UserMenu.tsx` (lines 26–50)
   - **What:** `UserMenu` reads only `data: me` from `useQuery`. If `GET /api/me` fails (e.g., transient `503`), the circular trigger button renders empty and the menu omits the user's name and email with no message or retry.
   - **Suggestion:** Handle `isError` with a brief fallback label/message and optional retry action inside the menu.

4. **Minor token claim hardening**
   - **Where:** `backend/accountable/auth.py` (lines 32 and 55)
   - **What:** `options={"require": ["exp", "iss", "aud", "sub"]}` checks that `sub` is present, not that it is a non-empty string. Line 55 uses `str(metadata.get("full_name") or "").strip() or None`, which would stringify non-string values (e.g., numbers or dicts) rather than ignoring them.
   - **Suggestion:** Check `isinstance(sub, str) and sub.strip()` and check `isinstance(raw_name, str)` before stripping.

5. **Minor doc/metadata staleness**
   - **Where:** `docs/specs/architecture.md` (line 9) and `pyproject.toml` (line 4)
   - **What:**
     - `docs/specs/architecture.md` describes `scripts/` as only `setup check that runs before dev, seed and test`, omitting `start.mjs`, `dev-test.mjs`, `check.mjs`, `gitleaks.mjs`, and `hooks/`.
     - `pyproject.toml` still has `description = "A sales CRM for one person"`.
