import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Search, X } from 'lucide-react';
import { BrandIcon, type CardSize, type SurfaceTone } from '../../sdk';
import { listWidgets } from '../../registry/widgetRegistry';
import { useI18n } from '../../i18n';
import {
  getLocalizedWidgetMeta,
  matchesWidgetQuery,
} from '../../i18n/widgetMeta';

type StoreCategory = 'all' | 'social' | 'contact' | 'content' | 'tools';

const CONTACT_IDS = new Set(['wechat', 'qq', 'email']);
const TOOL_IDS = new Set(['music', 'calendar', 'map']);
const CONTENT_IDS = new Set(['media', 'note', 'title', 'link', 'github', 'shelf']);

const TONE_CLASS: Record<SurfaceTone, string> = {
  white: 'tone-white',
  sky: 'tone-sky',
  peach: 'tone-peach',
  rose: 'tone-rose',
  butter: 'tone-butter',
  mint: 'tone-mint',
  violet: 'tone-violet',
  dark: 'tone-dark',
};

function getStoreCategory(id: string): Exclude<StoreCategory, 'all'> {
  if (CONTACT_IDS.has(id)) return 'contact';
  if (TOOL_IDS.has(id)) return 'tools';
  if (CONTENT_IDS.has(id)) return 'content';
  return 'social';
}

function SizeGlyph({ size }: { size: CardSize }) {
  switch (size) {
    case '1x1':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="4.25" y="4.25" width="7.5" height="7.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case '2x1':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="2" y="5" width="12" height="6" rx="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case '1x2':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="5" y="2" width="6" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case '2x2':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case '4x1':
      return (
        <svg viewBox="0 0 20 16" className="h-3.5 w-[18px]" fill="none" aria-hidden="true">
          <rect x="1.5" y="6" width="17" height="4" rx="1.6" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
  }
}

interface WidgetMarketplaceModalProps {
  open: boolean;
  onClose: () => void;
  onSelectWidget: (widgetId: string) => void;
}

export function WidgetMarketplaceModal({
  open,
  onClose,
  onSelectWidget,
}: WidgetMarketplaceModalProps) {
  const { locale, t } = useI18n();
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<StoreCategory>('all');

  const allWidgets = useMemo(() => listWidgets(), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveCategory('all');
    }
  }, [open]);

  const categories: Array<{ id: StoreCategory; label: string }> = useMemo(
    () => [
      { id: 'all', label: t.catAll },
      { id: 'social', label: t.catSocial },
      { id: 'contact', label: t.catContact },
      { id: 'content', label: t.catContent },
      { id: 'tools', label: t.catTools },
    ],
    [t],
  );

  const filteredWidgets = useMemo(() => {
    return allWidgets.filter((w) => {
      if (
        activeCategory !== 'all' &&
        getStoreCategory(w.manifest.id) !== activeCategory
      ) {
        return false;
      }
      return matchesWidgetQuery(w.manifest.id, query, {
        name: w.manifest.name,
        description: w.manifest.description,
      });
    });
  }, [allWidgets, activeCategory, query]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/22 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="marketplace-dialog-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-[calc(100vw-2rem)] max-w-[840px] flex-col overflow-hidden rounded-[32px] bg-white shadow-[0_32px_80px_-16px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.06]"
          >
            {/* Header — pure white, generous Bento whitespace, no harsh dividers */}
            <div className="shrink-0 bg-white px-7 pt-6 pb-4">
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="marketplace-dialog-title"
                  className="text-[22px] font-bold tracking-[-0.025em] text-[#111111]"
                >
                  {t.marketplaceTitle}
                </h2>

                <div className="flex items-center gap-2.5">
                  <div className="relative flex w-[180px] items-center sm:w-[230px]">
                    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8A8A8A]" />
                    <input
                      autoFocus
                      type="text"
                      value={query}
                      placeholder={t.marketplaceSearch}
                      onChange={(e) => setQuery(e.target.value)}
                      className="h-9 w-full rounded-full bg-black/[0.04] pr-8 pl-8.5 text-[16px] text-[#111111] placeholder:text-[#9CA3AF] transition-colors focus:bg-black/[0.06] focus:outline-none sm:text-[12.5px]"
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setQuery('')}
                        className="absolute right-2.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-[#8A8A8A] hover:text-[#111111]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={t.close}
                    onClick={onClose}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.04] text-[#565656] transition-colors hover:bg-black/[0.08] hover:text-[#111111]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Minimal category pills without numeric noise */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => {
                  const active = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 text-[12.5px] font-medium transition-colors ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'bg-black/[0.04] text-[#565656] hover:bg-black/[0.08] hover:text-[#111111]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bento Widget Grid — reuses site .widget-surface + .tone-* tokens */}
            <div className="no-scrollbar flex-1 overflow-y-auto px-7 pt-2 pb-7">
              {filteredWidgets.length === 0 ? (
                <div className="flex h-52 items-center justify-center text-[13px] text-[#8A8A8A]">
                  {t.marketplaceEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredWidgets.map((def) => {
                    const { manifest } = def;
                    const tone: SurfaceTone = manifest.tone ?? 'white';
                    const isDark = tone === 'dark';
                    const meta = getLocalizedWidgetMeta(manifest.id, locale, {
                      name: manifest.name,
                      description: manifest.description,
                    });
                    return (
                      <button
                        key={manifest.id}
                        type="button"
                        onClick={() => onSelectWidget(manifest.id)}
                        className={`widget-surface ${TONE_CLASS[tone]} group flex cursor-pointer flex-col justify-between gap-4 p-5 text-left active:scale-[0.985]`}
                      >
                        <div className="w-full min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <BrandIcon
                              icon={manifest.icon}
                              alt={meta.name}
                              size={40}
                            />
                            <span
                              className={`inline-flex h-7 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[11.5px] font-semibold transition-colors ${
                                isDark
                                  ? 'bg-white/12 text-white/85 group-hover:bg-white group-hover:text-[#111111]'
                                  : 'bg-black/[0.045] text-[#525252] group-hover:bg-[#111111] group-hover:text-white'
                              }`}
                            >
                              <Plus className="h-3 w-3" strokeWidth={2.4} />
                              <span>{t.marketplaceAdd}</span>
                            </span>
                          </div>

                          <h3
                            className={`mt-2.5 truncate text-[15px] font-semibold leading-[1.25] tracking-[-0.015em] ${
                              isDark ? 'text-white' : 'text-[#111111]'
                            }`}
                          >
                            {meta.name}
                          </h3>
                          <p
                            className={`mt-1 line-clamp-2 text-[12px] leading-[1.5] ${
                              isDark ? 'text-white/65' : 'text-[#666666]'
                            }`}
                          >
                            {meta.description}
                          </p>
                        </div>

                        <div className="flex w-full items-center justify-between gap-2 pt-0.5">
                          <div
                            className={`flex items-center gap-1 ${
                              isDark ? 'text-white/50' : 'text-[#8A8A8A]'
                            }`}
                          >
                            {manifest.supportedSizes.map((sz) => (
                              <span
                                key={sz}
                                title={sz.replace('x', '×')}
                                className="inline-flex h-4 items-center justify-center"
                              >
                                <SizeGlyph size={sz} />
                              </span>
                            ))}
                          </div>
                          <span
                            className={`shrink-0 text-[10.5px] ${
                              isDark ? 'text-white/45' : 'text-[#9A9A9A]'
                            }`}
                          >
                            @{manifest.author}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
