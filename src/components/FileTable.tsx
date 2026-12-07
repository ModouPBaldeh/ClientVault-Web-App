import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  File as FileIcon,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatFileSize,
  formatUploadDate,
  getFileExtension,
} from '../lib/vaultService';
import { SortDirection, SortField, VaultFile } from '../types';

interface FileTableProps {
  files: VaultFile[];
  totalUnfilteredCount: number;
  loading: boolean;
  searchQuery: string;
  selectedFolder: string;
  sortField: SortField;
  sortDirection: SortDirection;
  downloadingId: string | null;
  onSearchChange: (q: string) => void;
  onClearFilters: () => void;
  onToggleSort: (field: SortField) => void;
  onPreview: (file: VaultFile) => void;
  onDownload: (file: VaultFile) => void;
  onEdit: (file: VaultFile) => void;
  onDelete: (file: VaultFile) => void;
  onTriggerUpload: () => void;
  canDeleteSelectedFolder?: boolean;
  onDeleteSelectedFolder?: () => void;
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

export function FileTable({
  files,
  totalUnfilteredCount,
  loading,
  searchQuery,
  selectedFolder,
  sortField,
  sortDirection,
  downloadingId,
  onSearchChange,
  onClearFilters,
  onToggleSort,
  onPreview,
  onDownload,
  onEdit,
  onDelete,
  onTriggerUpload,
  canDeleteSelectedFolder,
  onDeleteSelectedFolder,
}: FileTableProps) {
  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-[#fcfaf7]/30" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#d4ff3f]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#d4ff3f]" />
    );
  };

  return (
    <section
      aria-label="Uploaded files"
      className="bg-[#1c1c1f] border border-[#fcfaf7]/10 rounded-[4px] overflow-hidden"
    >
      {/* Table Header Bar */}
      <div className="px-5 py-4 border-b border-[#fcfaf7]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#161619]">
        <div className="flex items-center gap-3 min-w-0 flex-wrap">
          <h2 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7] leading-none truncate">
            {selectedFolder === 'all' ? 'Uploaded Files' : selectedFolder}
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/45 shrink-0">
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
          {canDeleteSelectedFolder && onDeleteSelectedFolder && (
            <button
              type="button"
              onClick={onDeleteSelectedFolder}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-red-300/90 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              Delete Folder
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#fcfaf7]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files or notes..."
            aria-label="Search uploaded files"
            className="w-full pl-9 pr-3 py-1.5 text-xs text-[#fcfaf7] bg-white/[0.03] border border-[#fcfaf7]/10 rounded-[4px] placeholder:text-[#fcfaf7]/35 focus:bg-white/[0.05] focus:outline-none focus:border-[#d4ff3f] transition-colors"
          />
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div
          className="divide-y divide-[#fcfaf7]/10"
          aria-busy="true"
          aria-label="Loading files"
        >
          {[0, 1, 2, 3].map((row) => (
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
              <div className="h-7 w-24 bg-white/[0.05] rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : files.length === 0 ? (
        /* Empty States */
        <div className="px-6 py-16 text-center">
          <div className="mx-auto w-12 h-12 rounded-full border border-[#fcfaf7]/15 bg-white/[0.03] text-[#fcfaf7]/55 flex items-center justify-center mb-4">
            <FolderOpen className="w-5 h-5" />
          </div>

          {totalUnfilteredCount === 0 ? (
            <>
              <h3 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
                Your archive is ready for its first file
              </h3>
              <p className="mt-2 text-xs text-[#fcfaf7]/55 max-w-sm mx-auto leading-relaxed">
                Upload design mockups, brand guidelines, contracts, or invoices using the upload
                area above to keep everything securely organized.
              </p>
              <button
                type="button"
                onClick={onTriggerUpload}
                className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Your First File
              </button>
            </>
          ) : (
            <>
              <h3 className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
                No files match your current view
              </h3>
              <p className="mt-2 text-xs text-[#fcfaf7]/55 max-w-sm mx-auto">
                {searchQuery
                  ? `No files matched "${searchQuery}". Try another keyword or clear your filters.`
                  : `There are no files inside "${selectedFolder}" yet.`}
              </p>
              <div className="mt-6 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="px-3.5 py-2 text-xs font-medium text-[#fcfaf7] bg-transparent border border-[#fcfaf7]/15 hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer"
                >
                  Show All Files
                </button>
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload File
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        /* Populated High-Density Data Table */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#fcfaf7]/10 bg-[#18181b] font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#fcfaf7]/45">
                <th scope="col" className="py-3 pl-5 pr-4 font-normal">
                  <button
                    type="button"
                    onClick={() => onToggleSort('name')}
                    className="inline-flex items-center gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    File Name
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th scope="col" className="py-3 px-4 text-right w-32 font-normal">
                  <button
                    type="button"
                    onClick={() => onToggleSort('size')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                  >
                    File Size
                    {renderSortIcon('size')}
                  </button>
                </th>
                <th scope="col" className="py-3 px-4 text-right w-36 hidden sm:table-cell font-normal">
                  <button
                    type="button"
                    onClick={() => onToggleSort('createdAt')}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-[#fcfaf7] transition-colors cursor-pointer whitespace-nowrap ml-auto"
                  >
                    Upload Date
                    {renderSortIcon('createdAt')}
                  </button>
                </th>
                <th scope="col" className="py-3 pl-4 pr-5 text-right w-40 font-normal">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#fcfaf7]/10 text-sm">
              {files.map((file) => {
                const ext = getFileExtension(file.name);
                const isUploading = file.status === 'uploading';
                const isDownloading = downloadingId === file.id;

                return (
                  <tr
                    key={file.id}
                    className="group hover:bg-white/[0.03] transition-colors"
                  >
                    {/* File Name + Clean Unboxed Metadata */}
                    <td className="py-3.5 pl-5 pr-4 max-w-[320px] sm:max-w-[440px]">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-[4px] bg-white/[0.03] border border-[#fcfaf7]/10 flex items-center justify-center shrink-0 mt-0.5">
                          {getFileTypeIcon(file)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            disabled={isUploading}
                            onClick={() => onPreview(file)}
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
                                <span className="text-[#d4ff3f] font-medium">Uploading...</span>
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

                    {/* File Size */}
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                      <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/80">
                        {formatFileSize(file.size)}
                      </span>
                    </td>

                    {/* Upload Date */}
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap hidden sm:table-cell">
                      <span className="font-mono text-xs tabular-nums text-[#fcfaf7]/55">
                        {formatUploadDate(file.createdAt)}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 pl-4 pr-5 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => onPreview(file)}
                          title="View file"
                          aria-label={`View ${file.name}`}
                          className="p-2 text-[#fcfaf7]/50 hover:text-[#d4ff3f] hover:bg-white/[0.06] rounded-[4px] transition-colors disabled:opacity-35 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          disabled={isUploading || isDownloading}
                          onClick={() => onDownload(file)}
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
                          disabled={isUploading}
                          onClick={() => onEdit(file)}
                          title="Edit file details"
                          aria-label={`Edit ${file.name}`}
                          className="p-2 text-[#fcfaf7]/50 hover:text-[#fcfaf7] hover:bg-white/[0.06] rounded-[4px] transition-colors disabled:opacity-35 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDelete(file)}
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
  );
}
