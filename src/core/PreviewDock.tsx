import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutGrid,
  Link2,
  Loader2,
  Monitor,
  Pencil,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { WeChatIcon } from '../widgets/wechat/WeChatIcon';
import { QQIcon } from '../widgets/qq/QQIcon';
import { EmailIcon } from '../widgets/email/EmailIcon';
import { PlatformIcon } from '../widgets/music/PlatformIcons';

export type PreviewMode = 'desktop' | 'mobile';

function DockLinkIcon() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-white text-[#111111] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
      <Link2 className="h-4 w-4" strokeWidth={2.2} />
    </span>
  );
}

function DockImageIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0 rounded-[9px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/6" aria-hidden="true">
      <defs>
        <linearGradient id="dockSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#E0F2FE" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dockSky)" />
      <path d="M2 27L11.5 14.5L18.5 23L23 17.5L30 27H2Z" fill="#EA580C" />
      <path d="M13.5 27L21 17.5L30 27H13.5Z" fill="#C2410C" />
    </svg>
  );
}

function DockQuoteIcon() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#55ACEE] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/6">
      <svg viewBox="0 0 24 18" className="h-3.5 w-4 text-white" fill="currentColor" aria-hidden="true">
        <path d="M5.6 17.5C2.6 17.5.6 15.3.6 11.8.6 6.8 4.2 2.6 9.4.5l1.2 2C7.5 4.2 6 6.5 5.7 8.8c.5-.2 1.1-.4 1.8-.4 2.4 0 4.2 1.9 4.2 4.4 0 2.7-2.4 4.7-6.1 4.7Zm12 0c-3 0-5-2.2-5-5.7 0-5 3.6-9.2 8.8-11.3l1.2 2c-3.1 1.7-4.6 4-4.9 6.3.5-.2 1.1-.4 1.8-.4 2.4 0 4.2 1.9 4.2 4.4 0 2.7-2.4 4.7-6.1 4.7Z" />
      </svg>
    </span>
  );
}

function DockMapIcon() {
  return (
    <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-[9px] bg-[#7CC4FA] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
      <svg viewBox="0 0 32 32" className="block h-8 w-8" shapeRendering="geometricPrecision" aria-hidden="true">
        <rect width="32" height="32" fill="#7CC4FA" />
        <path d="M0 11L13 8L20 17L17 32H0V11Z" fill="#F5F4EF" />
        <path d="M21 0H32V14L25 11L21 0Z" fill="#95DF77" />
        <path d="M0 21L10 19L12 27L6 32H0V21Z" fill="#95DF77" />
        <path d="M13 8L25 11" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M0 18L19 16" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M11 8L9 32" stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx="15" cy="17" r="4.5" fill="#FFFFFF" />
        <circle cx="15" cy="17" r="2.8" fill="#2563EB" />
      </svg>
    </span>
  );
}

function DockTitleIcon() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
      <svg viewBox="0 0 20 20" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
        <rect x="3.5" y="4" width="13" height="3.2" rx="1.6" fill="#18181B" />
        <rect x="3.5" y="10" width="5.5" height="6" rx="1.8" fill="#E4E4E7" />
        <rect x="11" y="10" width="5.5" height="6" rx="1.8" fill="#E4E4E7" />
      </svg>
    </span>
  );
}

interface PreviewDockProps {
  mode: PreviewMode;
  editMode: boolean;
  isDirty: boolean;
  isSaving: boolean;
  canSaveToDisk: boolean;
  isAddingLink: boolean;
  onChangeMode: (mode: PreviewMode) => void;
  onToggleEdit: () => void;
  onCopyLink: () => void;
  onSave: () => void;
  onReset: () => void;
  onAddFromUrl: (url: string) => Promise<boolean>;
  onQuickAdd: (widgetId: 'media' | 'note' | 'map' | 'title') => void;
  onOpenMarketplace: () => void;
}

