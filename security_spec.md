# ClientVault Security Specification

## 1. Data & Storage Invariants

1. **Strict Single-Tenant Ownership for Regular Users**: Every user profile (`/users/{userId}`), custom folder (`/users/{userId}/folders/{folderId}`), file metadata record (`/users/{userId}/files/{fileId}`), and binary chunk (`/users/{userId}/files/{fileId}/chunks/{chunkId}`) is strictly isolated to the authenticated owner whose `request.auth.uid == userId`.
2. **Scoped Admin Moderation & Compliance Access**: Only the explicitly authorized admin UID (`KSNPzKFNJHV7v2qwbHKM3JGMBDg1`, validated cryptographically via `request.auth.uid`) has:
   - Read (`get`, `list`) access across `/users`, `/users/{userId}/folders`, `/users/{userId}/files`, `/users/{userId}/files/{fileId}/chunks`, and `/revokedUsers`.
   - Delete (`delete`) access on any non-admin user's `/users/{userId}` profile, folders, files, and file chunks.
   - Create/Delete access on `/revokedUsers/{userId}` to revoke non-compliant accounts and block profile recreation.
   - Non-admin users cannot read, list, create, update, or delete any other user's records or any `/revokedUsers` entries (except `get` on their own `/revokedUsers/{uid}` to display removal status).
3. **Revocation Enforcement**: Once an admin creates `/revokedUsers/{userId}` and deletes `/users/{userId}`, `isNotRevoked(userId)` blocks that UID from recreating or updating `/users/{userId}`, and the Master Gate (`exists(/users/{userId})`) blocks all subcollection mutations.
4. **Master Gate Relational Integrity**:
   - A `VaultFolder` or `VaultFile` cannot be created, updated, or deleted by a regular owner unless its parent `/users/{userId}` document exists.
   - A `FileChunk` cannot be created unless its parent `VaultFile` belongs to `request.auth.uid` and has `status == 'uploading'`.
5. **No Non-Admin User Enumeration (PII Isolation)**: `list` on `/users` and `/revokedUsers` is restricted exclusively to `isAdmin()`, and `get` on `/users/{userId}` is restricted strictly to `isOwner(userId) || isAdmin()`.
6. **Query-Enforced List Boundaries**: Every non-admin `allow list` rule evaluates `isOwner(userId) && resource.data.ownerId == request.auth.uid` without issuing `get()` or `exists()` calls inside `list`.
7. **Immutable Fields & Temporal Integrity**:
   - `uid`, `email`, `ownerId`, `fileId`, `size`, `mimeType`, `chunkCount`, and `createdAt` are immutable after creation.
   - `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `revokedAt == request.time` on revocation create.
   - Once a `VaultFile` reaches `status == 'ready'`, it cannot revert to `'uploading'`.
8. **Strict Schema & Volumetric Bounds**:
   - No ghost/shadow fields allowed (`keys().hasAll(...) && keys().hasOnly(...)` on create; `affectedKeys().hasOnly(...)` on update).
   - Every string field has an explicit `.size()` upper bound; file sizes capped at 15 MB (`15728640` bytes, up to `40` chunks of `<= 700000` base64 chars).
   - All document ID path variables satisfy `isValidId()` (`^[a-zA-Z0-9_-]+$`, `1..128` chars).
   - Map `.size()` collision avoided by always using bracket notation (`data['size']`, `incoming()['size']`, `existing()['size']`).
