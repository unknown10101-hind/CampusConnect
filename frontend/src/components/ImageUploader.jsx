import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function ImageUploader({ previewUrl, onChange, error, onError }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const processFile = (file) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      onError?.('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.('Image size must be 5 MB or smaller.');
      return;
    }
    onError?.(null);
    const reader = new FileReader();
    reader.onload = () => {
      onChange?.({ file, previewUrl: String(reader.result) });
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    processFile(file);
  };

  return (
    <div>
      <label className="cc-label">Optional Item Photo</label>

      {previewUrl ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-slate-50">
          <img
            src={previewUrl}
            alt="Uploaded item preview"
            className="h-52 w-full object-cover"
          />
          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-white px-4 py-2.5">
            <span className="text-xs font-medium text-[#64748B]">Image attached and ready</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-xs font-medium text-[#4F46E5] hover:text-[#4338CA]"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onChange?.({ file: null, previewUrl: '' })}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
            dragging
              ? 'border-[#4F46E5] bg-indigo-50/50'
              : 'border-[#E2E8F0] bg-slate-50/50 hover:border-indigo-300 hover:bg-slate-50'
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] text-[#4F46E5] shadow-sm">
            {dragging ? <UploadCloud className="h-5 w-5" /> : <ImagePlus className="h-5 w-5" />}
          </div>
          <p className="mt-3 text-sm font-medium text-[#0F172A]">
            Click to upload or drag and drop
          </p>
          <p className="mt-1 text-xs text-[#64748B]">PNG, JPG, or WebP up to 5 MB</p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => processFile(e.target.files?.[0])}
      />

      {error && <p className="mt-1.5 text-xs font-medium text-[#DC2626]">{error}</p>}
    </div>
  );
}
