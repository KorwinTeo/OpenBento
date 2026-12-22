import type {
  ChangeEvent,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react';
import { extractUrlFromText } from '../utils/extractUrl';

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
