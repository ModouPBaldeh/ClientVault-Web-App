/**
 * ClientVault Firestore Security Rules — Dirty Dozen Adversarial Specification Test Suite
 *
 * Designed to run against the Firebase Local Emulator Suite using @firebase/rules-unit-testing.
 * Verifies all 12 adversarial payloads from security_spec.md return PERMISSION_DENIED.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read of User File',
    path: 'users/alice_uid/files/file_001',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Account Profile Write',
    path: 'users/alice_uid',
    operation: 'create',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: false },
    payload: {
      uid: 'alice_uid',
      displayName: 'Alice Studio',
      email: 'alice@example.com',
      companyName: 'Alice Design',
      accountType: 'freelancer',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-Tenant PII Read',
    path: 'users/alice_uid',
    operation: 'get',
    auth: { uid: 'bob_uid', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'User Directory Enumeration (list /users)',
    path: 'users',
    operation: 'list',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-Tenant File List Scraping',
    path: 'users/alice_uid/files',
    operation: 'list',
    auth: { uid: 'bob_uid', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Identity Spoofing on File Create (ownerId mismatch)',
    path: 'users/alice_uid/files/file_spoof',
    operation: 'create',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      ownerId: 'bob_uid',
      name: 'invoice.pdf',
      size: 1024,
      mimeType: 'application/pdf',
      folder: 'Invoices',
      notes: '',
      chunkCount: 1,
      status: 'uploading',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow / Ghost Field Injection (isAdmin: true)',
    path: 'users/alice_uid',
    operation: 'create',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      uid: 'alice_uid',
      displayName: 'Alice Studio',
      email: 'alice@example.com',
      companyName: '',
      accountType: 'freelancer',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned File Create Without Parent User Document',
    path: 'users/ghost_uid/files/file_orphan',
    operation: 'create',
    auth: { uid: 'ghost_uid', email: 'ghost@example.com', email_verified: true },
    payload: {
      ownerId: 'ghost_uid',
      name: 'orphan.png',
      size: 2048,
      mimeType: 'image/png',
      folder: 'General',
      notes: '',
      chunkCount: 1,
      status: 'uploading',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Spoofing (Non-Server Time)',
    path: 'users/alice_uid/files/file_backdate',
    operation: 'create',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      ownerId: 'alice_uid',
      name: 'contract.pdf',
      size: 4096,
      mimeType: 'application/pdf',
      folder: 'Contracts',
      notes: '',
      chunkCount: 1,
      status: 'uploading',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Path Variable ID Poisoning (Invalid Characters)',
    path: 'users/alice_uid/files/bad$id..injection',
    operation: 'create',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      ownerId: 'alice_uid',
      name: 'logo.svg',
      size: 512,
      mimeType: 'image/svg+xml',
      folder: 'Design Assets',
      notes: '',
      chunkCount: 1,
      status: 'uploading',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal State Reversion (ready -> uploading) & Immutable Size Tampering',
    path: 'users/alice_uid/files/file_ready',
    operation: 'update',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      status: 'uploading',
      size: 999999999,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Chunk Overwrite & Post-Ready Chunk Injection',
    path: 'users/alice_uid/files/file_ready/chunks/chunk_0',
    operation: 'update',
    auth: { uid: 'alice_uid', email: 'alice@example.com', email_verified: true },
    payload: {
      data: 'tampered_base64_payload',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Non-Admin Cross-Tenant Account Deletion Attempt',
    path: 'users/alice_uid',
    operation: 'delete',
    auth: { uid: 'bob_uid', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Non-Admin Attempting to Revoke Another User or Unban Self',
    path: 'revokedUsers/alice_uid',
    operation: 'create',
    auth: { uid: 'bob_uid', email: 'bob@example.com', email_verified: true },
    payload: {
      uid: 'alice_uid',
      email: 'alice@example.com',
      reason: 'Unauthorized spoof',
      revokedBy: 'bob_uid',
    },
    expected: 'PERMISSION_DENIED',
  },
];

