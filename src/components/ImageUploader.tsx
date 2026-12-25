import React, { useRef, useState } from 'react';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { AlertCircle, ImagePlus, Link2, Star, Trash2, UploadCloud } from 'lucide-react';
import { storage } from '../lib/firebase';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_URL_LENGTH = 1000;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

type UploadMode = 'url' | 'upload';

interface ImageUploaderProps {
  folderPath: string;
  images: string[];
  primaryIndex: number;
  maxImages?: number;
  onChange: (images: string[], primaryIndex: number) => void;
  label?: string;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  folderPath,
  images,
  primaryIndex,
  maxImages = 6,
  onChange,
  label = 'Material Photographs',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<UploadMode>('url');
  const [urlInput, setUrlInput] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  const handleAddUrl = () => {
    setError('');
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Paste a direct https:// image URL first.');
      return;
    }
    if (images.length >= maxImages) {
      setError(
        maxImages === 1
          ? 'Remove the current image before adding a new one.'
          : `Maximum ${maxImages} images allowed per listing.`
      );
      return;
    }
    if (trimmed.toLowerCase().startsWith('data:')) {
      setError('Inline data/base64 images are not supported. Paste a public https:// image link.');
      return;
    }
    if (!trimmed.startsWith('https://')) {
      setError('Image URL must start with https://');
      return;
    }
    if (trimmed.length > MAX_URL_LENGTH) {
      setError(`Image URL must be under ${MAX_URL_LENGTH} characters.`);
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') {
        setError('Image URL must use https://');
        return;
      }
    } catch {
      setError('Enter a valid web URL starting with https://');
      return;
    }
    if (images.includes(trimmed)) {
      setError('This image URL has already been added.');
      return;
    }

    const next = [...images, trimmed];
    onChange(next, maxImages === 1 ? 0 : Math.min(primaryIndex, next.length - 1));
    setUrlInput('');
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');

    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxImages} images allowed.`);
      return;
    }

    const picked = Array.from(files).slice(0, remaining);
    for (const file of picked) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError('Only JPG, PNG, and WebP images are supported.');
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB file size limit.`);
        return;
      }
    }

    setUploading(true);
    const uploaded: string[] = [];

    try {
      for (const file of picked) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storageRef = ref(storage, `${folderPath}/${Date.now()}_${cleanName}`);
        const task = uploadBytesResumable(storageRef, file, {
          contentType: file.type,
        });

        const url = await new Promise<string>((resolve, reject) => {
          task.on(
            'state_changed',
            (snap) => {
              const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
              setProgress(pct);
            },
            (err) => reject(err),
            async () => {
              try {
                const dl = await getDownloadURL(task.snapshot.ref);
                resolve(dl);
              } catch (dlErr) {
                reject(dlErr);
              }
            }
          );
        });
        uploaded.push(url);
      }

      const next = [...images, ...uploaded];
      onChange(next, Math.min(primaryIndex, next.length - 1));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('storage/unauthorized') ||
        msg.includes('storage/bucket-not-found') ||
        msg.includes('storage/unknown') ||
        msg.includes('storage/retry-limit-exceeded') ||
        msg.toLowerCase().includes('billing') ||
        msg.toLowerCase().includes('permission')
      ) {
        setError(
          'Firebase Storage upload is unavailable (requires Blaze billing and deployed storage.rules). Switch to the "Image URL" tab to add photos for free.'
        );
      } else {
        setError(`Upload failed: ${msg}. You can add photos using the "Image URL" tab instead.`);
      }
    } finally {
      setUploading(false);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removeImage = (idx: number) => {
    const removed = images[idx];
    const next = images.filter((_, i) => i !== idx);
    const nextPrimary =
      next.length === 0
        ? 0
        : idx === primaryIndex
        ? 0
        : idx < primaryIndex
        ? primaryIndex - 1
        : primaryIndex;
    if (removed && brokenUrls[removed]) {
      setBrokenUrls((prev) => {
        const copy = { ...prev };
        delete copy[removed];
        return copy;
      });
    }
    onChange(next, nextPrimary);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-[#174C32]">{label}</label>
        <span className="text-xs text-[#20372A]/60 tabular-nums">
          {images.length} / {maxImages} added
        </span>
      </div>

      {/* Mode toggle */}
      <div className="inline-flex rounded-lg border border-[#D8E2D4] bg-white p-0.5 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode('url');
            setError('');
          }}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
            mode === 'url'
              ? 'bg-[#174C32] text-white'
              : 'text-[#20372A]/75 hover:text-[#174C32]'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Image URL
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('upload');
            setError('');
          }}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
            mode === 'upload'
              ? 'bg-[#174C32] text-white'
              : 'text-[#20372A]/75 hover:text-[#174C32]'
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5" />
          Storage Upload
        </button>
      </div>

      {mode === 'url' ? (
        <div className="rounded-xl border border-[#D8E2D4] bg-[#E9F0E5]/35 p-4 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddUrl();
                }
              }}
              placeholder="https://example.com/photo.jpg"
              disabled={images.length >= maxImages}
              className="flex-1 rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32] disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              disabled={images.length >= maxImages}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#174C32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              <ImagePlus className="h-4 w-4" />
              Add Image
            </button>
          </div>
          <p className="text-xs text-[#20372A]/70 leading-relaxed">
            {maxImages > 1
              ? 'Works without Firebase Storage billing. Paste any public https:// image link — or leave empty and RawLoop will display a matching Tripura category photo automatically.'
              : 'Works without Firebase Storage billing. Paste any public https:// image link.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[#20372A]/75 rounded-lg border border-[#C6A45B]/40 bg-[#FAF9F3] px-3 py-2">
            Direct file uploads require Firebase Storage (Blaze billing plan). If you haven&apos;t
            enabled Storage yet, use the <strong className="text-[#174C32]">Image URL</strong> tab
            instead.
          </p>
          <div
            onClick={() => !uploading && inputRef.current?.click()}
            className={`rounded-xl border border-dashed border-[#174C32]/35 bg-[#E9F0E5]/40 p-5 text-center transition-colors ${
              uploading ? 'opacity-70 cursor-wait' : 'hover:bg-[#E9F0E5]/70 cursor-pointer'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple={maxImages > 1}
              onChange={(e) => void handleFiles(e.target.files)}
              className="hidden"
            />
            {uploading ? (
              <div className="space-y-2">
                <UploadCloud className="h-6 w-6 text-[#174C32] mx-auto" />
                <p className="text-sm font-medium text-[#174C32]">
                  Uploading to Firebase Storage… {progress ?? 0}%
                </p>
                <div className="w-full max-w-xs mx-auto h-1.5 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full bg-[#35A853] transition-all"
                    style={{ width: `${progress ?? 5}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <ImagePlus className="h-6 w-6 text-[#174C32] mx-auto" />
                <p className="text-sm font-medium text-[#174C32]">
                  Tap or click to upload photos
                </p>
                <p className="text-xs text-[#20372A]/65">
                  JPG, PNG, or WebP &middot; max 5 MB each &middot; requires Blaze Storage
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((url, idx) => {
            const isBroken = Boolean(brokenUrls[url]);
            return (
              <div
                key={`${url}-${idx}`}
                className={`relative rounded-lg overflow-hidden border bg-white aspect-[4/3] ${
                  idx === primaryIndex && maxImages > 1
                    ? 'border-[#174C32] ring-2 ring-[#35A853]/40'
                    : 'border-[#D8E2D4]'
                }`}
              >
                {isBroken ? (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-[#FAF9F3] p-3 text-center gap-1">
                    <AlertCircle className="h-5 w-5 text-amber-700" />
                    <span className="text-[11px] font-medium text-[#20372A]/75 leading-tight">
                      Preview failed — verify link
                    </span>
                  </div>
                ) : (
                  <img
                    src={url}
                    alt={`Uploaded preview ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenUrls((prev) => ({ ...prev, [url]: true }))}
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 flex items-center justify-between">
                  {maxImages > 1 ? (
                    <button
                      type="button"
                      onClick={() => onChange(images, idx)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:text-[#C6A45B] cursor-pointer"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          idx === primaryIndex ? 'fill-[#C6A45B] text-[#C6A45B]' : ''
                        }`}
                      />
                      {idx === primaryIndex ? 'Primary' : 'Set cover'}
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-white/90">Selected</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    aria-label="Remove image"
                    className="p-1 text-white/90 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
