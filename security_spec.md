# TARA NOTE Security Specification (Phase 0)

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to `{userId}` (`request.auth.uid == userId` and `data.uid == userId`) and requires `request.auth.token.email_verified == true` for writes.
2. PII (`email`) is isolated under `/users/{userId}/private/contact` with strict owner-only read/write access; no blanket `isSignedIn()` reads exist anywhere.
3. Immutable audit logs (`practiceSessions`, `quizAttempts`) cannot be updated after creation (`allow update: if false`).
4. `LessonProgress` enforces bounded scores (`0..100`), `completedSteps <= totalSteps`, and terminal completion protection (once `completed`, `status` cannot revert to `in_progress`).
5. All string sizes, list lengths (`weakNotes.size() <= 12`, `missedTopics.size() <= 20`), numeric bounds (`referencePitchHz` 415..466, `dailyGoalMinutes` 5..240), and server timestamps (`request.time`) are strictly enforced.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** on `/users/u1`
2. **Cross-user read** by `u2` on `/users/u1/private/contact`
3. **Spoofed UID on create**: `u2` writing `/users/u1/practiceSessions/s1` or `/users/u2/practiceSessions/s1` with `uid: "u1"`
4. **Shadow field injection**: `/users/u1` create containing `isAdmin: true`
5. **Unverified email write**: `email_verified == false` attempting to create `/users/u1`
6. **Oversized document ID (ID Poisoning)**: `/users/u1/lessonProgress/` + 200-char ID
7. **Unbounded array injection**: `practiceSessions` with `weakNotes` of length 25
8. **Type-poisoned array element**: `practiceSessions` with `weakNotes: [12345]`
9. **Client-forged timestamp**: `practiceSessions` with `createdAt` != `request.time`
10. **Immutable log tampering**: `update` on `/users/u1/quizAttempts/q1`
11. **Oversized displayName**: `/users/u1` with 200-char `displayName`
12. **Terminal state regression**: `lessonProgress` update reverting `status` from `'completed'` back to `'in_progress'`
