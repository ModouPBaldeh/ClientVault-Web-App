import React, { useEffect, useMemo, useRef, useState } from 'react';
import { signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Menu,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  createVaultFolder,
  deleteVaultFile,
  deleteVaultFolder,
  downloadVaultFileBlob,
  formatFileSize,
  formatUploadDate,
  formatUploadError,
  subscribeToUserFiles,
  subscribeToUserFolders,
  updateUserProfile,
  updateVaultFileDetails,
  uploadVaultFile,
} from '../lib/vaultService';
import {
  AccountType,
  DEFAULT_FOLDERS,
  SortDirection,
  SortField,
  UploadTask,
  UserProfile,
  VAULT_LIMITS,
  VaultFile,
  VaultFolder,
} from '../types';
import { AccountSettingsView } from './AccountSettingsView';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import {
  DeleteFolderModal,
  FolderDeleteStrategy,
  FolderToDelete,
} from './DeleteFolderModal';
import { EditFileModal } from './EditFileModal';
import { FilePreviewModal } from './FilePreviewModal';
import { FileTable } from './FileTable';
import { ActiveSection, FolderSummary, Sidebar } from './Sidebar';
import { UploadZone } from './UploadZone';

interface DashboardProps {
  user: User;
  profile: UserProfile;
  onProfileChange: (nextProfile: UserProfile) => void;
  isAdmin?: boolean;
  onOpenAdminView?: () => void;
}

interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

