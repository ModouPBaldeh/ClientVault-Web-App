import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  File as FileIcon,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Files,
  FolderOpen,
  Loader2,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  deleteUserAccountForAdmin,
  deleteVaultFile,
  downloadVaultFileBlob,
  fetchAllUsersWithFileCounts,
  fetchUserFilesForAdmin,
  formatFileSize,
  formatUploadDate,
  formatUploadDateTime,
  getFileExtension,
} from '../lib/vaultService';
import {
  AdminUserSummary,
  isAdminUid,
  SortDirection,
  SortField,
  UserProfile,
  VaultFile,
} from '../types';
import { DeleteAccountModal } from './DeleteAccountModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { FilePreviewModal } from './FilePreviewModal';

interface AdminDashboardProps {
  user: User;
  profile: UserProfile;
  onOpenMyVault: () => void;
}

type UserSortField = 'email' | 'createdAt' | 'fileCount';

interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

function getFileTypeIcon(file: VaultFile) {
  const mime = file.mimeType.toLowerCase();
  const ext = getFileExtension(file.name).toLowerCase();

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
    return <FileImage className="w-4 h-4 text-[#d4ff3f]/80 shrink-0" />;
  }
  if (mime === 'application/pdf' || ['pdf', 'doc', 'docx', 'txt', 'md'].includes(ext)) {
    return <FileText className="w-4 h-4 text-[#fcfaf7]/65 shrink-0" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || mime.includes('spreadsheet')) {
    return <FileSpreadsheet className="w-4 h-4 text-[#fcfaf7]/65 shrink-0" />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || mime.includes('zip')) {
    return <FileArchive className="w-4 h-4 text-[#fcfaf7]/65 shrink-0" />;
  }
  if (['json', 'html', 'css', 'js', 'ts', 'tsx', 'xml'].includes(ext)) {
    return <FileCode2 className="w-4 h-4 text-[#fcfaf7]/65 shrink-0" />;
  }
  return <FileIcon className="w-4 h-4 text-[#fcfaf7]/65 shrink-0" />;
}

