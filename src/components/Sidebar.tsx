import React, { useState } from 'react';
import {
  Check,
  Files,
  Folder,
  FolderPlus,
  Loader2,
  Lock,
  LogOut,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatFileSize } from '../lib/vaultService';
import { UserProfile, VAULT_LIMITS } from '../types';

export type ActiveSection = 'files' | 'settings';

export interface FolderSummary {
  name: string;
  count: number;
  customId?: string;
  isCustom?: boolean;
}

interface SidebarProps {
  profile: UserProfile;
  activeSection: ActiveSection;
  selectedFolder: string;
  folders: FolderSummary[];
  totalFilesCount: number;
  totalUsedBytes: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectFiles: (folder: string) => void;
  onSelectSettings: () => void;
  onCreateFolder: (folderName: string) => Promise<string>;
  onRequestDeleteFolder: (folder: FolderSummary) => void;
  onSignOut: () => void;
  isAdmin?: boolean;
  onOpenAdminView?: () => void;
}

export function Sidebar({
  profile,
  activeSection,
  selectedFolder,
  folders,
  totalFilesCount,
  totalUsedBytes,
  mobileOpen,
  onCloseMobile,
  onSelectFiles,
  onSelectSettings,
  onCreateFolder,
  onRequestDeleteFolder,
  onSignOut,
  isAdmin,
  onOpenAdminView,
}: SidebarProps) {
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creating, setCreating] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);

  const usagePercent = Math.min(
    100,
    Math.round((totalUsedBytes / VAULT_LIMITS.MAX_VAULT_STORAGE_BYTES) * 100)
  );

  const initials = (profile.displayName || profile.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      setFolderError('Enter a name.');
      return;
    }

    setCreating(true);
    setFolderError(null);
    try {
      const created = await onCreateFolder(trimmed);
      setNewFolderName('');
      setAddingFolder(false);
      onSelectFiles(created);
      onCloseMobile();
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not create folder.');
    } finally {
      setCreating(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#161619] text-[#fcfaf7] border-r border-[#fcfaf7]/10 select-none">
      {/* Brand Lockup */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#fcfaf7]/10 shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full border-[1.5px] border-[#d4ff3f] flex items-center justify-center text-[#d4ff3f] shrink-0">
            <Lock className="w-3.5 h-3.5" strokeWidth={2.25} />
          </div>
          <span className="font-mono text-sm tracking-[-0.02em] text-[#fcfaf7] whitespace-nowrap truncate">
            CLIENTVAULT
          </span>
          {isAdmin && (
            <span className="px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#000000] bg-[#d4ff3f] rounded-[4px] shrink-0">
              Admin
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="lg:hidden p-1.5 text-[#fcfaf7]/55 hover:text-[#fcfaf7] rounded-[4px] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-6 space-y-7" aria-label="Primary navigation">
        {isAdmin && onOpenAdminView && (
          <div className="space-y-1">
            <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/40">
              Administration
            </p>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenAdminView();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-[4px] text-[#fcfaf7]/75 hover:bg-white/[0.04] hover:text-[#d4ff3f] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#d4ff3f]" />
              <span className="truncate">Admin Directory</span>
            </button>
          </div>
        )}

        <div className="space-y-1">
          <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/40">
            Workspace
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectFiles('all');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-[4px] transition-colors cursor-pointer ${
              activeSection === 'files' && selectedFolder === 'all'
                ? 'bg-[#d4ff3f]/12 text-[#fcfaf7] font-medium'
                : 'text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7]'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Files
                className={`w-4 h-4 shrink-0 ${
                  activeSection === 'files' && selectedFolder === 'all'
                    ? 'text-[#d4ff3f]'
                    : 'text-[#fcfaf7]/45'
                }`}
              />
              <span className="truncate">All Files</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45">
              {totalFilesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSettings();
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-[4px] transition-colors cursor-pointer ${
              activeSection === 'settings'
                ? 'bg-[#d4ff3f]/12 text-[#fcfaf7] font-medium'
                : 'text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7]'
            }`}
          >
            <Settings
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'settings' ? 'text-[#d4ff3f]' : 'text-[#fcfaf7]/45'
              }`}
            />
            <span className="truncate">Account Settings</span>
          </button>
        </div>

        {/* Project Folders */}
        <div className="space-y-1">
          <div className="px-3 pb-2 flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#fcfaf7]/40">
              Folders
            </p>
            <button
              type="button"
              onClick={() => {
                setAddingFolder((prev) => !prev);
                setNewFolderName('');
                setFolderError(null);
              }}
              className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#fcfaf7]/55 hover:text-[#d4ff3f] transition-colors cursor-pointer"
              title="Create a new folder"
            >
              <FolderPlus className="w-3 h-3" />
              New
            </button>
          </div>

          {addingFolder && (
            <form onSubmit={handleCreateSubmit} className="px-2 pb-2 space-y-1.5">
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => {
                    setNewFolderName(e.target.value);
                    if (folderError) setFolderError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingFolder(false);
                      setNewFolderName('');
                      setFolderError(null);
                    }
                  }}
                  disabled={creating}
                  maxLength={VAULT_LIMITS.MAX_FOLDER_LENGTH}
                  placeholder="Folder name..."
                  autoFocus
                  className="min-w-0 flex-1 px-2.5 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.04] border border-[#d4ff3f] rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={creating}
                  aria-label="Create folder"
                  className="p-1.5 bg-[#d4ff3f] hover:bg-[#e1ff73] text-[#000000] rounded-[4px] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
                >
                  {creating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setAddingFolder(false);
                    setNewFolderName('');
                    setFolderError(null);
                  }}
                  aria-label="Cancel creating folder"
                  className="p-1.5 text-[#fcfaf7]/45 hover:text-[#fcfaf7] rounded-[4px] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {folderError && <p className="text-[11px] text-red-300 px-0.5">{folderError}</p>}
            </form>
          )}

          {folders.map((folder) => {
            const isActive = activeSection === 'files' && selectedFolder === folder.name;
            const canDelete = Boolean(folder.isCustom);

            return (
              <div
                key={folder.name}
                className={`group flex items-center rounded-[4px] transition-colors ${
                  isActive
                    ? 'bg-[#d4ff3f]/12 text-[#fcfaf7] font-medium'
                    : 'text-[#fcfaf7]/65 hover:bg-white/[0.04] hover:text-[#fcfaf7]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectFiles(folder.name);
                    onCloseMobile();
                  }}
                  className="flex-1 min-w-0 flex items-center justify-between px-3 py-2 text-sm text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Folder
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#d4ff3f]' : 'text-[#fcfaf7]/40'
                      }`}
                    />
                    <span className="truncate">{folder.name}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45 ml-2">
                    {folder.count}
                  </span>
                </button>

                {canDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDeleteFolder(folder);
                    }}
                    title={`Delete folder "${folder.name}"`}
                    aria-label={`Delete folder ${folder.name}`}
                    className="pr-2.5 pl-1 py-2 text-[#fcfaf7]/35 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Bottom Storage & Account Footer */}
      <div className="p-4 border-t border-[#fcfaf7]/10 space-y-4 shrink-0">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-2">
            <span className="font-mono uppercase tracking-[0.08em] text-[#fcfaf7]/45">
              Storage
            </span>
            <span className="font-mono tabular-nums text-[#fcfaf7]/70">
              {formatFileSize(totalUsedBytes)} / 100 MB
            </span>
          </div>
          <div className="h-1 w-full bg-[#fcfaf7]/10 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                usagePercent >= 90 ? 'bg-amber-400' : 'bg-[#d4ff3f]'
              }`}
              style={{ width: `${Math.max(usagePercent, totalUsedBytes > 0 ? 3 : 0)}%` }}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#fcfaf7]/10">
          <div className="flex items-center gap-3 mb-3.5">
            <div className="w-8 h-8 rounded-full bg-[#1c1c1f] border border-[#d4ff3f]/35 font-mono text-xs font-medium text-[#d4ff3f] flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#fcfaf7] truncate">{profile.displayName}</p>
              <p className="text-xs text-[#fcfaf7]/45 truncate">{profile.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#fcfaf7]/75 bg-transparent hover:bg-white/[0.06] hover:text-[#fcfaf7] border border-[#fcfaf7]/12 rounded-[4px] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
