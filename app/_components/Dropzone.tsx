"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { cva } from "class-variance-authority";
import type { TSnapshot } from "@/lib/schema";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground shadow shadow-accent/30 hover:shadow-lg focus-visible:outline-accent",
        secondary:
          "border border-slate-200 text-slate-700 hover:border-accent hover:text-accent focus-visible:outline-accent"
      },
      disabled: {
        true: "pointer-events-none opacity-60"
      }
    },
    defaultVariants: {
      variant: "primary"
    }
  }
);

type DropzoneProps = {
  onProcessed(snapshot: TSnapshot): void;
};

type Preview = {
  id: string;
  name: string;
  size: number;
};

export default function Dropzone({ onProcessed }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const formattedSize = useCallback((size: number) => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }, []);

  const handleFiles = useCallback((list: FileList | null) => {
    if (!list || list.length === 0) return;
    const unique = Array.from(list).filter(
      (file) => !files.some((existing) => existing.name === file.name && existing.size === file.size)
    );
    const nextFiles = [...files, ...unique];
    setFiles(nextFiles);
    setPreviews(
      nextFiles.map((file, index) => ({
        id: `${index}-${file.name}`,
        name: file.name,
        size: file.size
      }))
    );
  }, [files]);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      handleFiles(event.dataTransfer.files);
    },
    [handleFiles]
  );

  const removeFile = useCallback(
    (id: string) => {
      const idx = previews.findIndex((preview) => preview.id === id);
      if (idx === -1) return;
      const nextPreviews = previews.filter((preview) => preview.id !== id);
      const nextFiles = files.filter((_, index) => index !== idx);
      setPreviews(nextPreviews);
      setFiles(nextFiles);
    },
    [files, previews]
  );

  const resetState = useCallback(() => {
    setFiles([]);
    setPreviews([]);
    setLoading(false);
  }, []);

  const uploadDisabled = files.length === 0 || loading;

  const handleUpload = useCallback(async () => {
    if (uploadDisabled) return;
    setLoading(true);
    try {
      const formData = new FormData();
      files.forEach((file, index) => {
        formData.append(`file-${index}`, file);
      });
      const response = await fetch("/api/process", {
        method: "POST",
        body: formData
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to process images");
      }
      const snapshot = (await response.json()) as TSnapshot;
      onProcessed(snapshot);
      resetState();
    } catch (err) {
      console.error("[dropzone-upload]", err);
      setLoading(false);
    }
  }, [files, onProcessed, resetState, uploadDisabled]);

  const dragInstructions = useMemo(
    () =>
      files.length > 0
        ? "Add more photos or upload"
        : "Drag & drop pantry photos, or browse to upload",
    [files.length]
  );

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-3xl border-2 border-dashed border-slate-200 bg-white/90 p-8 text-center shadow-sm transition duration-300 hover:border-accent/60 hover:bg-white"
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop}
        role="presentation"
      >
        <div className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-transparent to-transparent opacity-0 transition duration-300 hover:opacity-100" />
        <div className="flex flex-col items-center gap-4">
          <p className="text-base font-medium text-slate-700">{dragInstructions}</p>
          <p className="max-w-sm text-sm text-slate-500">
            Use 3–12 well-lit images covering your shelves, and include barcode close-ups for staples.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={buttonVariants({ variant: "secondary", disabled: loading })}
              disabled={loading}
            >
              Browse files
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className={buttonVariants({ variant: "secondary", disabled: loading })}
              disabled={loading}
            >
              Take a photo
            </button>
            <button
              type="button"
              onClick={handleUpload}
              className={`${buttonVariants({ variant: "primary", disabled: uploadDisabled })} relative overflow-hidden`}
              disabled={uploadDisabled}
            >
              <span className="relative z-10">{loading ? "Processing…" : "Send for AI review"}</span>
              {!uploadDisabled && (
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/20 via-transparent to-white/20 opacity-0 transition duration-300 hover:opacity-100" />
              )}
            </button>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
      </div>

      {previews.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-600">Selected photos</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            {previews.map((preview) => (
              <li
                key={preview.id}
                className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-3 py-2"
              >
                <span>
                  {preview.name} · {formattedSize(preview.size)}
                </span>
                <button
                  type="button"
                  onClick={() => removeFile(preview.id)}
                  className="text-xs font-medium text-red-500 hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
