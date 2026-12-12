# SeaHomeNet Audit Report

## Summary

SeaHomeNet's backend and frontend authentication flows were audited and repaired.
The remaining real-email, production deployment, and production-database checks require
authorized external credentials and are reported as BLOCKED.

## Requirement Status

| Area | Status | Evidence |
|---|---|---|
| Backend TypeScript build | PASS | `npm run build` completed successfully |
| Backend automated tests | PASS | 2 suites, 10 tests passed |
| Frontend production build | PASS | React production build completed successfully |
| Frontend automated tests | PASS | 2 suites, 7 tests passed |
| Local database health | PASS | `/api/health` returned `readyState: 1` |
| Protected API rejects invalid JWT | PASS | `/api/users/profile` returned HTTP 401 |
| Refresh endpoint rejects invalid token | PASS | `/api/auth/refresh` returned HTTP 401 |
| JWT session persistence | PASS | AuthSession and TokenBlacklist models added |
| Access token session validation | PASS | Middleware checks JWT jti/sid, blacklist, session, user, role, and tokenVersion |
| Refresh token rotation | PASS | Refresh hashes are rotated atomically |
| Logout revocation | PASS | Logout endpoint revokes the current session and blacklists the access jti |
| Logout-all revocation | PASS | Logout-all endpoint revokes sessions and increments user tokenVersion |
| OTP storage | PASS | OTP values are bcrypt-hashed |
| OTP replay protection | PASS | Successful verification clears the OTP; wrong/expired codes are rejected |
| Password reset storage | PASS | Reset tokens are SHA-256 hashed and reset consumes all sessions |
| Credential examples | PASS | MongoDB, Gmail, Google OAuth, and JWT examples contain placeholders |
| Legacy debug/test auth endpoints | PASS | Removed from auth routes |
| Non-breaking dependency updates | PASS | Backend and frontend lockfiles updated; builds and tests rerun successfully |
| Remaining dependency advisories | BLOCKED | Non-breaking audit fixes leave critical/breaking-major advisories requiring framework upgrades |
| Real Gmail delivery | BLOCKED | No authorized real-email send was performed |
| Valid-token logout/refresh database replay | BLOCKED | No isolated test account or production credentials were created |
| Production deployment | NOT APPLICABLE | No deployment or protected-branch push was authorized |
| Real customer database mutation | NOT APPLICABLE | No production or customer data was modified |

## Security Decisions

- Production startup now fails when `JWT_SECRET` is missing or placeholder.
- Production startup now fails without a remote MongoDB/Azure Cosmos Mongo URI.
- Access tokens use a 15-minute lifetime and refresh tokens use a 7-day lifetime.
- Refresh tokens are never stored raw; only a SHA-256 hash is persisted.
- OTP values are never returned by auth APIs or logged in server output.
- Password reset revokes all active sessions and increments `tokenVersion`.
