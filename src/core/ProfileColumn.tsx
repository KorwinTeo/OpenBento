import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link2, Upload } from 'lucide-react';
import { useI18n } from '../i18n';
import { normalizeMediaUrl, type ProfileData, type ResolvedPageTheme } from '../sdk';

function AvatarDustMask() {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 h-full w-full rounded-full drop-shadow-[0_2px_5px_rgba(15,23,42,0.2)]"
    >
      {/* Elastic ear loops extending all the way to the circular avatar border */}
      <path
        d="M 20 57 Q 8 53 -2 48 M 80 57 Q 92 53 102 48"
        fill="none"
        stroke="rgba(255, 255, 255, 0.95)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M 20 79 Q 9 76 -2 67 M 80 79 Q 91 76 102 67"
        fill="none"
        stroke="rgba(226, 232, 240, 0.92)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Larger contoured pleated mask body */}
      <defs>
        <linearGradient id="bento-mask-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      <path
        d="M 18 54 Q 50 45 82 54 L 82 80 Q 50 96 18 80 Z"
        fill="url(#bento-mask-grad)"
        stroke="rgba(148, 163, 184, 0.58)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Nose bridge contour strip */}
      <path
        d="M 35 53 Q 50 49.5 65 53"
        fill="none"
        stroke="rgba(148, 163, 184, 0.78)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Horizontal pleats */}
      <path
        d="M 21 62.5 Q 50 57.5 79 62.5 M 21 70.5 Q 50 66.5 79 70.5 M 22.5 78 Q 50 75 77.5 78"
        fill="none"
        stroke="rgba(148, 163, 184, 0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface ProfileColumnProps {
  profile: ProfileData;
  theme?: ResolvedPageTheme;
  forceMobile?: boolean;
  editMode?: boolean;
  onUpdateProfile?: (patch: Partial<ProfileData>) => void;
}

