export type AccountType = 'freelancer' | 'client';
export type VaultFileStatus = 'uploading' | 'ready';

export const ADMIN_UID = 'KSNPzKFNJHV7v2qwbHKM3JGMBDg1' as const;

export function isAdminUid(uid: string | null | undefined): boolean {
  return uid === ADMIN_UID;
}

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VAULT_LIMITS = {
  MAX_FILE_SIZE_BYTES: 15728640, // 15 MB per file
  MAX_VAULT_STORAGE_BYTES: 104857600, // 100 MB total vault guidance
  CHUNK_RAW_BYTES: 450000, // ~600 KB base64 per chunk (< 700,000 char rule cap)
  MAX_CHUNKS: 40,
  MAX_FILENAME_LENGTH: 255,
  MAX_FOLDER_LENGTH: 64,
  MAX_NOTES_LENGTH: 500,
  MAX_MIME_LENGTH: 128,
  MAX_DISPLAY_NAME_LENGTH: 100,
  MAX_COMPANY_NAME_LENGTH: 120,
  MAX_REVOCATION_REASON_LENGTH: 300,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export const DEFAULT_FOLDERS = [
  'General',
  'Design Assets',
  'Brand Guidelines',
  'Contracts',
  'Invoices',
] as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  companyName: string;
  accountType: AccountType;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AdminUserSummary extends UserProfile {
  fileCount: number;
}

export interface RevokedUserInfo {
  uid: string;
  email: string;
  reason: string;
  revokedAt: Date | null;
}

export interface VaultFolder {
  id: string;
  ownerId: string;
  name: string;
  createdAt: Date | null;
}

export interface VaultFile {
  id: string;
  ownerId: string;
  name: string;
  size: number;
  mimeType: string;
  folder: string;
  notes: string;
  chunkCount: number;
  status: VaultFileStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UploadTask {
  tempId: string;
  fileName: string;
  fileSize: number;
  folder: string;
  progress: number; // 0..100
  status: 'uploading' | 'done' | 'error';
  errorMessage?: string;
}

export type SortField = 'name' | 'size' | 'createdAt';
export type SortDirection = 'asc' | 'desc';
