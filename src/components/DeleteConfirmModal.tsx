import React, { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { formatFileSize } from '../lib/vaultService';
import { VaultFile } from '../types';

interface DeleteConfirmModalProps {
  file: VaultFile | null;
  ownerEmail?: string;
  onClose: () => void;
  onConfirmDelete: (file: VaultFile) => Promise<void>;
}

export function DeleteConfirmModal({
  file,
  ownerEmail,
  onClose,
  onConfirmDelete,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!file) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, deleting, onClose]);

  if (!file) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirmDelete(file);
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
      aria-labelledby="delete-modal-title"
    >
      <div
        className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/15 rounded-[4px] shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-10 rounded-full border border-red-500/35 bg-red-500/10 text-red-400 flex items-center justify-center mb-4">
          <Trash2 className="w-4 h-4" />
        </div>

        <h2
          id="delete-modal-title"
          className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]"
        >
          Delete this file permanently?
        </h2>
        <p className="mt-2.5 text-sm text-[#fcfaf7]/60 leading-relaxed">
          <span className="font-medium text-[#fcfaf7] break-all">{file.name}</span>{' '}
          <span className="font-mono text-xs text-[#fcfaf7]/45 tabular-nums">
            ({formatFileSize(file.size)})
          </span>{' '}
          will be permanently removed from{' '}
          {ownerEmail ? (
            <>
              <span className="font-medium text-[#fcfaf7]">{ownerEmail}</span>&apos;s vault
            </>
          ) : (
            'your vault'
          )}{' '}
          and cannot be recovered.
        </p>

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
            Delete File
          </button>
        </div>
      </div>
    </div>
  );
}
