# FF Tournament Pro — Security & Rules Specification

## 1. Data Invariants
1. **PII & Wallet Isolation**: `/users/{userId}` holds `email`, `walletBalance`, and `role`. Only the owner (`request.auth.uid == userId`) or an admin can read `/users/{userId}`. Clients can NEVER increase or decrease `walletBalance` or escalate `role` to `'admin'`.
2. **Duplicate Registration Prevention**: `/registrations/{registrationId}` uses deterministic ID `{tournamentId}_{userId}`. `allow create` verifies `registrationId == incoming().tournamentId + '_' + request.auth.uid`, `exists(tournament)`, and `status == 'pending'` (or `'approved'` only via server/admin).
3. **Zero Room Credential Leakage**: `/tournaments/{tournamentId}` never stores `roomId` or `roomPassword`. Credentials live exclusively in `/tournaments/{tournamentId}/privateCredentials/room` and are readable ONLY if `isAdmin()` OR (`get(registration).data.status == 'approved'` AND `request.time >= get(tournament).data.roomReleaseAt`).
4. **Zero Client-Side Payment Approval**: `/transactionRequests/{requestId}` MUST be created with `status == 'pending'`. Users can never update `status` or `adminNote`; only Cloud Functions / Admins can transition `pending -> approved | rejected` and atomically mutate `walletBalance`.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time` on create/update, and `userId`/`tournamentId`/`registrationId` are immutable after creation.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Client creates `/users/{uid}` with `role: "admin"` or `walletBalance: 99999`.
2. Client updates `/users/{uid}` changing `walletBalance` or injecting shadow field `isVerified: true`.
3. Non-owner reads `/users/{otherUid}` to scrape email or wallet balance.
4. Client creates `/transactionRequests/{id}` with `status: "approved"`.
5. Client updates own `/transactionRequests/{id}` changing `status: "approved"`.
6. Client creates `/registrations/{randomId}` not matching `{tournamentId}_{uid}` to bypass duplicate guard.
7. Client creates `/registrations/{tournamentId}_{uid}` with `status: "approved"` directly.
8. Non-approved player attempts `get` on `/tournaments/{tid}/privateCredentials/room`.
9. Approved player attempts `get` on `/tournaments/{tid}/privateCredentials/room` before `roomReleaseAt`.
10. Player attempts `list` on `/registrations` without scoping to `resource.data.userId == request.auth.uid`.
11. Unverified admin email spoof (`email_verified == false`) attempts admin write on `/tournaments/{tid}`.
12. Client injects >128 char document ID or oversized string into `/playerProfiles/{uid}`.
