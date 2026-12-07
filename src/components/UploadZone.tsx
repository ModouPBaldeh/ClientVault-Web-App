import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileUp,
  FolderPlus,
  Loader2,
  X,
} from 'lucide-react';
import { formatFileSize } from '../lib/vaultService';
import { UploadTask, VAULT_LIMITS } from '../types';

interface UploadZoneProps {
  availableFolders: string[];
  defaultFolder: string;
  activeTasks: UploadTask[];
  onDismissTask: (tempId: string) => void;
  onUploadFiles: (files: File[], folder: string, notes: string) => void;
  onCreateFolder: (folderName: string) => Promise<string>;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function UploadZone({
  availableFolders,
  defaultFolder,
  activeTasks,
  onDismissTask,
  onUploadFiles,
  onCreateFolder,
  fileInputRef,
}: UploadZoneProps) {
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = fileInputRef || internalInputRef;

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string>(defaultFolder);
  const [customFolderMode, setCustomFolderMode] = useState(false);
  const [customFolderName, setCustomFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!customFolderMode) {
      setSelectedFolder(defaultFolder);
    }
  }, [defaultFolder, customFolderMode]);

  const handleCreateFolderSubmit = async () => {
    const trimmed = customFolderName.trim();
    if (!trimmed) {
      setFolderError('Enter a folder name first.');
      return;
    }

    setCreatingFolder(true);
    setFolderError(null);
    try {
      const createdName = await onCreateFolder(trimmed);
      setSelectedFolder(createdName);
      setCustomFolderName('');
      setCustomFolderMode(false);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Could not create folder.');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    let targetFolder = selectedFolder || 'General';
    if (customFolderMode && customFolderName.trim()) {
      const trimmed = customFolderName.trim().slice(0, VAULT_LIMITS.MAX_FOLDER_LENGTH);
      try {
        targetFolder = await onCreateFolder(trimmed);
      } catch {
        // Folder may already exist; still upload into it cleanly
        targetFolder = trimmed;
      }
      setSelectedFolder(targetFolder);
      setCustomFolderName('');
      setCustomFolderMode(false);
      setFolderError(null);
    }

    onUploadFiles(files, targetFolder, notes.trim());
    setNotes('');
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    void handleFilesSelected(e.dataTransfer.files);
  };

  return (
    <section
      aria-label="File upload area"
      className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] overflow-hidden"
    >
      {/* Upload Options Row */}
      <div className="px-5 py-3.5 border-b border-[#fcfaf7]/10 bg-[#161619] space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <label
              htmlFor="upload-folder-select"
              className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#fcfaf7]/50 whitespace-nowrap"
            >
              Folder
            </label>
            {!customFolderMode ? (
              <div className="flex items-center gap-2">
                <select
                  id="upload-folder-select"
                  value={selectedFolder}
                  onChange={(e) => setSelectedFolder(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium text-[#fcfaf7] bg-[#1c1c1f] border border-[#fcfaf7]/12 rounded-[4px] focus:outline-none focus:border-[#d4ff3f]"
                >
                  {availableFolders.map((folder) => (
                    <option key={folder} value={folder}>
                      {folder}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setCustomFolderMode(true);
                    setFolderError(null);
                  }}
                  title="Create a new folder"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#fcfaf7]/75 hover:text-[#d4ff3f] hover:bg-white/[0.04] rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  New Folder
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customFolderName}
                  onChange={(e) => {
                    setCustomFolderName(e.target.value);
                    if (folderError) setFolderError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleCreateFolderSubmit();
                    } else if (e.key === 'Escape') {
                      setCustomFolderMode(false);
                      setCustomFolderName('');
                      setFolderError(null);
                    }
                  }}
                  disabled={creatingFolder}
                  maxLength={VAULT_LIMITS.MAX_FOLDER_LENGTH}
                  placeholder="New folder name..."
                  autoFocus
                  className="w-44 px-2.5 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#d4ff3f] rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={creatingFolder}
                  onClick={() => void handleCreateFolderSubmit()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {creatingFolder ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Check className="w-3 h-3" />
                  )}
                  Create
                </button>
                <button
                  type="button"
                  disabled={creatingFolder}
                  onClick={() => {
                    setCustomFolderMode(false);
                    setCustomFolderName('');
                    setFolderError(null);
                  }}
                  className="px-2 py-1.5 text-xs text-[#fcfaf7]/55 hover:text-[#fcfaf7] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 flex items-center gap-2 min-w-0">
            <label htmlFor="upload-note-input" className="sr-only">
              Optional note for uploaded files
            </label>
            <input
              id="upload-note-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={VAULT_LIMITS.MAX_NOTES_LENGTH}
              placeholder="Add an optional note (e.g., Final homepage mockups v2)..."
              className="w-full px-3 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:outline-none focus:border-[#d4ff3f] focus:bg-white/[0.05] transition-colors"
            />
          </div>
        </div>

        {folderError && (
          <p className="text-xs text-red-300 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
            {folderError}
          </p>
        )}
      </div>

      {/* Dropzone Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Drag and drop files here or click to browse"
        className={`px-6 py-9 text-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#d4ff3f] ${
          isDragging
            ? 'bg-[#d4ff3f]/[0.07]'
            : 'bg-gradient-to-br from-[#1c1c1f] to-[#151518] hover:bg-white/[0.03]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => void handleFilesSelected(e.target.files)}
        />

        <div
          className={`mx-auto w-11 h-11 rounded-full border flex items-center justify-center mb-4 transition-colors ${
            isDragging
              ? 'border-[#d4ff3f] text-[#d4ff3f] bg-[#d4ff3f]/15'
              : 'border-[#d4ff3f]/40 text-[#d4ff3f] bg-[#d4ff3f]/5'
          }`}
        >
          <FileUp className="w-5 h-5" />
        </div>

        <p className="text-sm font-medium text-[#fcfaf7]">
          {isDragging ? (
            'Drop files to archive into your vault'
          ) : (
            <>
              Drag and drop files here, or{' '}
              <span className="text-[#d4ff3f] underline underline-offset-4 decoration-[#d4ff3f]/50">
                browse from your computer
              </span>
            </>
          )}
        </p>

        <p className="mt-2 font-mono text-[11px] text-[#fcfaf7]/45">
          PDFs · Images · Design Exports · Documents · Archives — Up to 15 MB per file
        </p>
      </div>

      {/* Active Upload Progress Queue */}
      {activeTasks.length > 0 && (
        <div className="border-t border-[#fcfaf7]/10 divide-y divide-[#fcfaf7]/10 bg-[#161619]">
          {activeTasks.map((task) => (
            <div key={task.tempId} className="px-5 py-3.5 flex items-center gap-3.5">
              <div className="shrink-0">
                {task.status === 'uploading' && (
                  <Loader2 className="w-4 h-4 text-[#d4ff3f] animate-spin" />
                )}
                {task.status === 'done' && (
                  <CheckCircle2 className="w-4 h-4 text-[#d4ff3f]" />
                )}
                {task.status === 'error' && (
                  <AlertCircle className="w-4 h-4 text-red-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#fcfaf7] truncate">{task.fileName}</p>
                  <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/55 shrink-0">
                    {task.status === 'uploading'
                      ? `${task.progress}%`
                      : task.status === 'done'
                        ? 'Uploaded'
                        : 'Failed'}
                  </span>
                </div>

                {task.status === 'uploading' && (
                  <div className="mt-2 h-1 w-full bg-[#fcfaf7]/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#d4ff3f] rounded-full transition-all duration-150"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                )}

                {task.status === 'error' && task.errorMessage && (
                  <p className="mt-1 text-xs text-red-300">{task.errorMessage}</p>
                )}

                {task.status === 'done' && (
                  <p className="mt-0.5 text-xs text-[#fcfaf7]/50">
                    {formatFileSize(task.fileSize)} · Saved to {task.folder}
                  </p>
                )}
              </div>

              {task.status !== 'uploading' && (
                <button
                  type="button"
                  onClick={() => onDismissTask(task.tempId)}
                  aria-label={`Dismiss ${task.fileName}`}
                  className="p-1 text-[#fcfaf7]/40 hover:text-[#fcfaf7] rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
