import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { VAULT_LIMITS, VaultFile } from '../types';

interface EditFileModalProps {
  file: VaultFile | null;
  availableFolders: string[];
  onClose: () => void;
  onSave: (fileId: string, updates: { name: string; folder: string; notes: string }) => Promise<void>;
}

export function EditFileModal({
  file,
  availableFolders,
  onClose,
  onSave,
}: EditFileModalProps) {
  const [name, setName] = useState('');
  const [folder, setFolder] = useState('General');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (file) {
      setName(file.name);
      setFolder(file.folder);
      setNotes(file.notes);
      setError(null);
    }
  }, [file]);

  useEffect(() => {
    if (!file) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, saving, onClose]);

  if (!file) return null;

  const folderOptions = availableFolders.includes(folder)
    ? availableFolders
    : [folder, ...availableFolders];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a file name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(file.id, {
        name: name.trim(),
        folder: folder.trim() || 'General',
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save file details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[3px]"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-file-title"
    >
      <div
        className="w-full max-w-md bg-[#1c1c1f] border border-[#fcfaf7]/15 rounded-[4px] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#fcfaf7]/10 bg-[#161619] flex items-center justify-between">
          <h2 id="edit-file-title" className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
            Edit File Details
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-[#fcfaf7]/45 hover:text-[#fcfaf7] rounded-[4px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-[4px] border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="edit-file-name"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              File Name
            </label>
            <input
              id="edit-file-name"
              type="text"
              required
              maxLength={VAULT_LIMITS.MAX_FILENAME_LENGTH}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05]"
            />
          </div>

          <div>
            <label
              htmlFor="edit-file-folder"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              Folder
            </label>
            <select
              id="edit-file-folder"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm text-[#fcfaf7] bg-[#18181b] border border-[#fcfaf7]/10 rounded-[4px] focus:outline-none focus:border-[#d4ff3f]"
            >
              {folderOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-file-notes"
              className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 mb-2"
            >
              Notes (Optional)
            </label>
            <textarea
              id="edit-file-notes"
              rows={3}
              maxLength={VAULT_LIMITS.MAX_NOTES_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add project context or version notes..."
              className="w-full px-3.5 py-2.5 text-sm text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/30 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#fcfaf7]/75 bg-transparent border border-[#fcfaf7]/15 rounded-[4px] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#000000] bg-[#d4ff3f] rounded-[4px] hover:bg-[#e1ff73] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