export function PreviewDock({
  mode,
  editMode,
  isDirty,
  isSaving,
  canSaveToDisk,
  isAddingLink,
  onChangeMode,
  onToggleEdit,
  onCopyLink,
  onSave,
  onReset,
  onAddFromUrl,
  onQuickAdd,
  onOpenMarketplace,
}: PreviewDockProps) {
  const { t, toggleLocale } = useI18n();
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmitLink = async () => {
    const trimmed = linkValue.trim();
    if (!trimmed || isAddingLink) return;
    const ok = await onAddFromUrl(trimmed);
    if (ok) {
      setLinkValue('');
      setLinkOpen(false);
    }
  };

  const handleQuickShortcut = async (shortcut: string) => {
    if (isAddingLink) return;
    const ok = await onAddFromUrl(shortcut);
    if (ok) {
      setLinkValue('');
      setLinkOpen(false);
    }
  };

  const quickShortcuts: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      key: 'wx',
      label: t.quickWeChat,
      icon: <WeChatIcon size={16} />,
      onClick: () => void handleQuickShortcut('wx'),
    },
    {
      key: 'qq',
      label: t.quickQQ,
      icon: <QQIcon size={16} />,
      onClick: () => void handleQuickShortcut('qq'),
    },
    {
      key: 'email',
      label: t.quickEmail,
      icon: <EmailIcon size={16} />,
      onClick: () => void handleQuickShortcut('email'),
    },
    {
      key: 'music',
      label: t.quickMusic,
      icon: <PlatformIcon platform="local" size={16} />,
      onClick: () => void handleQuickShortcut('music'),
    },
    {
      key: 'more',
      label: t.quickMore,
      icon: (
        <span className="flex h-4 w-4 items-center justify-center bg-[#111111] text-white">
          <LayoutGrid className="h-2.5 w-2.5" strokeWidth={2.3} />
        </span>
      ),
      onClick: () => {
        setLinkOpen(false);
        onOpenMarketplace();
      },
    },
  ];

  return (
    <div className="fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center gap-2.5">
      {/* Compact floating link bar triggered by the first Dock icon */}
      <AnimatePresence>
        {linkOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-[420px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[16px] bg-white/96 shadow-[0_12px_36px_rgba(0,0,0,0.14)] ring-1 ring-black/8 backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 p-1.5 pl-3.5">
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={linkValue}
                placeholder={t.addLinkPlaceholder}
                onChange={(e) => setLinkValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSubmitLink();
                  } else if (e.key === 'Escape') {
                    setLinkOpen(false);
                  }
                }}
                className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-[16px] text-[#111111] placeholder:text-[#A1A1AA] focus:outline-none sm:text-[12.5px]"
              />
              <button
                type="button"
                disabled={isAddingLink || !linkValue.trim()}
                onClick={() => void handleSubmitLink()}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-[#111111] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-45"
              >
                {isAddingLink ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  t.addBtn
                )}
              </button>
            </div>

            {!linkValue.trim() && (
              <div className="grid grid-cols-5 gap-1.5 border-t border-black/[0.06] px-1.5 py-2">
                {quickShortcuts.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={isAddingLink}
                    onClick={item.onClick}
                    className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full bg-black/[0.04] px-1.5 text-[11.5px] font-medium text-[#262626] transition-colors hover:bg-black/[0.08] hover:text-[#111111] active:scale-[0.97] disabled:opacity-50"
                  >
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-[4px] ring-1 ring-black/[0.06]">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Bento.me Dock (Image 3 style) */}
      <div className="flex max-w-full items-center gap-2 overflow-x-auto rounded-[16px] bg-white/95 p-2 shadow-[0_12px_36px_rgba(0,0,0,0.12)] ring-1 ring-black/8 backdrop-blur-xl">
        {/* Left: Auto-saving indicator / Copy Link / Export */}
        {!canSaveToDisk && isDirty ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={isSaving}
              onClick={onSave}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-[10px] bg-[#4ADE80] px-3.5 py-2 text-[12.5px] font-semibold text-[#052E16] transition-colors hover:bg-[#3BD172] disabled:opacity-60"
            >
              {t.export}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={onReset}
              aria-label={t.resetChanges}
              title={t.resetChanges}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] text-[#525252] transition-colors hover:bg-black/[0.06] hover:text-[#111111]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isSaving}
            onClick={onCopyLink}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-[10px] bg-[#4ADE80] px-3.5 py-2 text-[12.5px] font-semibold text-[#052E16] transition-all hover:bg-[#3BD172] disabled:cursor-default disabled:opacity-75"
          >
            {isSaving ? t.saving : t.copyLink}
          </button>
        )}

        <span className="h-5 w-px shrink-0 bg-black/10" aria-hidden="true" />

        {/* Middle: 5 Bento squircle quick-add buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            title={t.addLinkTitle}
            aria-label={t.addLinkTitle}
            onClick={() => {
              setLinkOpen((prev) => !prev);
            }}
            className={`cursor-pointer rounded-[9px] transition-transform hover:-translate-y-0.5 active:scale-95 ${
              linkOpen ? 'ring-2 ring-[#111111] ring-offset-1' : ''
            }`}
          >
            <DockLinkIcon />
          </button>

          <button
            type="button"
            title={t.addImageTitle}
            aria-label={t.addImageTitle}
            onClick={() => onQuickAdd('media')}
            className="cursor-pointer rounded-[9px] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <DockImageIcon />
          </button>

          <button
            type="button"
            title={t.addTextTitle}
            aria-label={t.addTextTitle}
            onClick={() => onQuickAdd('note')}
            className="cursor-pointer rounded-[9px] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <DockQuoteIcon />
          </button>

          <button
            type="button"
            title={t.addMapTitle}
            aria-label={t.addMapTitle}
            onClick={() => onQuickAdd('map')}
            className="cursor-pointer rounded-[9px] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <DockMapIcon />
          </button>

          <button
            type="button"
            title={t.addTitleTitle}
            aria-label={t.addTitleTitle}
            onClick={() => onQuickAdd('title')}
            className="cursor-pointer rounded-[9px] transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <DockTitleIcon />
          </button>
        </div>

        <span className="h-5 w-px shrink-0 bg-black/10" aria-hidden="true" />

        {/* Right: Edit toggle + Desktop / Mobile preview */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleEdit}
            aria-label={editMode ? t.doneEditing : t.editLayout}
            title={editMode ? t.doneEditing : t.editLayout}
            aria-pressed={editMode}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors ${
              editMode
                ? 'bg-[#111111] text-white'
                : 'text-[#525252] hover:bg-black/[0.06] hover:text-[#111111]'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('desktop')}
            aria-label={t.desktopPreview}
            title={t.desktopPreview}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors ${
              mode === 'desktop'
                ? 'bg-[#111111] text-white'
                : 'text-[#525252] hover:bg-black/[0.06] hover:text-[#111111]'
            }`}
          >
            <Monitor className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('mobile')}
            aria-label={t.mobilePreview}
            title={t.mobilePreview}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[9px] transition-colors ${
              mode === 'mobile'
                ? 'bg-[#111111] text-white'
                : 'text-[#525252] hover:bg-black/[0.06] hover:text-[#111111]'
            }`}
          >
            <Smartphone className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={t.switchLang}
            title={t.switchLang}
            className="inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-[9px] px-1.5 text-[11px] font-semibold text-[#525252] transition-colors hover:bg-black/[0.06] hover:text-[#111111]"
          >
            {t.langToggleLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