export function ProfileColumn({
  profile,
  theme = 'default',
  forceMobile = false,
  editMode = false,
  onUpdateProfile,
}: ProfileColumnProps) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bioViewRef = useRef<HTMLDivElement | null>(null);
  const [bioClipped, setBioClipped] = useState(false);
  const [avatarUrlOpen, setAvatarUrlOpen] = useState(false);
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('');
  const [avatarUrlError, setAvatarUrlError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (!editMode) return;
    const el = bioTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [editMode, profile.bio]);

  useEffect(() => {
    if (editMode || forceMobile) {
      setBioClipped(false);
      return;
    }
    const el = bioViewRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(() => {
      const clipped = el.scrollHeight > el.clientHeight + 1;
      setBioClipped((prev) => (prev === clipped ? prev : clipped));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [editMode, forceMobile, profile.name, profile.bio]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;

      if (import.meta.env.DEV) {
        try {
          const res = await fetch('/__bento/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: file.name, dataUrl }),
          });
          if (res.ok) {
            const json = (await res.json()) as { url?: string };
            if (json.url) {
              onUpdateProfile?.({ avatar: json.url });
              return;
            }
          }
        } catch {
          // Fall back to inline data URL if upload middleware is unavailable
        }
      }

      onUpdateProfile?.({ avatar: dataUrl });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleAvatarUrl = () => {
    if (avatarUrlOpen) {
      setAvatarUrlOpen(false);
      setAvatarUrlError(null);
      return;
    }
    const existing = profile.avatar ?? '';
    setAvatarUrlDraft(
      /^https?:\/\//i.test(existing) || (existing.startsWith('/') && !existing.startsWith('//'))
        ? existing
        : '',
    );
    setAvatarUrlError(null);
    setAvatarUrlOpen(true);
  };

  const applyAvatarUrl = () => {
    const normalized = normalizeMediaUrl(avatarUrlDraft);
    if (!normalized) {
      setAvatarUrlError(
        isZh
          ? '请输入有效的 http(s):// 图片链接'
          : 'Please enter a valid http(s):// image URL',
      );
      return;
    }
    onUpdateProfile?.({ avatar: normalized });
    setAvatarUrlError(null);
    setAvatarUrlOpen(false);
  };

  const avatarSizeClass = forceMobile
    ? 'h-[116px] w-[116px]'
    : 'h-[120px] w-[120px] lg:h-[176px] lg:w-[176px]';

  return (
    <header
      className={
        forceMobile
          ? 'flex flex-col items-start'
          : 'flex flex-col items-start lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5.5rem)] lg:w-[300px] lg:self-start xl:w-[340px]'
      }
    >
      {editMode ? (
        <div className="w-full shrink-0 space-y-2.5">
          <div className="relative inline-block shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              aria-label="Upload avatar"
              title="Click to upload avatar"
              onClick={() => fileInputRef.current?.click()}
              className={`group relative cursor-pointer overflow-hidden rounded-full ring-1 ring-black/6 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/25 ${avatarSizeClass}`}
            >
              <img
                src={profile.avatar}
                alt={profile.name}
                width={176}
                height={176}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {theme === 'sandstorm' && <AvatarDustMask />}
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:opacity-100">
                <Upload className="h-7 w-7 text-white" strokeWidth={1.9} />
              </span>
            </button>
            <button
              type="button"
              aria-label={isZh ? '使用头像链接' : 'Use avatar URL'}
              title={isZh ? '使用头像链接' : 'Use avatar URL'}
              onClick={toggleAvatarUrl}
              className={`absolute right-1 bottom-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-sm ring-1 transition-colors ${
                avatarUrlOpen
                  ? 'bg-[#111111] text-white ring-[#111111]'
                  : 'bg-white text-[#111111] ring-black/10 hover:bg-[#F5F5F4]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
          {avatarUrlOpen && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={avatarUrlDraft}
                  placeholder={isZh ? '粘贴头像链接 https://...' : 'Paste avatar URL https://...'}
                  onChange={(e) => {
                    setAvatarUrlDraft(e.target.value);
                    if (avatarUrlError) setAvatarUrlError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyAvatarUrl();
                    } else if (e.key === 'Escape') {
                      setAvatarUrlOpen(false);
                      setAvatarUrlError(null);
                    }
                  }}
                  className="min-w-0 flex-1 rounded-[10px] border border-black/[0.08] bg-white/90 px-2.5 py-1.5 text-[12px] text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] placeholder:text-[#A3A3A3] focus:border-black/20 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={applyAvatarUrl}
                  className="h-[32px] shrink-0 cursor-pointer rounded-[10px] bg-[#111111] px-2.5 text-[11.5px] font-medium text-white transition-opacity hover:opacity-85"
                >
                  {isZh ? '应用' : 'Apply'}
                </button>
              </div>
              {avatarUrlError && (
                <p className="text-[11px] text-red-600">{avatarUrlError}</p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className={`relative inline-block shrink-0 ${avatarSizeClass}`}>
          <img
            src={profile.avatar}
            alt={profile.name}
            width={176}
            height={176}
            fetchPriority="high"
            decoding="async"
            className="h-full w-full rounded-full object-cover ring-1 ring-black/6"
          />
          {theme === 'sandstorm' && <AvatarDustMask />}
        </div>
      )}

      {editMode ? (
        <input
          type="text"
          value={profile.name}
          placeholder="Your name"
          onChange={(e) => onUpdateProfile?.({ name: e.target.value })}
          className="mt-6 -mx-2 w-[calc(100%+1rem)] shrink-0 rounded-[10px] border-0 bg-transparent px-2 py-0.5 text-[34px] font-bold leading-[1.12] tracking-[-0.035em] text-[#111111] transition-colors placeholder:text-[#D4D4D8] hover:bg-black/[0.035] focus:bg-black/[0.035] focus:outline-none lg:mt-7 lg:text-[42px]"
        />
      ) : (
        <h1
          className={
            forceMobile
              ? 'mt-6 shrink-0 text-[32px] font-bold leading-[1.12] tracking-[-0.035em] text-[#111111]'
              : 'mt-7 shrink-0 text-[34px] font-bold leading-[1.12] tracking-[-0.035em] text-[#111111] lg:text-[42px]'
          }
        >
          {profile.name}
        </h1>
      )}

      {editMode ? (
        <textarea
          ref={bioTextareaRef}
          rows={1}
          value={profile.bio.join('\n')}
          placeholder="Write a short bio..."
          onChange={(e) =>
            onUpdateProfile?.({ bio: e.target.value.split('\n') })
          }
          className="no-scrollbar overscroll-contain mt-3 -mx-2 min-h-0 w-[calc(100%+1rem)] shrink resize-none overflow-y-auto rounded-[10px] border-0 bg-transparent px-2 py-1 text-[16px] leading-[1.55] text-[#565656] transition-colors placeholder:text-[#D4D4D8] hover:bg-black/[0.035] focus:bg-black/[0.035] focus:outline-none lg:text-[17px]"
        />
      ) : (
        <div
          ref={bioViewRef}
          style={
            bioClipped
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to bottom, black calc(100% - 28px), transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, black calc(100% - 28px), transparent 100%)',
                }
              : undefined
          }
          className={`mt-3.5 w-full space-y-1.5 text-[16px] leading-[1.55] text-[#565656] lg:text-[17px] ${
            forceMobile
              ? ''
              : 'no-scrollbar overscroll-contain min-h-0 flex-1 overflow-y-auto'
          }`}
        >
          {profile.bio.map((line, idx) => (
            <p key={idx} className="whitespace-pre-wrap">
              {line.length > 0 ? line : '\u00A0'}
            </p>
          ))}
        </div>
      )}
    </header>
  );
}
