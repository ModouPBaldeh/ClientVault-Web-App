import React, { useEffect, useState } from 'react';
import { Loader2, UserX } from 'lucide-react';
import { AdminUserSummary, VAULT_LIMITS } from '../types';

interface DeleteAccountModalProps {
  targetUser: AdminUserSummary | null;
  onClose: () => void;
  onConfirmDelete: (targetUser: AdminUserSummary, reason: string) => Promise<void>;
}

export function DeleteAccountModal({
  targetUser,
  onClose,
  onConfirmDelete,
}: DeleteAccountModalProps) {
  const [reason, setReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!targetUser) return;
    setReason('');
  }, [targetUser]);

  useEffect(() => {
    if (!targetUser) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [targetUser, deleting, onClose]);

  if (!targetUser) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      await onConfirmDelete(targetUser, reason.trim());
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
      aria-labelledby="delete-account-modal-title"
    >
      <div
        className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/15 rounded-[4px] shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-10 rounded-full border border-red-500/35 bg-red-500/10 text-red-400 flex items-center justify-center mb-4">
          <UserX className="w-4 h-4" />
        </div>

        <h2
          id="delete-account-modal-title"
          className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]"
        >
          Delete this user account?
        </h2>

        <p className="mt-2.5 text-sm text-[#fcfaf7]/60 leading-relaxed">
          Removing{' '}
          <span className="font-medium text-[#fcfaf7] break-all">
            {targetUser.email || targetUser.displayName}
          </span>{' '}
          will permanently delete their profile, all custom folders, and{' '}
          <span className="font-mono text-xs tabular-nums text-[#fcfaf7]">
            {targetUser.fileCount} {targetUser.fileCount === 1 ? 'uploaded file' : 'uploaded files'}
          </span>
          . Their access to ClientVault will be revoked immediately.
        </p>

        <form onSubmit={handleConfirm} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="revocation-reason"
              className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              Compliance Reason (Optional)
            </label>
            <textarea
              id="revocation-reason"
              rows={2}
              maxLength={VAULT_LIMITS.MAX_REVOCATION_REASON_LENGTH}
              value={reason}
              disabled={deleting}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Violation of portal compliance rules"
              className="w-full px-3 py-2 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/12 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-red-400/70 resize-none transition-colors"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={deleting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#fcfaf7]/75 bg-transparent border border-[#fcfaf7]/15 rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-[4px] hover:bg-red-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? 'Deleting Account...' : 'Delete Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
