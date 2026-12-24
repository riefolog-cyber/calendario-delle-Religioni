# Firestore Security Specification — EduReligioni

## 1. Data Invariants
1. **Strict Private Ownership:** A teacher's progress document (`/teachers/{userId}`) and lesson notes (`/teachers/{userId}/notes/{dateKey}`) are strictly private and readable/writable only by the authenticated owner (`request.auth.uid == userId`).
2. **Email Verification Gate:** All client writes require `request.auth.token.email_verified == true`.
3. **Master Gate Parent Integrity:** Every lesson note in `/teachers/{userId}/notes/{dateKey}` requires its parent `/teachers/{userId}` document to exist and belong to `request.auth.uid`.
4. **Temporal & Immutability Integrity:** `createdAt` and `updatedAt` must equal `request.time` on creation; `ownerId`, `dateKey`, and `createdAt` are immutable on update; `updatedAt` must equal `request.time` on update.
5. **Bounded Sizes & Valid Ranges:** `exploredDates <= 500`, `completedQuizKeys <= 600`, `quizCorrect <= quizAnswered <= 10000`, `text` between `1` and `4000` chars, `dateKey` strictly matching `2026–2035` ISO dates (`YYYY-MM-DD`).
6. **Zero PII in Firestore:** Teacher email/name/avatar remain in Firebase Auth memory only and are never persisted into Firestore documents.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read:** `GET /teachers/uidA` with `auth = null`.
2. **Cross-user read:** `GET /teachers/uidA` signed in as `uidB`.
3. **Collection scraping:** `LIST /teachers` signed in as `uidA` (disabled; teachers read only their own doc by ID).
4. **Unverified email write:** `CREATE /teachers/uidA` with `email_verified: false`.
5. **Identity spoofing:** `CREATE /teachers/uidA` as `uidA` with `ownerId: "uidB"`.
6. **Shadow field injection:** `CREATE /teachers/uidA` with extra field `isAdmin: true`.
7. **Timestamp forgery:** `CREATE /teachers/uidA` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Score inflation:** `UPDATE /teachers/uidA` with `quizAnswered: 2, quizCorrect: 99`.
9. **Array overflow / resource exhaustion:** `UPDATE /teachers/uidA` with `exploredDates` containing `501` entries or wrong element type `[123]`.
10. **Immutable field tampering:** `UPDATE /teachers/uidA/notes/2027-12-25` modifying `ownerId` or `createdAt` or `dateKey`.
11. **Oversized note payload:** `CREATE /teachers/uidA/notes/2027-12-25` with `text.length === 4001` or empty `""`.
12. **Path / ID poisoning & orphaned note:** `CREATE /teachers/uidA/notes/2099-99-99` or creating a note before parent `/teachers/uidA` exists.
