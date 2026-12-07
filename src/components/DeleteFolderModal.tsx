import React, { useEffect, useState } from 'react';
import { FolderMinus, Loader2 } from 'lucide-react';

export type FolderDeleteStrategy = 'move-to-general' | 'delete-files';

export interface FolderToDelete {
  name: string;
  count: number;
  customId?: string;
}

interface DeleteFolderModalProps {
  folder: FolderToDelete | null;
  onClose: () => void;
  onConfirmDelete: (folder: FolderToDelete, strategy: FolderDeleteStrategy) => Promise<void>;
}

export function DeleteFolderModal({
  folder,
  onClose,
  onConfirmDelete,
}: DeleteFolderModalProps) {
  const [strategy, setStrategy] = useState<FolderDeleteStrategy>('move-to-general');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (folder) {
      setStrategy('move-to-general');
    }
  }, [folder]);

  useEffect(() => {
    if (!folder) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [folder, deleting, onClose]);

  if (!folder) return null;

  const hasFiles = folder.count > 0;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirmDelete(folder, strategy);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[3px]"
      onClick={() => !deleting && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-folder-modal-title"
    >
      <div
        className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/15 rounded-[4px] shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-10 rounded-full border border-red-500/35 bg-red-500/10 text-red-400 flex items-center justify-center mb-4">
          <FolderMinus className="w-4 h-4" />
        </div>

        <h2
          id="delete-folder-modal-title"
          className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]"
        >
          Delete folder &ldquo;{folder.name}&rdquo;?
        </h2>

        {!hasFiles ? (
          <p className="mt-2.5 text-sm text-[#fcfaf7]/60 leading-relaxed">
            This folder is empty and will be removed from your vault. You can create a new
            folder with the same name anytime.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-[#fcfaf7]/60 leading-relaxed">
              This folder currently contains{' '}
              <span className="font-mono text-[#fcfaf7] tabular-nums">
                {folder.count} {folder.count === 1 ? 'file' : 'files'}
              </span>
              . Choose what should happen to {folder.count === 1 ? 'it' : 'them'}:
            </p>

            <div className="space-y-2.5" role="radiogroup" aria-label="Files handling option">
              <label
                className={`flex items-start gap-3 p-3.5 rounded-[4px] border cursor-pointer transition-colors ${
                  strategy === 'move-to-general'
                    ? 'border-[#d4ff3f] bg-[#d4ff3f]/[0.06]'
                    : 'border-[#fcfaf7]/10 bg-white/[0.02] hover:border-[#fcfaf7]/20'
                }`}
              >
                <input
                  type="radio"
                  name="folder-delete-strategy"
                  value="move-to-general"
                  checked={strategy === 'move-to-general'}
                  onChange={() => setStrategy('move-to-general')}
                  className="mt-0.5 accent-[#d4ff3f]"
                />
                <div>
                  <p className="text-xs font-semibold text-[#fcfaf7]">
                    Keep files and move to General
                  </p>
                  <p className="mt-0.5 text-xs text-[#fcfaf7]/50">
                    Removes the folder while keeping all uploaded files safe in General.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-[4px] border cursor-pointer transition-colors ${
                  strategy === 'delete-files'
                    ? 'border-red-500/70 bg-red-500/10'
                    : 'border-[#fcfaf7]/10 bg-white/[0.02] hover:border-[#fcfaf7]/20'
                }`}
              >
                <input
                  type="radio"
                  name="folder-delete-strategy"
                  value="delete-files"
                  checked={strategy === 'delete-files'}
                  onChange={() => setStrategy('delete-files')}
                  className="mt-0.5 accent-red-500"
                />
                <div>
                  <p className="text-xs font-semibold text-red-200">
                    Delete folder and all files inside
                  </p>
                  <p className="mt-0.5 text-xs text-[#fcfaf7]/50">
                    Permanently deletes the folder and every file inside it. Cannot be undone.
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#fcfaf7]/75 bg-transparent border border-[#fcfaf7]/15 rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-[4px] hover:bg-red-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {hasFiles && strategy === 'delete-files'
              ? 'Delete Folder & Files'
              : 'Delete Folder'}
          </button>
        </div>
      </div>
    </div>
  );
}
