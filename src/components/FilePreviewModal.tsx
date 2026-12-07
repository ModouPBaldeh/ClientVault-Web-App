import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import {
  downloadVaultFileBlob,
  formatFileSize,
  formatUploadDateTime,
  getFileExtension,
} from '../lib/vaultService';
import { VaultFile } from '../types';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface FilePreviewModalProps {
  uid: string;
  file: VaultFile | null;
  onClose: () => void;
  onDownload: (file: VaultFile) => void;
}

function isImageType(mime: string, name: string): boolean {
  if (mime.startsWith('image/') && !mime.includes('photoshop')) {
    return true;
  }
  const ext = getFileExtension(name).toLowerCase();
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext);
}

function isPdfType(mime: string, name: string): boolean {
  return mime === 'application/pdf' || getFileExtension(name).toLowerCase() === 'pdf';
}

function isVideoType(mime: string, name: string): boolean {
  if (mime.startsWith('video/')) return true;
  const ext = getFileExtension(name).toLowerCase();
  return ['mp4', 'webm', 'mov', 'ogg'].includes(ext);
}

function isAudioType(mime: string, name: string): boolean {
  if (mime.startsWith('audio/')) return true;
  const ext = getFileExtension(name).toLowerCase();
  return ['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(ext);
}

function isTextType(mime: string, name: string): boolean {
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript'
  ) {
    return true;
  }
  const ext = getFileExtension(name).toLowerCase();
  return ['txt', 'md', 'csv', 'json', 'xml', 'html', 'css', 'js', 'ts', 'tsx', 'yml', 'yaml'].includes(ext);
}

export function FilePreviewModal({
  uid,
  file,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, onClose]);

  useEffect(() => {
    if (!file) return;

    let cancelled = false;
    let createdUrl: string | null = null;

    const loadPreview = async () => {
      setLoading(true);
      setError(null);
      setObjectUrl(null);
      setPdfBuffer(null);
      setTextContent(null);

      const isPdf = isPdfType(file.mimeType, file.name);
      const isImg = isImageType(file.mimeType, file.name);
      const isVid = isVideoType(file.mimeType, file.name);
      const isAud = isAudioType(file.mimeType, file.name);
      const isTxt = isTextType(file.mimeType, file.name);

      if (!isPdf && !isImg && !isVid && !isAud && !isTxt) {
        setLoading(false);
        return;
      }

      try {
        const blob = await downloadVaultFileBlob(uid, file);
        if (cancelled) return;

        if (isPdf) {
          const buffer = await blob.arrayBuffer();
          if (!cancelled) {
            setPdfBuffer(buffer);
          }
        } else if (isImg || isVid || isAud) {
          createdUrl = URL.createObjectURL(blob);
          setObjectUrl(createdUrl);
        } else if (isTxt) {
          const text = await blob.text();
          if (!cancelled) {
            setTextContent(text.slice(0, 120000));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? 'Could not load a preview for this file. You can still download it below.'
              : 'Could not load preview.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadPreview();

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [uid, file]);

  if (!file) return null;

  const ext = getFileExtension(file.name) || 'FILE';
  const isPdf = isPdfType(file.mimeType, file.name);
  const isImg = isImageType(file.mimeType, file.name);
  const isVid = isVideoType(file.mimeType, file.name);
  const isAud = isAudioType(file.mimeType, file.name);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#1c1c1f] border border-[#fcfaf7]/15 rounded-[4px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#fcfaf7]/10 bg-[#161619] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="preview-modal-title"
              className="text-base font-medium text-[#fcfaf7] truncate"
            >
              {file.name}
            </h2>
            <p className="mt-1 text-xs text-[#fcfaf7]/50 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{file.folder}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatFileSize(file.size)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Uploaded {formatUploadDateTime(file.createdAt)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 text-[#fcfaf7]/50 hover:text-[#fcfaf7] hover:bg-white/[0.06] rounded-[4px] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Notes */}
        {file.notes && (
          <div className="px-6 py-3 bg-[#18181b] border-b border-[#fcfaf7]/10 text-xs text-[#fcfaf7]/70 shrink-0">
            <span className="font-mono uppercase tracking-[0.08em] text-[10px] text-[#fcfaf7]/45 mr-2">
              Note
            </span>
            {file.notes}
          </div>
        )}

        {/* Preview Canvas */}
        <div className="flex-1 overflow-auto bg-[#111113] flex items-center justify-center p-5 min-h-[340px]">
          {loading ? (
            <div className="flex flex-col items-center gap-3 text-[#fcfaf7]/60">
              <Loader2 className="w-6 h-6 animate-spin text-[#d4ff3f]" />
              <p className="text-sm">Loading preview...</p>
            </div>
          ) : error ? (
            <div className="text-center max-w-sm">
              <AlertCircle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
              <p className="text-sm text-[#fcfaf7]/75">{error}</p>
            </div>
          ) : isPdf && pdfBuffer ? (
            <PdfCanvasViewer data={pdfBuffer} fileName={file.name} />
          ) : objectUrl && isImg ? (
            <img
              src={objectUrl}
              alt={file.name}
              className="max-w-full max-h-[68vh] object-contain rounded-[4px] border border-[#fcfaf7]/10 bg-[#1c1c1f]"
            />
          ) : objectUrl && isVid ? (
            <video
              src={objectUrl}
              controls
              className="max-w-full max-h-[68vh] rounded-[4px] border border-[#fcfaf7]/10 bg-black"
            />
          ) : objectUrl && isAud ? (
            <div className="w-full max-w-md bg-[#161619] border border-[#fcfaf7]/10 rounded-[4px] p-6 text-center space-y-4">
              <p className="text-sm font-medium text-[#fcfaf7] truncate">{file.name}</p>
              <audio src={objectUrl} controls className="w-full" />
            </div>
          ) : textContent !== null ? (
            <pre className="w-full h-[62vh] overflow-auto p-5 bg-[#161619] border border-[#fcfaf7]/10 rounded-[4px] font-mono text-xs text-[#fcfaf7]/85 leading-relaxed whitespace-pre-wrap break-words">
              {textContent || '(Empty file)'}
            </pre>
          ) : (
            <div className="text-center max-w-sm py-8">
              <div className="w-14 h-14 mx-auto rounded-full border border-[#fcfaf7]/15 bg-[#1c1c1f] flex items-center justify-center text-[#d4ff3f] mb-4">
                <FileText className="w-6 h-6" />
              </div>
              <p className="font-editorial italic font-semibold text-2xl text-[#fcfaf7]">
                No inline preview for {ext} files
              </p>
              <p className="mt-2 text-xs text-[#fcfaf7]/55 leading-relaxed">
                This file is safely stored in your vault. Download a copy to open it in your
                preferred desktop application.
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#000000] bg-[#d4ff3f] hover:bg-[#e1ff73] rounded-[4px] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download {file.name}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
