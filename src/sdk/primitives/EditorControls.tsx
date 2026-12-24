import { useEffect, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { extractUrlFromText } from '../utils/extractUrl';
import { normalizeMediaUrl } from '../utils/mediaUrl';

export function EditorField({
  label,
  children,
}: {
  label: string;
  /** Kept optional for backwards compatibility; never rendered to keep editors clean */
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[12px] font-medium tracking-[-0.01em] text-[#737373]">
        {label}
      </label>
      {children}
    </div>
  );
}

const INPUT_BASE =
  'w-full rounded-[12px] border border-black/[0.08] bg-white/85 px-3 py-2 text-[13px] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] placeholder:text-[#A3A3A3] transition-colors focus:border-black/20 focus:bg-white focus:outline-none';

const URL_HINT_RE = /https?:\/\/|链接|url/i;

export interface EditorInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Override automatic URL extraction from pasted share text */
  extractUrl?: boolean;
}

export function EditorInput({
  className = '',
  extractUrl,
  onChange,
  type,
  placeholder,
  ...props
}: EditorInputProps) {
  const shouldExtractUrl =
    extractUrl === true ||
    (extractUrl !== false &&
      (type === 'url' || (typeof placeholder === 'string' && URL_HINT_RE.test(placeholder))));

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (shouldExtractUrl) {
      const raw = e.target.value;
      const extracted = extractUrlFromText(raw);
      if (extracted && extracted !== raw) {
        e.target.value = extracted;
      }
    }
    onChange?.(e);
  };

  return (
    <input
      {...props}
      type={type}
      placeholder={placeholder}
      onChange={handleChange}
      className={`${INPUT_BASE} ${className}`}
    />
  );
}

export function EditorTextarea({
  className = '',
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      rows={rows}
      className={`${INPUT_BASE} resize-none leading-relaxed ${className}`}
    />
  );
}

export interface EditorAssetInputProps {
  value: string;
  placeholder: string;
  uploading?: boolean;
  disabled?: boolean;
  uploadAriaLabel: string;
  clearAriaLabel?: string;
  onValueChange: (next: string) => void;
  onUploadClick: () => void;
  onClear?: () => void;
}

export function EditorAssetInput({
  value,
  placeholder,
  uploading = false,
  disabled = false,
  uploadAriaLabel,
  clearAriaLabel,
  onValueChange,
  onUploadClick,
  onClear,
}: EditorAssetInputProps) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(value);
    setInvalid(false);
  }, [value]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setDraft(next);
    const trimmed = next.trim();
    if (!trimmed) {
      setInvalid(false);
      onValueChange('');
      return;
    }
    const normalized = normalizeMediaUrl(trimmed);
    if (normalized) {
      setInvalid(false);
      onValueChange(normalized);
    }
  };

  const handleBlur = () => {
    const trimmed = draft.trim();
    if (trimmed && !normalizeMediaUrl(trimmed)) {
      setInvalid(true);
    } else {
      setInvalid(false);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        <EditorInput
          type="url"
          value={draft}
          placeholder={placeholder}
          onChange={handleChange}
          onBlur={handleBlur}
          className={`min-w-0 flex-1 text-[12.5px] ${
            invalid ? 'border-red-300 focus:border-red-400' : ''
          }`}
        />
        <button
          type="button"
          onClick={onUploadClick}
          disabled={disabled || uploading}
          aria-label={uploadAriaLabel}
          title={uploadAriaLabel}
          className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-black/[0.08] bg-white/85 text-[#525252] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white hover:text-[#111111] disabled:cursor-wait disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
        </button>
        {(value || draft) && onClear && (
          <button
            type="button"
            onClick={() => {
              setDraft('');
              setInvalid(false);
              onClear();
            }}
            aria-label={clearAriaLabel ?? 'Clear'}
            title={clearAriaLabel ?? 'Clear'}
            className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-black/[0.08] bg-white/85 text-[#666666] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white hover:text-[#111111]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {invalid && (
        <p className="text-[11px] text-red-600">
          请输入有效的 http(s):// 链接
        </p>
      )}
    </div>
  );
}
