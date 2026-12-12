# SeaHomeNet Full-Stack Audit and Authentication Repair Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Audit and repair the SeaHomeNet frontend and backend, with secure registration, OTP, JWT sessions, logout, refresh/reset flows, persistence, and end-to-end verification.

**Architecture:** Preserve the existing React 18 frontend and Express/TypeScript/Mongoose backend split. Add MongoDB-backed auth session and token blacklist models, centralize auth-token validation in backend middleware, and replace frontend-only logout assumptions with backend logout calls while retaining one access/refresh pattern.

**Tech Stack:** React 18, TypeScript, Axios/fetch, Express 4, Mongoose 8, JWT, bcrypt, Nodemailer, MongoDB/Azure Cosmos Mongo API, Jest.

**Spec:** `/Users/vishanchathuranga/Library/Application Support/Code/agentSessionData/90124e52-c7c8-4218-b91e-700470e32708/attachments/a0afcf5d-60bf-4e8d-a31d-28b288f1cb8b/Pasted text #1.txt`

## Global Constraints

- Preserve the frontend/backend separation.
- Never store raw passwords, OTP codes, or refresh tokens; hash sensitive values where stored.
- Every protected API must reject invalid, expired, revoked, session-missing, account-disabled, and token-version-mismatched JWTs.
- Logout and password reset must revoke existing access and refresh state.
- Do not send unauthorized real customer emails or perform destructive database operations.
- Never expose credentials, JWT secrets, database credentials, or OTP values in responses in production.
- Verify database persistence and API behavior with real or isolated test data only.

## Review Focus

- Revoked token reuse across protected APIs: auth middleware must return 401 for a blacklisted or inactive session.
- Refresh-token reuse after rotation/logout: the old hash must fail atomically.
- Wrong-role and cross-user resource access: authorization and ownership checks must reject them.
- OTP replay and expiry: successful and expired codes must not remain usable.
- Password reset reuse and session revocation: a reset token must be consumed and all sessions invalidated.
- Credential leakage: `.env`, API responses, and debug endpoints must not expose secrets or OTP values.

---

### Task 1: Establish backend test and auth persistence baseline

**Files:**
- Create: `src/models/auth-session.model.ts`
- Create: `src/models/token-blacklist.model.ts`
- Modify: `src/models/user.model.ts`
- Modify: `package.json`
- Test: `src/test/auth-security.test.ts`

**Interfaces:**
- Produces `IAuthSession`, `ITokenBlacklist`
- Adds `tokenVersion: number` to `IUser`
- Tests JWT access with `jti`, session ID, blacklist, and user token version

- [ ] **Step 1: Write failing tests for auth session and blacklist behavior.**
  Assert rejected/missing session, matching active session, blacklist match, and token-version mismatch are distinct outcomes.
- [ ] **Step 2: Run `npm test -- --runInBand src/test/auth-security.test.ts` and confirm it fails.**
- [ ] **Step 3: Add Mongoose models and `tokenVersion` default/increment support.**
- [ ] **Step 4: Run the targeted test and confirm PASS.**
- [ ] **Step 5: Commit the task with `git add` and `git commit -m "feat: add auth session persistence"`**.

### Task 2: Repair JWT guard and login/logout/session endpoints

**Files:**
- Modify: `src/middleware/auth.ts`
- Modify: `src/controllers/auth.controller.ts`
- Modify: `src/routes/auth.routes.ts`
- Test: `src/test/auth-security.test.ts`

**Interfaces:**
- Login produces access token plus refresh token and persists session metadata.
- Logout consumes access token and revokes only the current session; logout-all revokes all user sessions.
- Refresh rotates refresh-token hashes atomically.

- [ ] **Step 1: Add failing tests for revoked access, logout, logout-all, refresh reuse, and refresh rotation.**
- [ ] **Step 2: Run targeted tests and confirm RED.**
- [ ] **Step 3: Implement session-aware auth middleware and auth controller changes.**
- [ ] **Step 4: Add `/api/auth/refresh`, `/api/auth/logout-all`, and protect logout with auth middleware.**
- [ ] **Step 5: Run targeted tests and confirm PASS.**
- [ ] **Step 6: Commit with `git add` and `git commit -m "feat: implement secure jwt sessions"`**.

### Task 3: Secure registration, OTP, password reset, and email handling

**Files:**
- Modify: `src/controllers/auth.controller.ts`
- Modify: `src/models/user.model.ts`
- Modify: `src/routes/auth.routes.ts`
- Create: `src/services/email.service.ts`
- Test: `src/test/auth-security.test.ts`

**Interfaces:**
- OTPs are bcrypt-hashed in MongoDB and atomically consumed.
- Reset tokens are hashed or random opaque values, never stored raw.
- Password reset increments `tokenVersion` and revokes all sessions.