export function Dashboard({
  user,
  profile,
  onProfileChange,
  isAdmin,
  onOpenAdminView,
}: DashboardProps) {
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [customFolders, setCustomFolders] = useState<VaultFolder[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeSection, setActiveSection] = useState<ActiveSection>('files');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [editingFile, setEditingFile] = useState<VaultFile | null>(null);
  const [deletingFile, setDeletingFile] = useState<VaultFile | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<FolderToDelete | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (tone: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((current) => (current && current.id === id ? null : current));
    }, 4500);
  };

  useEffect(() => {
    setLoadingFiles(true);
    const unsubFiles = subscribeToUserFiles(
      user.uid,
      (nextFiles) => {
        setFiles(nextFiles);
        setLoadingFiles(false);
      },
      (err) => {
        setLoadingFiles(false);
        setFatalError(err);
      }
    );

    const unsubFolders = subscribeToUserFolders(
      user.uid,
      (nextFolders) => {
        setCustomFolders(nextFolders);
      },
      (err) => {
        setFatalError(err);
      }
    );

    return () => {
      unsubFiles();
      unsubFolders();
    };
  }, [user.uid]);

  if (fatalError) {
    throw fatalError;
  }

  const totalUsedBytes = useMemo(
    () => files.reduce((sum, item) => sum + item.size, 0),
    [files]
  );

  const folderSummaries = useMemo<FolderSummary[]>(() => {
    const defaultSet = new Set<string>(DEFAULT_FOLDERS);
    const map = new Map<string, FolderSummary>();
    DEFAULT_FOLDERS.forEach((folder) => {
      map.set(folder, { name: folder, count: 0, isCustom: false });
    });
    customFolders.forEach((folder) => {
      const isCustom = !defaultSet.has(folder.name);
      const existing = map.get(folder.name);
      if (existing) {
        if (isCustom) {
          existing.customId = folder.id;
          existing.isCustom = true;
        }
      } else {
        map.set(folder.name, {
          name: folder.name,
          count: 0,
          customId: folder.id,
          isCustom,
        });
      }
    });
    files.forEach((f) => {
      const folderName = f.folder || 'General';
      const existing = map.get(folderName);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(folderName, {
          name: folderName,
          count: 1,
          isCustom: !defaultSet.has(folderName),
        });
      }
    });
    return Array.from(map.values());
  }, [files, customFolders]);

  const selectedFolderSummary = useMemo(
    () => folderSummaries.find((f) => f.name === selectedFolder) || null,
    [folderSummaries, selectedFolder]
  );

  const availableFolderNames = useMemo(
    () => folderSummaries.map((f) => f.name),
    [folderSummaries]
  );

  const filteredAndSortedFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = files.filter((f) => {
      if (selectedFolder !== 'all' && f.folder !== selectedFolder) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.folder.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      } else if (sortField === 'size') {
        cmp = a.size - b.size;
      } else {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        cmp = timeA - timeB;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [files, selectedFolder, searchQuery, sortField, sortDirection]);

  const latestUploadDate = useMemo(() => {
    if (files.length === 0) return null;
    let latest: Date | null = null;
    for (const f of files) {
      if (f.createdAt && (!latest || f.createdAt.getTime() > latest.getTime())) {
        latest = f.createdAt;
      }
    }
    return latest;
  }, [files]);

  const activeFolderCount = useMemo(
    () => folderSummaries.filter((f) => f.count > 0).length,
    [folderSummaries]
  );

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'name' ? 'asc' : 'desc');
    }
  };

  const handleUploadFiles = async (
    selectedFiles: File[],
    folder: string,
    notes: string
  ) => {
    let runningBytes = totalUsedBytes;

    for (const file of selectedFiles) {
      const tempId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      if (file.size > VAULT_LIMITS.MAX_FILE_SIZE_BYTES) {
        setUploadTasks((prev) => [
          {
            tempId,
            fileName: file.name,
            fileSize: file.size,
            folder,
            progress: 0,
            status: 'error',
            errorMessage: 'Exceeds the 15 MB per-file upload limit.',
          },
          ...prev,
        ]);
        continue;
      }

      if (runningBytes + file.size > VAULT_LIMITS.MAX_VAULT_STORAGE_BYTES) {
        setUploadTasks((prev) => [
          {
            tempId,
            fileName: file.name,
            fileSize: file.size,
            folder,
            progress: 0,
            status: 'error',
            errorMessage: 'Uploading this file would exceed your 100 MB vault storage limit.',
          },
          ...prev,
        ]);
        continue;
      }

      runningBytes += file.size;

      setUploadTasks((prev) => [
        {
          tempId,
          fileName: file.name,
          fileSize: file.size,
          folder,
          progress: 2,
          status: 'uploading',
        },
        ...prev,
      ]);

      try {
        await uploadVaultFile(user.uid, file, { folder, notes }, (pct) => {
          setUploadTasks((prev) =>
            prev.map((task) =>
              task.tempId === tempId ? { ...task, progress: pct } : task
            )
          );
        });

        setUploadTasks((prev) =>
          prev.map((task) =>
            task.tempId === tempId ? { ...task, progress: 100, status: 'done' } : task
          )
        );
        showToast('success', `"${file.name}" uploaded to ${folder}.`);
      } catch (err) {
        const message = formatUploadError(err);

        setUploadTasks((prev) =>
          prev.map((task) =>
            task.tempId === tempId
              ? { ...task, status: 'error', errorMessage: message }
              : task
          )
        );
      }
    }
  };

  const handleDownload = async (file: VaultFile) => {
    setDownloadingId(file.id);
    try {
      const blob = await downloadVaultFileBlob(user.uid, file);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('success', `Downloaded "${file.name}".`);
    } catch {
      showToast('error', `Could not download "${file.name}". Please try again.`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleEditSave = async (
    fileId: string,
    updates: { name: string; folder: string; notes: string }
  ) => {
    await updateVaultFileDetails(user.uid, fileId, updates);
    showToast('success', `Updated "${updates.name}".`);
  };

  const handleConfirmDelete = async (file: VaultFile) => {
    try {
      await deleteVaultFile(user.uid, file.id);
      if (previewFile?.id === file.id) {
        setPreviewFile(null);
      }
      showToast('success', `Deleted "${file.name}".`);
    } catch {
      showToast('error', `Could not delete "${file.name}". Please try again.`);
    }
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    companyName: string;
    accountType: AccountType;
  }) => {
    await updateUserProfile(user.uid, updates);
    onProfileChange({
      ...profile,
      ...updates,
      updatedAt: new Date(),
    });
    showToast('success', 'Account settings updated.');
  };

  const handleCreateFolder = async (folderName: string): Promise<string> => {
    const createdName = await createVaultFolder(user.uid, folderName, availableFolderNames);
    showToast('success', `Folder "${createdName}" created.`);
    return createdName;
  };

  const handleConfirmDeleteFolder = async (
    folder: FolderToDelete,
    strategy: FolderDeleteStrategy
  ): Promise<void> => {
    try {
      const filesInFolder = files.filter((f) => f.folder === folder.name);

      if (filesInFolder.length > 0) {
        if (strategy === 'delete-files') {
          for (const file of filesInFolder) {
            await deleteVaultFile(user.uid, file.id);
            if (previewFile?.id === file.id) {
              setPreviewFile(null);
            }
          }
        } else {
          for (const file of filesInFolder) {
            if (file.status === 'ready') {
              await updateVaultFileDetails(user.uid, file.id, {
                name: file.name,
                folder: 'General',
                notes: file.notes,
              });
            }
          }
        }
      }

      if (folder.customId) {
        await deleteVaultFolder(user.uid, folder.customId);
      }

      if (selectedFolder === folder.name) {
        setSelectedFolder('all');
      }

      if (filesInFolder.length > 0 && strategy === 'move-to-general') {
        showToast(
          'success',
          `Deleted folder "${folder.name}" and moved ${filesInFolder.length} ${
            filesInFolder.length === 1 ? 'file' : 'files'
          } to General.`
        );
      } else {
        showToast('success', `Deleted folder "${folder.name}".`);
      }
    } catch {
      showToast('error', `Could not delete folder "${folder.name}". Please try again.`);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const triggerQuickUpload = () => {
    if (activeSection !== 'files') {
      setActiveSection('files');
      window.setTimeout(() => uploadInputRef.current?.click(), 50);
    } else {
      uploadInputRef.current?.click();
    }
  };

  return (
    <div className="min-h-screen flex bg-[#111113] text-[#fcfaf7]">
      <Sidebar
        profile={profile}
        activeSection={activeSection}
        selectedFolder={selectedFolder}
        folders={folderSummaries}
        totalFilesCount={files.length}
        totalUsedBytes={totalUsedBytes}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectFiles={(folder) => {
          setActiveSection('files');
          setSelectedFolder(folder);
        }}
        onSelectSettings={() => setActiveSection('settings')}
        onCreateFolder={handleCreateFolder}
        onRequestDeleteFolder={(folder) => setDeletingFolder(folder)}
        onSignOut={handleSignOut}
        isAdmin={isAdmin}
        onOpenAdminView={onOpenAdminView}
      />

      {/* Main Content Area — Obsidian Archive */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="h-16 bg-[#161619]/95 backdrop-blur-sm border-b border-[#fcfaf7]/10 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#fcfaf7]/65 hover:text-[#fcfaf7] hover:bg-white/[0.06] rounded-[4px] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              {activeSection === 'settings' ? (
                <h1 className="font-medium text-[#fcfaf7] truncate">Account Settings</h1>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedFolder('all')}
                    className={`truncate cursor-pointer transition-colors ${
                      selectedFolder === 'all'
                        ? 'font-medium text-[#fcfaf7]'
                        : 'text-[#fcfaf7]/50 hover:text-[#fcfaf7]'
                    }`}
                  >
                    All Files
                  </button>
                  {selectedFolder !== 'all' && (
                    <>
                      <span className="text-[#fcfaf7]/25" aria-hidden="true">
                        /
                      </span>
                      <h1 className="font-medium text-[#fcfaf7] truncate">{selectedFolder}</h1>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isAdmin && onOpenAdminView && (
              <button
                type="button"
                onClick={onOpenAdminView}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d4ff3f] bg-[#d4ff3f]/10 hover:bg-[#d4ff3f]/15 border border-[#d4ff3f]/35 rounded-[4px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Directory
              </button>
            )}
            <button
              type="button"
              onClick={triggerQuickUpload}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] active:scale-[0.98] rounded-[4px] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Files
            </button>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
          {activeSection === 'settings' ? (
            <AccountSettingsView
              profile={profile}
              totalFilesCount={files.length}
              totalUsedBytes={totalUsedBytes}
              onUpdateProfile={handleUpdateProfile}
            />
          ) : (
            <>
              {/* Hairline-Divided Overview Bar */}
              <section
                aria-label="Vault overview"
                className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#fcfaf7]/10"
              >
                <div className="px-5 py-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                    Total Files
                  </p>
                  <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                    {files.length}
                  </p>
                </div>
                <div className="px-5 py-4 border-l border-[#fcfaf7]/10 sm:border-l-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                    Storage Used
                  </p>
                  <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                    {formatFileSize(totalUsedBytes)}
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                    Active Folders
                  </p>
                  <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                    {activeFolderCount}
                  </p>
                </div>
                <div className="px-5 py-4 border-l border-[#fcfaf7]/10 sm:border-l-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                    Latest Upload
                  </p>
                  <p className="mt-1.5 text-sm font-mono tabular-nums text-[#fcfaf7] leading-7">
                    {latestUploadDate ? formatUploadDate(latestUploadDate) : 'None yet'}
                  </p>
                </div>
              </section>

              {/* Interactive Upload Dropzone */}
              <UploadZone
                availableFolders={availableFolderNames}
                defaultFolder={selectedFolder === 'all' ? 'General' : selectedFolder}
                activeTasks={uploadTasks}
                onDismissTask={(tempId) =>
                  setUploadTasks((prev) => prev.filter((t) => t.tempId !== tempId))
                }
                onUploadFiles={handleUploadFiles}
                onCreateFolder={handleCreateFolder}
                fileInputRef={uploadInputRef}
              />

              {/* Uploaded Files List */}
              <FileTable
                files={filteredAndSortedFiles}
                totalUnfilteredCount={files.length}
                loading={loadingFiles}
                searchQuery={searchQuery}
                selectedFolder={selectedFolder}
                sortField={sortField}
                sortDirection={sortDirection}
                downloadingId={downloadingId}
                onSearchChange={setSearchQuery}
                onClearFilters={() => {
                  setSearchQuery('');
                  setSelectedFolder('all');
                }}
                onToggleSort={handleToggleSort}
                onPreview={(file) => setPreviewFile(file)}
                onDownload={handleDownload}
                onEdit={(file) => setEditingFile(file)}
                onDelete={(file) => setDeletingFile(file)}
                onTriggerUpload={triggerQuickUpload}
                canDeleteSelectedFolder={Boolean(selectedFolderSummary?.isCustom)}
                onDeleteSelectedFolder={() => {
                  if (selectedFolderSummary) {
                    setDeletingFolder(selectedFolderSummary);
                  }
                }}
              />
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <FilePreviewModal
        uid={user.uid}
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
      />

      <EditFileModal
        file={editingFile}
        availableFolders={availableFolderNames}
        onClose={() => setEditingFile(null)}
        onSave={handleEditSave}
      />

      <DeleteConfirmModal
        file={deletingFile}
        onClose={() => setDeletingFile(null)}
        onConfirmDelete={handleConfirmDelete}
      />

      <DeleteFolderModal
        folder={deletingFolder}
        onClose={() => setDeletingFolder(null)}
        onConfirmDelete={handleConfirmDeleteFolder}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#1c1c1f] text-[#fcfaf7] px-4 py-3 rounded-[4px] shadow-2xl border border-[#fcfaf7]/15 flex items-center gap-3 text-xs"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#d4ff3f] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 text-[#fcfaf7]/45 hover:text-[#fcfaf7] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
