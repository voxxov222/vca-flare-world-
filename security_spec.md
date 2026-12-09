# VCA Genesis Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Tenant Isolation**: A user can only read, list, create, or update documents under `/users/{userId}` and `/users/{userId}/workspaces/{workspaceId}` when `request.auth.uid == userId` and `email_verified == true`.
2. **Identity Integrity**: Every document's `uid` or `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
3. **Temporal Integrity**: `createdAt == request.time` on create and immutable on update; `updatedAt == request.time` on create and update.
4. **Admin Escalation Prevention**: Users cannot write to `/admins/{uid}` or inject admin/verification role fields via client SDKs.
5. **Marketplace Ownership**: Users can read public marketplace listings, but can only create/update/delete listings where `ownerId == request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1/workspaces/default`.
2. Authenticated user `u2` attempting `get` on `/users/u1/workspaces/default`.
3. Authenticated user `u1` with `email_verified: false` attempting to create `/users/u1`.
4. User `u1` attempting to create `/users/u1` with `uid: "u2"` (Identity Spoofing).
5. User `u1` attempting to inject ghost field `isAdmin: true` into `/users/u1` (Shadow Update).
6. User `u1` attempting to write directly to `/admins/u1` (Privilege Escalation).
7. User `u1` injecting a 200KB string into `displayName` or `title` (Resource Poisoning).
8. User `u1` injecting an invalid path ID `../admin` or 500-char ID (ID Poisoning).
9. User `u1` spoofing `createdAt` to a past timestamp on create (Temporal Forgery).
10. User `u1` mutating `createdAt` or `ownerId` during update (Immortal Field Mutation).
11. User `u2` attempting to update or delete `u1`'s `/marketplaceListings/{id}`.
12. Unscoped `list` attempt on `/users` by non-admin user `u1`.