- [ ] **Step 1: Add failing tests for wrong/expired/replayed OTP and reset token reuse.**
- [ ] **Step 2: Run targeted tests and confirm RED.**
- [ ] **Step 3: Implement hashed OTP/reset state, atomic verification, and centralized Nodemailer service.**
- [ ] **Step 4: Remove OTP/debug token leakage in production and remove fake debug endpoints or gate them as non-production.**
- [ ] **Step 5: Run targeted tests and confirm PASS.**
- [ ] **Step 6: Commit with `git add` and `git commit -m "fix: secure otp and password reset"`**.

### Task 4: Wire frontend auth state and logout securely

**Files:**
- Modify: `src/contexts/AuthContext.tsx`
- Modify: `src/utils/authUtils.ts`
- Modify: `src/config/environment.ts`
- Modify: `src/services/authService.ts`
- Test: `src/contexts/AuthContext.test.tsx`

**Interfaces:**
- Access token and refresh token are stored only in short-lived secure browser storage/cookies appropriate to the existing app.
- `logout()` calls `/api/auth/logout` before clearing state.
- Refresh is handled through the backend refresh endpoint.

- [ ] **Step 1: Add failing UI auth tests for backend logout call, state clearing, and redirect.**
- [ ] **Step 2: Run the targeted Jest test and confirm RED.**
- [ ] **Step 3: Implement frontend auth refresh/logout integration and remove debug OTP exposure.**
- [ ] **Step 4: Run targeted Jest test and confirm PASS.**
- [ ] **Step 5: Commit the frontend changes with `git add` and `git commit -m "fix: connect frontend logout to backend revocation"`**.

### Task 5: Audit API authorization and ownership

**Files:**
- Modify relevant `src/routes/*.routes.ts`
- Modify relevant `src/controllers/*.controller.ts`
- Test: `src/test/authorization.test.ts`

**Interfaces:**
- Protected routes use `authMiddleware` plus `requireRole`.
- Mutating controllers verify the authenticated owner or authorized role before update/delete.

- [ ] **Step 1: Inventory all protected routes and add failing tests for admin, agent, user, and cross-user access.**
- [ ] **Step 2: Run targeted tests and confirm RED.**
- [ ] **Step 3: Patch missing guards and ownership checks without changing public routes.**
- [ ] **Step 4: Run targeted tests and confirm PASS.**
- [ ] **Step 5: Commit with `git add` and `git commit -m "fix: enforce api authorization"`**.

### Task 6: Secret cleanup and environment/devops hardening

**Files:**
- Modify backend `.env.example`
- Modify frontend `.env.example`
- Modify `src/config/environment.config.ts`
- Test: `scripts/verify-no-creds.js`

**Interfaces:**
- Production fails closed for missing JWT secret and missing remote database configuration.
- Example env files contain placeholders only.

- [ ] **Step 1: Add/extend a secret scan test that fails on real credential patterns and OTP exposure.**
- [ ] **Step 2: Run the scan and confirm RED.**
- [ ] **Step 3: Remove real credentials from example files and rotate/replace already exposed credentials where operationally available.**
- [ ] **Step 4: Run scan and confirm PASS.**
- [ ] **Step 5: Commit with `git add` and `git commit -m "security: remove exposed credentials"`**.

### Task 7: Build, test, and persistence verification

**Files:**
- Add backend integration tests
- Add frontend targeted tests
- Modify package scripts as needed

- [ ] **Step 1: Run backend TypeScript build and frontend production build.**
- [ ] **Step 2: Run backend test suite and frontend Jest suite.**
- [ ] **Step 3: Start local backend and frontend only against explicitly configured isolated database.**
- [ ] **Step 4: Exercise registration, OTP verify, login, protected API, logout, refresh reuse, reset, and database persistence.**
- [ ] **Step 5: Record PASS/BLOCKED/FAIL evidence and fix discovered blockers.**
- [ ] **Step 6: Commit test and documentation changes.**

### Task 8: Documentation and final acceptance ledger

**Files:**
- Create or modify `README.md`, backend auth docs, API inventory, and environment setup docs.
- Create: `AUDIT_REPORT.md`

- [ ] **Step 1: Document auth/session/OTP/reset behavior and environment variables.**
- [ ] **Step 2: Add endpoint inventory and test evidence with PASS/BLOCKED/FAIL statuses.**
- [ ] **Step 3: Run final builds/tests.**
- [ ] **Step 4: Perform a whole-branch review of both repositories and record findings.**
- [ ] **Step 5: Commit documentation and report with `git add` and `git commit -m "docs: add auth audit report"`**.