function getInitials(displayName: string, email: string): string {
  return (displayName || email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function AdminDashboard({ user, profile, onOpenMyVault }: AdminDashboardProps) {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedUserFiles, setSelectedUserFiles] = useState<VaultFile[]>([]);
  const [loadingUserFiles, setLoadingUserFiles] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [userSortField, setUserSortField] = useState<UserSortField>('createdAt');
  const [userSortDir, setUserSortDir] = useState<SortDirection>('desc');

  const [fileSearch, setFileSearch] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [fileSortField, setFileSortField] = useState<SortField>('createdAt');
  const [fileSortDir, setFileSortDir] = useState<SortDirection>('desc');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [deletingFile, setDeletingFile] = useState<VaultFile | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<AdminUserSummary | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((tone: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((current) => (current && current.id === id ? null : current));
    }, 4500);
  }, []);

  const loadAllUsers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoadingUsers(true);
    }
    try {
      const list = await fetchAllUsersWithFileCounts();
      setUsers(list);
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoadingUsers(false);
      setRefreshing(false);
    }
  }, []);

  const loadSelectedUserFiles = useCallback(async (targetUid: string) => {
    setLoadingUserFiles(true);
    try {
      const files = await fetchUserFilesForAdmin(targetUid);
      setSelectedUserFiles(files);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, fileCount: files.length } : u))
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoadingUserFiles(false);
    }
  }, []);

  useEffect(() => {
    void loadAllUsers(false);
  }, [loadAllUsers]);

  useEffect(() => {
    if (!selectedUserId) {
      setSelectedUserFiles([]);
      setFileSearch('');
      setSelectedFolder('all');
      return;
    }
    setFileSearch('');
    setSelectedFolder('all');
    void loadSelectedUserFiles(selectedUserId);
  }, [selectedUserId, loadSelectedUserFiles]);

  if (fatalError) {
    throw fatalError;
  }

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUserId) || null,
    [users, selectedUserId]
  );

  const totalFilesAcrossUsers = useMemo(
    () => users.reduce((sum, item) => sum + item.fileCount, 0),
    [users]
  );

  const activeUploadersCount = useMemo(
    () => users.filter((item) => item.fileCount > 0).length,
    [users]
  );

  const newestAccountDate = useMemo(() => {
    let latest: Date | null = null;
    for (const u of users) {
      if (u.createdAt && (!latest || u.createdAt.getTime() > latest.getTime())) {
        latest = u.createdAt;
      }
    }
    return latest;
  }, [users]);

  const filteredAndSortedUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.companyName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (userSortField === 'email') {
        cmp = a.email.localeCompare(b.email, undefined, { sensitivity: 'base' });
      } else if (userSortField === 'fileCount') {
        cmp = a.fileCount - b.fileCount;
      } else {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        cmp = timeA - timeB;
      }
      return userSortDir === 'asc' ? cmp : -cmp;
    });
  }, [users, userSearch, userSortField, userSortDir]);

  const selectedUserFolders = useMemo(() => {
    const counts = new Map<string, number>();
    selectedUserFiles.forEach((f) => {
      const folderName = f.folder || 'General';
      counts.set(folderName, (counts.get(folderName) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [selectedUserFiles]);

  const selectedUserUsedBytes = useMemo(
    () => selectedUserFiles.reduce((sum, f) => sum + f.size, 0),
    [selectedUserFiles]
  );

  const filteredAndSortedFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    const filtered = selectedUserFiles.filter((f) => {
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

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (fileSortField === 'name') {
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      } else if (fileSortField === 'size') {
        cmp = a.size - b.size;
      } else {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        cmp = timeA - timeB;
      }
      return fileSortDir === 'asc' ? cmp : -cmp;
    });
  }, [selectedUserFiles, selectedFolder, fileSearch, fileSortField, fileSortDir]);

  const handleToggleUserSort = (field: UserSortField) => {
    if (userSortField === field) {
      setUserSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setUserSortField(field);
      setUserSortDir(field === 'email' ? 'asc' : 'desc');
    }
  };

  const handleToggleFileSort = (field: SortField) => {
    if (fileSortField === field) {
      setFileSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setFileSortField(field);
      setFileSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const handleRefresh = async () => {
    await loadAllUsers(true);
    if (selectedUserId) {
      await loadSelectedUserFiles(selectedUserId);
    }
    showToast('success', 'Directory data refreshed.');
  };

  const handleDownload = async (file: VaultFile) => {
    if (!selectedUser) return;
    setDownloadingId(file.id);
    try {
      const blob = await downloadVaultFileBlob(selectedUser.uid, file);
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

  const handleConfirmDeleteFile = async (file: VaultFile) => {
    if (!selectedUser) return;
    try {
      await deleteVaultFile(selectedUser.uid, file.id);
      setSelectedUserFiles((prev) => prev.filter((item) => item.id !== file.id));
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === selectedUser.uid
            ? { ...u, fileCount: Math.max(0, u.fileCount - 1) }
            : u
        )
      );
      if (previewFile?.id === file.id) {
        setPreviewFile(null);
      }
      showToast('success', `Deleted "${file.name}" from ${selectedUser.email || selectedUser.displayName}.`);
    } catch {
      showToast('error', `Could not delete "${file.name}". Please try again.`);
    }
  };

  const handleConfirmDeleteAccount = async (
    targetUser: AdminUserSummary,
    reason: string
  ) => {
    try {
      await deleteUserAccountForAdmin(user.uid, targetUser, reason);
      setUsers((prev) => prev.filter((u) => u.uid !== targetUser.uid));
      if (selectedUserId === targetUser.uid) {
        setSelectedUserId(null);
        setSelectedUserFiles([]);
        setPreviewFile(null);
      }
      showToast(
        'success',
        `Removed account ${targetUser.email || targetUser.displayName} and all associated files.`
      );
    } catch {
      showToast(
        'error',
        `Could not delete account ${targetUser.email || targetUser.displayName}. Please try again.`
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const renderUserSortIcon = (field: UserSortField) => {
    if (userSortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-[#fcfaf7]/30" />;
    }
    return userSortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#d4ff3f]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#d4ff3f]" />
    );
  };

  const renderFileSortIcon = (field: SortField) => {
    if (fileSortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-[#fcfaf7]/30" />;
    }
    return fileSortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#d4ff3f]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#d4ff3f]" />
    );
  };

  const adminInitials = getInitials(profile.displayName, profile.email || user.email || 'A');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#161619] text-[#fcfaf7] border-r border-[#fcfaf7]/10 select-none">
      {/* Brand Lockup + Admin Indicator */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#fcfaf7]/10 shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full border-[1.5px] border-[#d4ff3f] flex items-center justify-center text-[#d4ff3f] shrink-0">
            <Lock className="w-3.5 h-3.5" strokeWidth={2.25} />
          </div>
          <span className="font-mono text-sm tracking-[-0.02em] text-[#fcfaf7] whitespace-nowrap truncate">
            CLIENTVAULT
          </span>
          <span className="px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#000000] bg-[#d4ff3f] rounded-[4px] shrink-0">
            Admin
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
          className="lg:hidden p-1.5 text-[#fcfaf7]/55 hover:text-[#fcfaf7] rounded-[4px] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-6 space-y-7" aria-label="Admin navigation">
        <div className="space-y-1">
          <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/40">
            Administration
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedUserId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-[4px] transition-colors cursor-pointer ${
              selectedUserId === null
                ? 'bg-[#d4ff3f]/12 text-[#fcfaf7] font-medium'
                : 'text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7]'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Users
                className={`w-4 h-4 shrink-0 ${
                  selectedUserId === null ? 'text-[#d4ff3f]' : 'text-[#fcfaf7]/45'
                }`}
              />
              <span className="truncate">All Users</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45">
              {users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenMyVault();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-[4px] text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7] transition-colors cursor-pointer"
          >
            <Files className="w-4 h-4 shrink-0 text-[#fcfaf7]/45" />
            <span className="truncate">My Vault</span>
          </button>
        </div>

        {/* Quick-Jump Accounts List */}
        <div className="space-y-1">
          <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/40">
            Accounts
          </p>
          {loadingUsers ? (
            <div className="px-3 space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-7 bg-white/[0.04] rounded-[4px] animate-pulse" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#fcfaf7]/40">No registered accounts yet.</p>
          ) : (
            users.map((u) => {
              const isSelected = selectedUserId === u.uid;
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => {
                    setSelectedUserId(u.uid);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-[4px] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#d4ff3f]/12 text-[#fcfaf7] font-medium'
                      : 'text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7]'
                  }`}
                >
                  <span className="truncate text-xs">{u.email || u.displayName}</span>
                  <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45 shrink-0">
                    {u.fileCount}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </nav>

      {/* Bottom Admin Footer */}
      <div className="p-4 border-t border-[#fcfaf7]/10 shrink-0">
        <div className="flex items-center gap-3 mb-3.5">
          <div className="w-8 h-8 rounded-full bg-[#1c1c1f] border border-[#d4ff3f]/45 font-mono text-xs font-medium text-[#d4ff3f] flex items-center justify-center shrink-0">
            {adminInitials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#fcfaf7] truncate">
              {profile.displayName || 'Administrator'}
            </p>
            <p className="text-xs text-[#fcfaf7]/45 truncate">
              {profile.email || user.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#fcfaf7]/75 bg-transparent hover:bg-white/[0.06] hover:text-[#fcfaf7] border border-[#fcfaf7]/12 rounded-[4px] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#111113] text-[#fcfaf7]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Admin Workspace */}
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
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className={`truncate cursor-pointer transition-colors whitespace-nowrap ${
                  selectedUser
                    ? 'text-[#fcfaf7]/50 hover:text-[#fcfaf7]'
                    : 'font-medium text-[#fcfaf7]'
                }`}
              >
                Admin Directory
              </button>
              {selectedUser && (
                <>
                  <span className="text-[#fcfaf7]/25" aria-hidden="true">
                    /
                  </span>
                  <h1 className="font-medium text-[#fcfaf7] truncate">
                    {selectedUser.email || selectedUser.displayName}
                  </h1>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#d4ff3f] bg-[#d4ff3f]/10 border border-[#d4ff3f]/35 rounded-[4px] whitespace-nowrap shrink-0"
              aria-label="Admin mode active"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </span>

            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing || loadingUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#fcfaf7]/80 hover:text-[#fcfaf7] bg-transparent hover:bg-white/[0.06] border border-[#fcfaf7]/15 rounded-[4px] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#d4ff3f]' : ''}`} />
              Refresh
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
          {/* Hairline-Divided Portal Overview Bar */}
          <section
            aria-label="Portal overview"
            className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 sm:divide-x divide-[#fcfaf7]/10"
          >
            <div className="px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                Registered Users
              </p>
              <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                {loadingUsers ? '—' : users.length}
              </p>
            </div>
            <div className="px-5 py-4 border-l border-[#fcfaf7]/10 sm:border-l-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                Total Files Stored
              </p>
              <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                {loadingUsers ? '—' : totalFilesAcrossUsers}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                Users With Files
              </p>
              <p className="mt-1.5 text-xl font-medium font-mono tabular-nums text-[#fcfaf7]">
                {loadingUsers ? '—' : activeUploadersCount}
              </p>
            </div>
            <div className="px-5 py-4 border-l border-[#fcfaf7]/10 sm:border-l-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/45">
                Newest Account
              </p>
              <p className="mt-1.5 text-sm font-mono tabular-nums text-[#fcfaf7] leading-7">
                {loadingUsers
                  ? '—'
                  : newestAccountDate
                    ? formatUploadDate(newestAccountDate)
                    : 'None yet'}
              </p>
            </div>
          </section>

          {!selectedUser ? (
            /* ALL USERS DIRECTORY TABLE */
            <section
              aria-label="All users"
              className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#fcfaf7]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#161619]">
                <div className="flex items-center gap-3 min-w-0">
                  <h2 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] leading-none truncate">
                    ClientVault Users
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45 shrink-0">
                    {filteredAndSortedUsers.length}{' '}
                    {filteredAndSortedUsers.length === 1 ? 'account' : 'accounts'}
                  </span>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#fcfaf7]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by email, name, or company..."
                    aria-label="Search users"
                    className="w-full pl-9 pr-3 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:bg-white/[0.05] focus:outline-none focus:border-[#d4ff3f] transition-colors"
                  />
                </div>
              </div>

              {loadingUsers ? (
                <div
                  className="divide-y divide-[#fcfaf7]/10"
                  aria-busy="true"
                  aria-label="Loading users"
                >
                  {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-white/[0.05] animate-pulse shrink-0" />
                        <div className="space-y-1.5 flex-1 max-w-xs">
                          <div className="h-3.5 w-3/4 bg-white/[0.05] rounded animate-pulse" />
                          <div className="h-3 w-1/2 bg-white/[0.04] rounded animate-pulse" />
                        </div>
                      </div>
                      <div className="hidden sm:block h-3.5 w-24 bg-white/[0.05] rounded animate-pulse" />
                      <div className="h-3.5 w-16 bg-white/[0.05] rounded animate-pulse" />
                      <div className="h-7 w-20 bg-white/[0.05] rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : filteredAndSortedUsers.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <div className="mx-auto w-12 h-12 rounded-full border border-[#fcfaf7]/15 bg-white/[0.03] text-[#fcfaf7]/55 flex items-center justify-center mb-4">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
                    {users.length === 0 ? 'No user accounts yet' : 'No matching accounts'}
                  </h3>
                  <p className="mt-2 text-xs text-[#fcfaf7]/55 max-w-sm mx-auto leading-relaxed">
                    {users.length === 0
                      ? 'Once clients or designers create accounts in ClientVault, they will appear here with their upload activity.'
                      : `No user accounts matched "${userSearch}".`}
                  </p>
                  {userSearch && (
                    <button
                      type="button"
                      onClick={() => setUserSearch('')}
                      className="mt-5 px-3.5 py-2 text-xs font-medium text-[#fcfaf7] bg-transparent border border-[#fcfaf7]/15 hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer"
                    >
                      Clear Search
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#fcfaf7]/10 bg-[#18181b] font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/45">
                        <th scope="col" className="py-3 pl-5 pr-4 font-normal">
                          <button
                            type="button"
                            onClick={() => handleToggleUserSort('email')}
                            className="inline-flex items-center gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            User Email
                            {renderUserSortIcon('email')}
                          </button>
                        </th>
                        <th
                          scope="col"
                          className="py-3 px-4 text-right w-40 hidden sm:table-cell font-normal"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleUserSort('createdAt')}
                            className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                          >
                            Account Created
                            {renderUserSortIcon('createdAt')}
                          </button>
                        </th>
                        <th scope="col" className="py-3 px-4 text-right w-36 font-normal">
                          <button
                            type="button"
                            onClick={() => handleToggleUserSort('fileCount')}
                            className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                          >
                            Uploaded Files
                            {renderUserSortIcon('fileCount')}
                          </button>
                        </th>
                        <th scope="col" className="py-3 pl-4 pr-5 text-right w-44 font-normal">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#fcfaf7]/10 text-sm">
                      {filteredAndSortedUsers.map((u) => {
                        const rowInitials = getInitials(u.displayName, u.email);
                        const roleLabel =
                          u.accountType === 'client' ? 'Client' : 'Freelancer / Designer';
                        const isSelfAdmin = isAdminUid(u.uid);
                        return (
                          <tr
                            key={u.uid}
                            onClick={() => setSelectedUserId(u.uid)}
                            className="group hover:bg-white/[0.03] transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 pl-5 pr-4 max-w-[340px] sm:max-w-[440px]">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-white/[0.04] border border-[#fcfaf7]/12 font-mono text-xs text-[#fcfaf7]/75 group-hover:border-[#d4ff3f]/45 group-hover:text-[#d4ff3f] flex items-center justify-center shrink-0 transition-colors">
                                  {rowInitials}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p
                                    className="text-sm font-medium text-[#fcfaf7] group-hover:text-[#d4ff3f] truncate transition-colors"
                                    title={u.email}
                                  >
                                    {u.email || 'No email recorded'}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#fcfaf7]/50">
                                    <span className="truncate">{u.displayName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{isSelfAdmin ? 'Admin' : roleLabel}</span>
                                    {u.companyName && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="truncate">{u.companyName}</span>
                                      </>
                                    )}
                                    <span className="sm:hidden" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="sm:hidden font-mono tabular-nums">
                                      Joined {formatUploadDate(u.createdAt)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td
                              className="py-3.5 px-4 text-right align-middle whitespace-nowrap hidden sm:table-cell"
                              title={formatUploadDateTime(u.createdAt)}
                            >
                              <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/65">
                                {u.createdAt ? formatUploadDate(u.createdAt) : 'Unknown'}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                              <span
                                className={`font-mono text-xs tabular-nums ${
                                  u.fileCount > 0 ? 'text-[#fcfaf7]' : 'text-[#fcfaf7]/40'
                                }`}
                              >
                                {u.fileCount} {u.fileCount === 1 ? 'file' : 'files'}
                              </span>
                            </td>

                            <td className="py-3.5 pl-4 pr-5 text-right align-middle whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUserId(u.uid);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#fcfaf7]/70 group-hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  View Files
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>

                                {!isSelfAdmin && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeletingAccount(u);
                                    }}
                                    title={`Delete account ${u.email || u.displayName}`}
                                    aria-label={`Delete account ${u.email || u.displayName}`}
                                    className="p-2 text-[#fcfaf7]/45 hover:text-red-400 hover:bg-red-500/10 rounded-[4px] transition-colors cursor-pointer"
                                  >
                                    <UserX className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            /* SELECTED USER UPLOADED FILES VIEW */
            <div className="space-y-6">
              {/* Back Navigation & User Identity Summary */}
              <div className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] p-5 sm:p-6">
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#fcfaf7]/60 hover:text-[#d4ff3f] transition-colors cursor-pointer mb-4"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to All Users
                </button>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#161619] border border-[#d4ff3f]/40 font-mono text-sm font-medium text-[#d4ff3f] flex items-center justify-center shrink-0">
                      {getInitials(selectedUser.displayName, selectedUser.email)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-editorial italic font-semibold text-2xl sm:text-3xl text-[#fcfaf7] leading-tight truncate">
                        {selectedUser.displayName}
                      </h2>
                      <p className="mt-0.5 text-sm text-[#fcfaf7]/75 truncate">
                        {selectedUser.email}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#fcfaf7]/50">
                        <span>
                          {selectedUser.accountType === 'client'
                            ? 'Client'
                            : 'Freelancer / Designer'}
                        </span>
                        {selectedUser.companyName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{selectedUser.companyName}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Joined{' '}
                          {selectedUser.createdAt
                            ? formatUploadDate(selectedUser.createdAt)
                            : 'Unknown'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-[#fcfaf7]/10 shrink-0">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#fcfaf7]/45">
                        Files
                      </p>
                      <p className="mt-1 font-mono text-lg tabular-nums text-[#fcfaf7]">
                        {loadingUserFiles ? '—' : selectedUserFiles.length}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-[#fcfaf7]/10" aria-hidden="true" />
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#fcfaf7]/45">
                        Storage Used
                      </p>
                      <p className="mt-1 font-mono text-lg tabular-nums text-[#fcfaf7]">
                        {loadingUserFiles ? '—' : formatFileSize(selectedUserUsedBytes)}
                      </p>
                    </div>
                    {!isAdminUid(selectedUser.uid) && (
                      <>
                        <div className="h-8 w-px bg-[#fcfaf7]/10 hidden sm:block" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => setDeletingAccount(selectedUser)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300/90 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          Delete Account
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* User's Uploaded Files Table */}
              <section
                aria-label="Selected user uploaded files"
                className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#fcfaf7]/10 flex flex-col gap-3 bg-[#161619]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <h3 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] leading-none truncate">
                        Uploaded Files
                      </h3>
                      <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45 shrink-0">
                        {filteredAndSortedFiles.length}{' '}
                        {filteredAndSortedFiles.length === 1 ? 'file' : 'files'}
                      </span>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-[#fcfaf7]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={fileSearch}
                        onChange={(e) => setFileSearch(e.target.value)}
                        placeholder="Search user's files..."
                        aria-label="Search user files"
                        className="w-full pl-9 pr-3 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:bg-white/[0.05] focus:outline-none focus:border-[#d4ff3f] transition-colors"
                      />
                    </div>
                  </div>

                  {selectedUserFolders.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedFolder('all')}
                        className={`px-2.5 py-1 text-xs rounded-[4px] transition-colors cursor-pointer whitespace-nowrap ${
                          selectedFolder === 'all'
                            ? 'bg-[#d4ff3f]/15 text-[#d4ff3f] font-medium'
                            : 'text-[#fcfaf7]/55 hover:text-[#fcfaf7] hover:bg-white/[0.05]'
                        }`}
                      >
                        All ({selectedUserFiles.length})
                      </button>
                      {selectedUserFolders.map((folder) => (
                        <button
                          key={folder.name}
                          type="button"
                          onClick={() => setSelectedFolder(folder.name)}
                          className={`px-2.5 py-1 text-xs rounded-[4px] transition-colors cursor-pointer whitespace-nowrap ${
                            selectedFolder === folder.name
                              ? 'bg-[#d4ff3f]/15 text-[#d4ff3f] font-medium'
                              : 'text-[#fcfaf7]/55 hover:text-[#fcfaf7] hover:bg-white/[0.05]'
                          }`}
                        >
                          {folder.name} ({folder.count})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {loadingUserFiles ? (
                  <div
                    className="divide-y divide-[#fcfaf7]/10"
                    aria-busy="true"
                    aria-label="Loading user files"
                  >
                    {[0, 1, 2].map((row) => (
                      <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-8 h-8 rounded-[4px] bg-white/[0.05] animate-pulse shrink-0" />
                          <div className="space-y-1.5 flex-1 max-w-xs">
                            <div className="h-3.5 w-3/4 bg-white/[0.05] rounded animate-pulse" />
                            <div className="h-3 w-1/2 bg-white/[0.04] rounded animate-pulse" />
                          </div>
                        </div>
                        <div className="hidden sm:block h-3.5 w-16 bg-white/[0.05] rounded animate-pulse" />
                        <div className="hidden md:block h-3.5 w-24 bg-white/[0.05] rounded animate-pulse" />
                        <div className="h-7 w-16 bg-white/[0.05] rounded animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : filteredAndSortedFiles.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto w-12 h-12 rounded-full border border-[#fcfaf7]/15 bg-white/[0.03] text-[#fcfaf7]/55 flex items-center justify-center mb-4">
                      <FolderOpen className="w-5 h-5" />
                    </div>
                    <h4 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
                      {selectedUserFiles.length === 0
                        ? 'No uploaded files yet'
                        : 'No files match this filter'}
                    </h4>
                    <p className="mt-2 text-xs text-[#fcfaf7]/55 max-w-sm mx-auto leading-relaxed">
                      {selectedUserFiles.length === 0
                        ? `${selectedUser.displayName} has not uploaded any files to their vault yet.`
                        : 'Try adjusting your search keyword or switching back to all folders.'}
                    </p>
                    {selectedUserFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setFileSearch('');
                          setSelectedFolder('all');
                        }}
                        className="mt-5 px-3.5 py-2 text-xs font-medium text-[#fcfaf7] bg-transparent border border-[#fcfaf7]/15 hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer"
                      >
                        Show All Files
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#fcfaf7]/10 bg-[#18181b] font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/45">
                          <th scope="col" className="py-3 pl-5 pr-4 font-normal">
                            <button
                              type="button"
                              onClick={() => handleToggleFileSort('name')}
                              className="inline-flex items-center gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              File Name
                              {renderFileSortIcon('name')}
                            </button>
                          </th>
                          <th scope="col" className="py-3 px-4 text-right w-32 font-normal">
                            <button
                              type="button"
                              onClick={() => handleToggleFileSort('size')}
                              className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                            >
                              File Size
                              {renderFileSortIcon('size')}
                            </button>
                          </th>
                          <th
                            scope="col"
                            className="py-3 px-4 text-right w-36 hidden sm:table-cell font-normal"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleFileSort('createdAt')}
                              className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                            >
                              Upload Date
                              {renderFileSortIcon('createdAt')}
                            </button>
                          </th>
                          <th scope="col" className="py-3 pl-4 pr-5 text-right w-28 font-normal">
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-[#fcfaf7]/10 text-sm">
                        {filteredAndSortedFiles.map((file) => {
                          const ext = getFileExtension(file.name);
                          const isUploading = file.status === 'uploading';
                          const isDownloading = downloadingId === file.id;

                          return (
                            <tr
                              key={file.id}
                              className="group hover:bg-white/[0.03] transition-colors"
                            >
                              <td className="py-3.5 pl-5 pr-4 max-w-[320px] sm:max-w-[440px]">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-[4px] bg-white/[0.03] border border-[#fcfaf7]/10 flex items-center justify-center shrink-0 mt-0.5">
                                    {getFileTypeIcon(file)}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <button
                                      type="button"
                                      disabled={isUploading}
                                      onClick={() => setPreviewFile(file)}
                                      className="text-left text-sm font-medium text-[#fcfaf7] hover:text-[#d4ff3f] truncate block max-w-full transition-colors cursor-pointer disabled:cursor-default"
                                      title={file.name}
                                    >
                                      {file.name}
                                    </button>

                                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#fcfaf7]/50">
                                      <span>{file.folder}</span>
                                      {ext && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono text-[11px] text-[#fcfaf7]/45">
                                            {ext}
                                          </span>
                                        </>
                                      )}
                                      {isUploading && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="text-[#d4ff3f] font-medium">
                                            Uploading...
                                          </span>
                                        </>
                                      )}
                                      <span className="sm:hidden" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="sm:hidden tabular-nums">
                                        {formatUploadDate(file.createdAt)}
                                      </span>
                                    </div>

                                    {file.notes && (
                                      <p
                                        className="mt-1 text-xs text-[#fcfaf7]/45 truncate"
                                        title={file.notes}
                                      >
                                        {file.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                                <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/80">
                                  {formatFileSize(file.size)}
                                </span>
                              </td>

                              <td
                                className="py-3.5 px-4 text-right align-middle whitespace-nowrap hidden sm:table-cell"
                                title={formatUploadDateTime(file.createdAt)}
                              >
                                <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/55">
                                  {formatUploadDate(file.createdAt)}
                                </span>
                              </td>

                              <td className="py-3.5 pl-4 pr-5 text-right align-middle whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    disabled={isUploading}
                                    onClick={() => setPreviewFile(file)}
                                    title="View file"
                                    aria-label={`View ${file.name}`}
                                    className="p-2 text-[#fcfaf7]/50 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] transition-colors disabled:opacity-35 cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isUploading || isDownloading}
                                    onClick={() => void handleDownload(file)}
                                    title="Download file"
                                    aria-label={`Download ${file.name}`}
                                    className="p-2 text-[#fcfaf7]/50 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] transition-colors disabled:opacity-35 cursor-pointer"
                                  >
                                    {isDownloading ? (
                                      <Loader2 className="w-4 h-4 animate-spin text-[#d4ff3f]" />
                                    ) : (
                                      <Download className="w-4 h-4" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setDeletingFile(file)}
                                    title="Delete file"
                                    aria-label={`Delete ${file.name}`}
                                    className="p-2 text-[#fcfaf7]/50 hover:text-red-400 hover:bg-red-500/10 rounded-[4px] transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* File Preview & Delete Modals */}
      {selectedUser && (
        <>
          <FilePreviewModal
            uid={selectedUser.uid}
            file={previewFile}
            onClose={() => setPreviewFile(null)}
            onDownload={handleDownload}
          />
          <DeleteConfirmModal
            file={deletingFile}
            ownerEmail={selectedUser.email || selectedUser.displayName}
            onClose={() => setDeletingFile(null)}
            onConfirmDelete={handleConfirmDeleteFile}
          />
        </>
      )}

      <DeleteAccountModal
        targetUser={deletingAccount}
        onClose={() => setDeletingAccount(null)}
        onConfirmDelete={handleConfirmDeleteAccount}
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
