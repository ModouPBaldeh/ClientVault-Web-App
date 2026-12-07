import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AccountType,
  AdminUserSummary,
  isAdminUid,
  RevokedUserInfo,
  UserProfile,
  VAULT_LIMITS,
  VaultFile,
  VaultFolder,
} from '../types';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return null;
}

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function generateValidId(prefix: string): string {
  const randomBytes = new Uint8Array(8);
  crypto.getRandomValues(randomBytes);
  const hex = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

export function inferMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return clampString(file.type, VAULT_LIMITS.MAX_MIME_LENGTH);
  }
  const ext = getFileExtension(file.name).toLowerCase();
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    txt: 'text/plain',
    md: 'text/markdown',
    csv: 'text/csv',
    json: 'application/json',
    zip: 'application/zip',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    fig: 'application/octet-stream',
    sketch: 'application/octet-stream',
    ai: 'application/postscript',
    psd: 'image/vnd.adobe.photoshop',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg',
  };
  return map[ext] || 'application/octet-stream';
}

export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toUpperCase().slice(0, 8);
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

export function formatUploadDate(date: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatUploadDateTime(date: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const blockSize = 0x4000;
  for (let i = 0; i < bytes.length; i += blockSize) {
    const slice = bytes.subarray(i, i + blockSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function ensureUserProfile(
  user: User,
  defaults?: { displayName?: string; companyName?: string; accountType?: AccountType }
): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: String(data.uid || user.uid),
      displayName: String(data.displayName || user.displayName || 'ClientVault User'),
      email: String(data.email || user.email || ''),
      companyName: String(data.companyName || ''),
      accountType: data.accountType === 'client' ? 'client' : 'freelancer',
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  }

  const email = user.email || '';
  const fallbackName = email.includes('@') ? email.split('@')[0] : 'ClientVault User';
  const displayName = clampString(
    defaults?.displayName || user.displayName || fallbackName,
    VAULT_LIMITS.MAX_DISPLAY_NAME_LENGTH
  ) || 'ClientVault User';
  const companyName = clampString(defaults?.companyName || '', VAULT_LIMITS.MAX_COMPANY_NAME_LENGTH);
  const accountType: AccountType = defaults?.accountType === 'client' ? 'client' : 'freelancer';

  try {
    await setDoc(userRef, {
      uid: user.uid,
      displayName,
      email,
      companyName,
      accountType,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Recover cleanly if a concurrent signup/mount call already created the profile doc
    try {
      const retrySnap = await getDoc(userRef);
      if (retrySnap.exists()) {
        const data = retrySnap.data();
        return {
          uid: String(data.uid || user.uid),
          displayName: String(data.displayName || displayName),
          email: String(data.email || email),
          companyName: String(data.companyName || ''),
          accountType: data.accountType === 'client' ? 'client' : 'freelancer',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      }
    } catch {
      // Fall through to structured error or admin fallback
    }

    if (isAdminUid(user.uid)) {
      return {
        uid: user.uid,
        displayName,
        email,
        companyName,
        accountType,
        createdAt: user.metadata.creationTime ? new Date(user.metadata.creationTime) : new Date(),
        updatedAt: new Date(),
      };
    }

    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    uid: user.uid,
    displayName,
    email,
    companyName,
    accountType,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; companyName: string; accountType: AccountType }
): Promise<void> {
  const userPath = `users/${uid}`;
  const displayName = clampString(updates.displayName, VAULT_LIMITS.MAX_DISPLAY_NAME_LENGTH);
  if (!displayName) {
    throw new Error('Display name cannot be empty.');
  }
  const companyName = clampString(updates.companyName, VAULT_LIMITS.MAX_COMPANY_NAME_LENGTH);
  const accountType: AccountType = updates.accountType === 'client' ? 'client' : 'freelancer';

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      companyName,
      accountType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeToUserFolders(
  uid: string,
  onFolders: (folders: VaultFolder[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const foldersPath = `users/${uid}/folders`;
  const foldersQuery = query(
    collection(db, 'users', uid, 'folders'),
    where('ownerId', '==', uid)
  );

  return onSnapshot(
    foldersQuery,
    (snapshot) => {
      const items: VaultFolder[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId || uid),
          name: String(data.name || ''),
          createdAt: toDate(data.createdAt),
        };
      });
      items.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      onFolders(items.filter((item) => item.name.length > 0));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, foldersPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createVaultFolder(
  uid: string,
  rawName: string,
  existingFolderNames: string[]
): Promise<string> {
  const name = clampString(rawName, VAULT_LIMITS.MAX_FOLDER_LENGTH);
  if (!name) {
    throw new Error('Please enter a folder name.');
  }

  const normalized = name.toLowerCase();
  const duplicate = existingFolderNames.find((f) => f.toLowerCase() === normalized);
  if (duplicate) {
    throw new Error(`A folder named "${duplicate}" already exists.`);
  }

  const folderId = generateValidId('folder');
  const folderPath = `users/${uid}/folders/${folderId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'folders', folderId), {
      ownerId: uid,
      name,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, folderPath);
  }

  return name;
}

export async function deleteVaultFolder(uid: string, folderId: string): Promise<void> {
  const folderPath = `users/${uid}/folders/${folderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'folders', folderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, folderPath);
  }
}

export function subscribeToUserFiles(
  uid: string,
  onFiles: (files: VaultFile[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const filesPath = `users/${uid}/files`;
  const filesQuery = query(collection(db, 'users', uid, 'files'), where('ownerId', '==', uid));

  return onSnapshot(
    filesQuery,
    (snapshot) => {
      const items: VaultFile[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(data.ownerId || uid),
          name: String(data.name || 'Untitled File'),
          size: typeof data.size === 'number' ? data.size : 0,
          mimeType: String(data.mimeType || 'application/octet-stream'),
          folder: String(data.folder || 'General'),
          notes: String(data.notes || ''),
          chunkCount: typeof data.chunkCount === 'number' ? data.chunkCount : 0,
          status: data.status === 'uploading' ? 'uploading' : 'ready',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => {
        const timeA = a.createdAt ? a.createdAt.getTime() : Date.now();
        const timeB = b.createdAt ? b.createdAt.getTime() : Date.now();
        return timeB - timeA;
      });
      onFiles(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, filesPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function uploadVaultFile(
  uid: string,
  file: File,
  options: { folder: string; notes: string },
  onProgress: (percent: number) => void
): Promise<string> {
  const exactSize = Number.isFinite(file.size) && file.size >= 0 ? Math.floor(file.size) : 0;
  if (exactSize > VAULT_LIMITS.MAX_FILE_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 15 MB per-file limit.`);
  }

  const sanitizedName = clampString(file.name, VAULT_LIMITS.MAX_FILENAME_LENGTH) || 'Untitled File';
  const sanitizedFolder = clampString(options.folder, VAULT_LIMITS.MAX_FOLDER_LENGTH) || 'General';
  const sanitizedNotes = clampString(options.notes, VAULT_LIMITS.MAX_NOTES_LENGTH);
  const mimeType = inferMimeType(file);

  const buffer = await file.arrayBuffer();
  const fullBytes = new Uint8Array(buffer);
  const actualByteLength = fullBytes.length;
  if (actualByteLength > VAULT_LIMITS.MAX_FILE_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 15 MB per-file limit.`);
  }
  const chunkCount = actualByteLength === 0 ? 0 : Math.ceil(actualByteLength / VAULT_LIMITS.CHUNK_RAW_BYTES);

  if (chunkCount > VAULT_LIMITS.MAX_CHUNKS) {
    throw new Error(`"${file.name}" is too large to process.`);
  }

  const fileId = generateValidId('file');
  const filePath = `users/${uid}/files/${fileId}`;
  const fileRef = doc(db, 'users', uid, 'files', fileId);

  onProgress(5);

  try {
    await setDoc(fileRef, {
      ownerId: uid,
      name: sanitizedName,
      size: exactSize,
      mimeType,
      folder: sanitizedFolder,
      notes: sanitizedNotes,
      chunkCount,
      status: chunkCount === 0 ? 'ready' : 'uploading',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, filePath);
  }

  if (chunkCount === 0) {
    onProgress(100);
    return fileId;
  }

  try {
    for (let i = 0; i < chunkCount; i++) {
      const start = i * VAULT_LIMITS.CHUNK_RAW_BYTES;
      const end = Math.min(start + VAULT_LIMITS.CHUNK_RAW_BYTES, fullBytes.length);
      const slice = fullBytes.subarray(start, end);
      const base64Data = uint8ArrayToBase64(slice);

      const chunkId = `chunk_${String(i).padStart(3, '0')}`;
      const chunkPath = `users/${uid}/files/${fileId}/chunks/${chunkId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'files', fileId, 'chunks', chunkId), {
          ownerId: uid,
          fileId,
          index: i,
          data: base64Data,
          createdAt: serverTimestamp(),
        });
      } catch (chunkErr) {
        handleFirestoreError(chunkErr, OperationType.CREATE, chunkPath);
      }

      const pct = Math.round(10 + ((i + 1) / chunkCount) * 82);
      onProgress(pct);
    }

    try {
      await updateDoc(fileRef, {
        status: 'ready',
        updatedAt: serverTimestamp(),
      });
    } catch (finalizeErr) {
      handleFirestoreError(finalizeErr, OperationType.UPDATE, filePath);
    }

    onProgress(100);
    return fileId;
  } catch (uploadErr) {
    // Clean up any partial chunks and parent document on failure
    try {
      await deleteVaultFile(uid, fileId);
    } catch {
      // Ignore cleanup errors and rethrow original upload error
    }
    throw uploadErr;
  }
}

export async function downloadVaultFileBlob(uid: string, file: VaultFile): Promise<Blob> {
  if (file.chunkCount === 0) {
    return new Blob([], { type: file.mimeType });
  }

  const chunksPath = `users/${uid}/files/${file.id}/chunks`;
  const chunksQuery = query(
    collection(db, 'users', uid, 'files', file.id, 'chunks'),
    where('ownerId', '==', uid)
  );

  let snapshot;
  try {
    snapshot = await getDocs(chunksQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }

  const chunks = snapshot.docs
    .map((d) => {
      const data = d.data();
      return {
        index: typeof data.index === 'number' ? data.index : 0,
        data: String(data.data || ''),
      };
    })
    .sort((a, b) => a.index - b.index);

  const parts: BlobPart[] = chunks.map((chunk) => {
    const bytes = base64ToUint8Array(chunk.data);
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  });
  return new Blob(parts, { type: file.mimeType });
}

export async function updateVaultFileDetails(
  uid: string,
  fileId: string,
  updates: { name: string; folder: string; notes: string }
): Promise<void> {
  const filePath = `users/${uid}/files/${fileId}`;
  const name = clampString(updates.name, VAULT_LIMITS.MAX_FILENAME_LENGTH);
  if (!name) {
    throw new Error('File name cannot be empty.');
  }
  const folder = clampString(updates.folder, VAULT_LIMITS.MAX_FOLDER_LENGTH) || 'General';
  const notes = clampString(updates.notes, VAULT_LIMITS.MAX_NOTES_LENGTH);

  try {
    await updateDoc(doc(db, 'users', uid, 'files', fileId), {
      name,
      folder,
      notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, filePath);
  }
}

export async function deleteVaultFile(uid: string, fileId: string): Promise<void> {
  const chunksPath = `users/${uid}/files/${fileId}/chunks`;
  const chunksQuery = query(
    collection(db, 'users', uid, 'files', fileId, 'chunks'),
    where('ownerId', '==', uid)
  );

  let chunkSnap;
  try {
    chunkSnap = await getDocs(chunksQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }

  if (!chunkSnap.empty) {
    try {
      const batch = writeBatch(db);
      chunkSnap.docs.forEach((chunkDoc) => {
        batch.delete(chunkDoc.ref);
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, chunksPath);
    }
  }

  const filePath = `users/${uid}/files/${fileId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'files', fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, filePath);
  }
}

export function formatUploadError(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Upload failed. Please try again.';
  }

  let rawMessage = error.message;
  try {
    const parsed = JSON.parse(error.message);
    if (parsed && typeof parsed.error === 'string') {
      rawMessage = parsed.error;
    }
  } catch {
    // Plain error message
  }

  const lower = rawMessage.toLowerCase();
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Daily database quota exceeded. Quota resets tomorrow, or you can upgrade your Firebase plan.';
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Network connection interrupted while uploading. Please check your connection and try again.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Upload was rejected by database security rules. Please sign out and sign in again, then retry.';
  }
  return rawMessage || 'Upload failed. Please try again.';
}

export async function fetchAllUsersWithFileCounts(): Promise<AdminUserSummary[]> {
  const usersPath = 'users';
  const usersQuery = query(collection(db, 'users'), limit(200));

  let usersSnap;
  try {
    usersSnap = await getDocs(usersQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usersPath);
  }

  const profiles: UserProfile[] = usersSnap.docs.map((docSnap) => {
    const data = docSnap.data();
    const uid = String(data.uid || docSnap.id);
    const email = String(data.email || '');
    const fallbackName = email.includes('@') ? email.split('@')[0] : 'ClientVault User';
    return {
      uid,
      displayName: String(data.displayName || fallbackName),
      email,
      companyName: String(data.companyName || ''),
      accountType: data.accountType === 'client' ? 'client' : 'freelancer',
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  });

  const summaries: AdminUserSummary[] = [];
  const batchSize = 15;

  for (let i = 0; i < profiles.length; i += batchSize) {
    const batch = profiles.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (profile) => {
        const filesPath = `users/${profile.uid}/files`;
        try {
          const countSnap = await getCountFromServer(collection(db, 'users', profile.uid, 'files'));
          return {
            ...profile,
            fileCount: countSnap.data().count,
          };
        } catch (error) {
          handleFirestoreError(error, OperationType.LIST, filesPath);
        }
      })
    );
    summaries.push(...batchResults);
  }

  summaries.sort((a, b) => {
    const timeA = a.createdAt ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt ? b.createdAt.getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.email.localeCompare(b.email, undefined, { sensitivity: 'base' });
  });

  return summaries;
}

export async function fetchUserFilesForAdmin(targetUid: string): Promise<VaultFile[]> {
  const filesPath = `users/${targetUid}/files`;
  const filesQuery = query(collection(db, 'users', targetUid, 'files'), limit(500));

  let snapshot;
  try {
    snapshot = await getDocs(filesQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, filesPath);
  }

  const items: VaultFile[] = snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ownerId: String(data.ownerId || targetUid),
      name: String(data.name || 'Untitled File'),
      size: typeof data.size === 'number' ? data.size : 0,
      mimeType: String(data.mimeType || 'application/octet-stream'),
      folder: String(data.folder || 'General'),
      notes: String(data.notes || ''),
      chunkCount: typeof data.chunkCount === 'number' ? data.chunkCount : 0,
      status: data.status === 'uploading' ? 'uploading' : 'ready',
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  });

  items.sort((a, b) => {
    const timeA = a.createdAt ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt ? b.createdAt.getTime() : 0;
    return timeB - timeA;
  });

  return items;
}

export async function checkUserRevocation(uid: string): Promise<RevokedUserInfo | null> {
  const revokedPath = `revokedUsers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'revokedUsers', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      email: String(data.email || ''),
      reason: String(data.reason || ''),
      revokedAt: toDate(data.revokedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, revokedPath);
  }
}

export async function deleteUserAccountForAdmin(
  adminUid: string,
  targetUser: { uid: string; email: string },
  rawReason: string
): Promise<void> {
  if (isAdminUid(targetUser.uid) || targetUser.uid === adminUid) {
    throw new Error('The administrator account cannot be deleted.');
  }

  const targetUid = targetUser.uid;

  // 1. Delete all uploaded files and their chunks
  const filesPath = `users/${targetUid}/files`;
  while (true) {
    let filesSnap;
    try {
      filesSnap = await getDocs(query(collection(db, 'users', targetUid, 'files'), limit(100)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, filesPath);
    }

    if (filesSnap.empty) break;

    for (const fileDoc of filesSnap.docs) {
      await deleteVaultFile(targetUid, fileDoc.id);
    }
  }

  // 2. Delete all custom folders
  const foldersPath = `users/${targetUid}/folders`;
  while (true) {
    let foldersSnap;
    try {
      foldersSnap = await getDocs(query(collection(db, 'users', targetUid, 'folders'), limit(200)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, foldersPath);
    }

    if (foldersSnap.empty) break;

    try {
      const batch = writeBatch(db);
      foldersSnap.docs.forEach((folderDoc) => {
        batch.delete(folderDoc.ref);
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, foldersPath);
    }
  }

  // 3. Record compliance revocation so the removed user cannot recreate their profile
  const revokedPath = `revokedUsers/${targetUid}`;
  const revokedRef = doc(db, 'revokedUsers', targetUid);
  let alreadyRevoked = false;
  try {
    const existingRevoked = await getDoc(revokedRef);
    alreadyRevoked = existingRevoked.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, revokedPath);
  }

  if (!alreadyRevoked) {
    try {
      await setDoc(revokedRef, {
        uid: targetUid,
        email: clampString(targetUser.email, 254),
        reason: clampString(rawReason, VAULT_LIMITS.MAX_REVOCATION_REASON_LENGTH),
        revokedBy: adminUid,
        revokedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, revokedPath);
    }
  }

  // 4. Delete the user's profile document
  const userPath = `users/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}


