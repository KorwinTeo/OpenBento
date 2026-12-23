import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  uploadImageFile,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import {
  extractShelfUrl,
  resolveShelfUrl,
  searchShelfItems,
} from './fetchShelfData';
import {
  getShelfKindLabel,
  getShelfSourceLabel,
  getShelfStatusLabel,
  type ShelfItem,
  type ShelfKind,
  type ShelfSearchResult,
  type ShelfStatus,
  type ShelfWidgetData,
} from './types';

type SearchSource = 'all' | 'douban' | 'bangumi' | 'tmdb';

const SOURCE_OPTIONS: Array<{ value: SearchSource; zh: string; en: string }> = [
  { value: 'all', zh: '全部', en: 'All' },
  { value: 'douban', zh: '豆瓣', en: 'Douban' },
  { value: 'bangumi', zh: 'Bangumi', en: 'Bangumi' },
  { value: 'tmdb', zh: 'TMDB', en: 'TMDB' },
];

const INTERVAL_OPTIONS: Array<{ value: number; zh: string; en: string }> = [
  { value: 3, zh: '3秒', en: '3s' },
  { value: 4, zh: '4秒', en: '4s' },
  { value: 6, zh: '6秒', en: '6s' },
  { value: 0, zh: '关闭', en: 'Off' },
];

const KIND_OPTIONS: ShelfKind[] = ['movie', 'tv', 'anime', 'book', 'music'];
const STATUS_OPTIONS: ShelfStatus[] = ['doing', 'done', 'wish'];

function makeItemId(prefix = 'shelf'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  gridClass,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  gridClass?: string;
}) {
  return (
    <div
      className={`grid gap-0.5 rounded-[11px] bg-black/[0.045] p-1 ${
        gridClass ?? 'grid-cols-3'
      }`}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-w-0 cursor-pointer truncate whitespace-nowrap rounded-[8px] px-1.5 py-1.5 text-[11px] font-medium transition-colors ${
              active
                ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                : 'text-[#6B7280] hover:text-[#111111]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function ShelfEditor({
  data,
  onChange,
}: WidgetEditorProps<ShelfWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<SearchSource>('all');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ShelfSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    data.items?.[0]?.id ?? null,
  );
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetIdRef = useRef<string | null>(null);
  const searchSeqRef = useRef(0);

  const items = data.items ?? [];
  const selectedIndex = items.findIndex((it) => it.id === selectedId);
  const activeIdx = selectedIndex >= 0 ? selectedIndex : items.length > 0 ? 0 : -1;
  const activeItem = activeIdx >= 0 ? items[activeIdx] : null;

  const currentIntervalValue =
    data.carouselAutoPlay === false ? 0 : (data.carouselInterval ?? 4);
  const showHeader = data.showHeader !== false;
  const showFilter = data.showFilter !== false;

  const updateItems = (nextItems: ShelfItem[]) => {
    onChange({ ...data, items: nextItems });
  };

  const addItem = (item: ShelfItem) => {
    updateItems([item, ...items]);
    setSelectedId(item.id);
  };

  useEffect(() => {
    const raw = query.trim();
    if (!raw) {
      searchSeqRef.current += 1;
      setResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      const seq = ++searchSeqRef.current;
      setSearching(true);
      setSearchError(null);

      try {
        const matchedUrl = extractShelfUrl(raw);
        if (matchedUrl) {
          const resolved = await resolveShelfUrl(matchedUrl);
          if (seq !== searchSeqRef.current) return;
          if (resolved) {
            setResults([
              {
                id: resolved.id || makeItemId(resolved.source || 'shelf'),
                title: resolved.title,
                kind: resolved.kind,
                cover: resolved.cover,
                year: resolved.year,
                subtitle: resolved.subtitle,
                url: resolved.url || matchedUrl,
                source:
                  resolved.source && resolved.source !== 'manual'
                    ? resolved.source
                    : 'douban',
              },
            ]);
            return;
          }
          setResults([]);
          setSearchError(
            isZh
              ? '未能解析该链接，请搜索片名或手动添加'
              : 'Could not resolve link. Try searching or adding manually.',
          );
          return;
        }

        const list = await searchShelfItems(raw, { source });
        if (seq !== searchSeqRef.current) return;
        setResults(list);
        if (list.length === 0) {
          setSearchError(
            isZh
              ? '未找到匹配结果，可切换来源或手动添加'
              : 'No results found. Try another source or add manually.',
          );
        }
      } catch {
        if (seq !== searchSeqRef.current) return;
        setSearchError(isZh ? '搜索失败，请稍后重试' : 'Search failed, please try again');
      } finally {
        if (seq === searchSeqRef.current) setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query, source, isZh]);

  const handleSearchOrResolve = async (e?: FormEvent) => {
    e?.preventDefault();
    const raw = query.trim();
    if (!raw) return;

    const seq = ++searchSeqRef.current;
    setSearching(true);
    setSearchError(null);

    try {
      const matchedUrl = extractShelfUrl(raw);
      if (matchedUrl) {
        const resolved = await resolveShelfUrl(matchedUrl);
        if (seq !== searchSeqRef.current) return;
        if (resolved) {
          addItem({ ...resolved, id: makeItemId(resolved.source || 'shelf') });
          setQuery('');
          setResults([]);
          return;
        }
        setSearchError(
          isZh
            ? '未能解析该链接，请搜索片名或手动添加'
            : 'Could not resolve link. Try searching or adding manually.',
        );
        return;
      }

      const list = await searchShelfItems(raw, { source });
      if (seq !== searchSeqRef.current) return;
      setResults(list);
      if (list.length === 0) {
        setSearchError(
          isZh
            ? '未找到匹配结果，可切换来源或手动添加'
            : 'No results found. Try another source or add manually.',
        );
      }
    } catch {
      if (seq !== searchSeqRef.current) return;
      setSearchError(isZh ? '搜索失败，请稍后重试' : 'Search failed, please try again');
    } finally {
      if (seq === searchSeqRef.current) setSearching(false);
    }
  };

  const handleAddFromResult = (r: ShelfSearchResult) => {
    addItem({
      id: makeItemId(r.source),
      title: r.title,
      kind: r.kind,
      cover: r.cover,
      status: 'done',
      year: r.year,
      subtitle: r.subtitle,
      url: r.url,
      source: r.source,
    });
    searchSeqRef.current += 1;
    setQuery('');
    setResults([]);
    setSearchError(null);
    setSearching(false);
  };

  const handleAddManual = () => {
    addItem({
      id: makeItemId('manual'),
      title: isZh ? '未命名作品' : 'Untitled',
      kind: 'movie',
      cover: '',
      status: 'done',
      source: 'manual',
    });
  };

  const patchItem = (id: string, patch: Partial<ShelfItem>) => {
    updateItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    const idx = items.findIndex((it) => it.id === id);
    const next = items.filter((it) => it.id !== id);
    updateItems(next);
    if (selectedId === id) {
      const fallback = next[Math.min(idx, next.length - 1)];
      setSelectedId(fallback?.id ?? null);
    }
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateItems(next);
  };

  const triggerCoverUpload = (id: string) => {
    uploadTargetIdRef.current = id;
    fileInputRef.current?.click();
  };

  const handleCoverFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = uploadTargetIdRef.current;
    if (!file || !targetId) return;

    setUploadingId(targetId);
    try {
      const url = await uploadImageFile(file);
      if (url) patchItem(targetId, { cover: url });
    } finally {
      setUploadingId(null);
      uploadTargetIdRef.current = null;
    }
  };

  return (
    <div className="@container space-y-3.5 text-[#111111]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverFileChange}
      />

      {/* 添加作品 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium tracking-[-0.01em] text-[#737373]">
            {isZh ? '添加作品' : 'Add item'}
          </span>
          <button
            type="button"
            onClick={handleAddManual}
            className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap text-[11.5px] font-medium text-[#525252] transition-colors hover:text-[#111111]"
          >
            <Plus className="h-3 w-3" strokeWidth={2.2} />
            {isZh ? '手动添加' : 'Add manually'}
          </button>
        </div>

        <SegmentedControl
          options={SOURCE_OPTIONS.map((opt) => ({
            value: opt.value,
            label: isZh ? opt.zh : opt.en,
          }))}
          value={source}
          onChange={setSource}
          gridClass="grid-cols-2 @[210px]:grid-cols-4"
        />

        <form onSubmit={handleSearchOrResolve} className="relative">
          <EditorInput
            type="text"
            extractUrl={false}
            value={query}
            placeholder={isZh ? '搜片名 / 书名，或粘贴链接' : 'Search title or paste link'}
            onChange={(e) => setQuery(e.target.value)}
            className="py-2 pr-9 text-[12.5px]"
          />
          <button
            type="submit"
            disabled={searching || !query.trim()}
            aria-label={isZh ? '搜索' : 'Search'}
            className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[8px] text-[#525252] transition-colors hover:bg-black/[0.06] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-35"
          >
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
          </button>
        </form>

        {searchError && (
          <p className="px-0.5 text-[11px] text-[#737373]">{searchError}</p>
        )}

        {results.length > 0 && (
          <div className="space-y-1.5 rounded-[12px] bg-black/[0.035] p-1.5 ring-1 ring-black/[0.05]">
            <div className="no-scrollbar max-h-44 space-y-1 overflow-y-auto">
              {results.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-2 rounded-[9px] bg-white p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.05]"
                >
                  <div className="h-10 w-7 shrink-0 overflow-hidden rounded-[5px] bg-[#27272a]">
                    {r.cover ? (
                      <img
                        src={r.cover}
                        alt={r.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[9px] text-white/60">
                        {getShelfKindLabel(r.kind, locale).slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-[#111111]">
                      {r.title}
                    </p>
                    <p className="truncate text-[10.5px] text-[#737373]">
                      {getShelfKindLabel(r.kind, locale)}
                      {r.year ? ` · ${r.year}` : ''}
                      {` · ${getShelfSourceLabel(r.source, locale)}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddFromResult(r)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 whitespace-nowrap rounded-[8px] bg-black/[0.05] px-2 py-1 text-[11px] font-medium text-[#111111] transition-colors hover:bg-black/[0.1]"
                  >
                    {isZh ? '添加' : 'Add'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 卡片显示设置 */}
      <div className="space-y-2">
        <EditorField label={isZh ? '卡片标题' : 'Card title'}>
          <EditorInput
            type="text"
            value={data.title || ''}
            placeholder={isZh ? '最近在看 / 书影音' : 'Watching / Shelf'}
            onChange={(e) => onChange({ ...data, title: e.target.value })}
            className="text-[12.5px]"
          />
        </EditorField>

        <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
          <span className="text-[12px] font-medium text-[#262626]">
            {isZh ? '显示标题栏' : 'Show header'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showHeader}
            onClick={() => onChange({ ...data, showHeader: !showHeader })}
            className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
              showHeader ? 'bg-[#111111]' : 'bg-black/[0.15]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform ${
                showHeader ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
          <span className="text-[12px] font-medium text-[#262626]">
            {isZh ? '显示分类筛选' : 'Show category filter'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showFilter}
            onClick={() => onChange({ ...data, showFilter: !showFilter })}
            className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
              showFilter ? 'bg-[#111111]' : 'bg-black/[0.15]'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform ${
                showFilter ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {items.length > 1 && (
          <EditorField label={isZh ? '1×1 轮播间隔' : '1×1 slideshow interval'}>
            <SegmentedControl
              options={INTERVAL_OPTIONS.map((opt) => ({
                value: opt.value,
                label: isZh ? opt.zh : opt.en,
              }))}
              value={currentIntervalValue}
              onChange={(val) =>
                onChange({
                  ...data,
                  carouselAutoPlay: val > 0,
                  carouselInterval: val,
                })
              }
              gridClass="grid-cols-4"
            />
          </EditorField>
        )}
      </div>

      {/* 已添加作品：海报缩略图 + 当前编辑区 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium tracking-[-0.01em] text-[#737373]">
            {isZh ? `已添加作品（${items.length}）` : `Items (${items.length})`}
          </span>
        </div>

        <div className="rounded-[12px] bg-black/[0.035] p-2.5 ring-1 ring-black/[0.05]">
          <div className="grid grid-cols-3 gap-1.5 @[220px]:grid-cols-4">
            {items.map((item, idx) => {
              const isSelected = activeItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(item.id);
                    }
                  }}
                  title={item.title}
                  className={`group/thumb relative aspect-[2/3] cursor-pointer overflow-hidden rounded-[9px] bg-[#27272a] transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#111111] ring-offset-1 ring-offset-white'
                      : 'ring-1 ring-black/[0.08] opacity-85 hover:opacity-100'
                  }`}
                >
                  {item.cover ? (
                    <img
                      src={item.cover}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center px-1 text-center text-[9.5px] font-medium text-white/75">
                      {item.title || getShelfKindLabel(item.kind, locale)}
                    </div>
                  )}
                  <span className="pointer-events-none absolute bottom-1 left-1 rounded-[4px] bg-black/55 px-1 py-0.5 text-[9px] leading-none font-medium tabular-nums text-white backdrop-blur-sm">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={isZh ? '删除' : 'Remove'}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeItem(item.id);
                    }}
                    className="absolute top-1 right-1 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover/thumb:opacity-100 hover:bg-black/85"
                  >
                    <X className="h-2.5 w-2.5" strokeWidth={2.4} />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              aria-label={isZh ? '手动添加' : 'Add manually'}
              onClick={handleAddManual}
              className="flex aspect-[2/3] w-full cursor-pointer items-center justify-center rounded-[9px] border border-dashed border-black/20 bg-white/70 text-[#525252] transition-colors hover:border-black/35 hover:bg-white hover:text-[#111111]"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {activeItem && (
          <div className="space-y-3 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] font-medium text-[#525252]">
                {isZh
                  ? `第 ${activeIdx + 1} 部 · ${activeItem.title || '未命名作品'}`
                  : `#${activeIdx + 1} · ${activeItem.title || 'Untitled'}`}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => moveItem(activeIdx, -1)}
                  aria-label={isZh ? '前移' : 'Move earlier'}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[7px] bg-black/[0.045] text-[#525252] transition-colors hover:bg-black/[0.09] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={activeIdx >= items.length - 1}
                  onClick={() => moveItem(activeIdx, 1)}
                  aria-label={isZh ? '后移' : 'Move later'}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[7px] bg-black/[0.045] text-[#525252] transition-colors hover:bg-black/[0.09] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(activeItem.id)}
                  aria-label={isZh ? '删除当前作品' : 'Delete item'}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[7px] bg-black/[0.045] text-[#737373] transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>

            <EditorField label={isZh ? '标题' : 'Title'}>
              <EditorInput
                type="text"
                value={activeItem.title}
                onChange={(e) =>
                  patchItem(activeItem.id, { title: e.target.value })
                }
                className="text-[12.5px]"
              />
            </EditorField>

            <EditorField label={isZh ? '分类' : 'Category'}>
              <SegmentedControl
                options={KIND_OPTIONS.map((k) => ({
                  value: k,
                  label: getShelfKindLabel(k, locale),
                }))}
                value={activeItem.kind}
                onChange={(kind) => patchItem(activeItem.id, { kind })}
                gridClass="grid-cols-3 @[210px]:grid-cols-5"
              />
            </EditorField>

            <EditorField label={isZh ? '状态' : 'Status'}>
              <SegmentedControl
                options={STATUS_OPTIONS.map((s) => ({
                  value: s,
                  label: getShelfStatusLabel(activeItem.kind, s, locale),
                }))}
                value={activeItem.status}
                onChange={(status) => patchItem(activeItem.id, { status })}
                gridClass="grid-cols-3"
              />
            </EditorField>

            <div className="flex flex-col gap-1.5 rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04] @[210px]:flex-row @[210px]:items-center @[210px]:justify-between">
              <span className="whitespace-nowrap text-[12px] font-medium text-[#262626]">
                {isZh ? '个人评分' : 'Rating'}
              </span>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = (activeItem.rating ?? 0) >= n;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-label={isZh ? `${n} 星` : `${n} stars`}
                      onClick={() =>
                        patchItem(activeItem.id, {
                          rating: activeItem.rating === n ? undefined : n,
                        })
                      }
                      className="cursor-pointer p-0.5 transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          active
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#d4d4d4]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 @[210px]:grid-cols-3 @[210px]:gap-2">
              <div className="@[210px]:col-span-1">
                <EditorField label={isZh ? '年份' : 'Year'}>
                  <EditorInput
                    type="text"
                    value={activeItem.year || ''}
                    placeholder="2026"
                    onChange={(e) =>
                      patchItem(activeItem.id, {
                        year: e.target.value || undefined,
                      })
                    }
                    className="text-[12.5px]"
                  />
                </EditorField>
              </div>
              <div className="@[210px]:col-span-2">
                <EditorField label={isZh ? '副标题 / 作者' : 'Subtitle / Creator'}>
                  <EditorInput
                    type="text"
                    value={activeItem.subtitle || ''}
                    placeholder={isZh ? '导演 / 作者 / 歌手' : 'Director / Author / Artist'}
                    onChange={(e) =>
                      patchItem(activeItem.id, {
                        subtitle: e.target.value || undefined,
                      })
                    }
                    className="text-[12.5px]"
                  />
                </EditorField>
              </div>
            </div>

            <EditorField label={isZh ? '一句话短评' : 'Short note'}>
              <EditorTextarea
                rows={2}
                value={activeItem.note || ''}
                placeholder={isZh ? '写一句观后感或推荐理由…' : 'Write a short review...'}
                onChange={(e) =>
                  patchItem(activeItem.id, {
                    note: e.target.value || undefined,
                  })
                }
                className="text-[12.5px]"
              />
            </EditorField>

            <EditorField label={isZh ? '封面图' : 'Cover'}>
              <div className="flex items-center gap-1.5">
                <EditorInput
                  type="text"
                  extractUrl={false}
                  value={activeItem.cover}
                  placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
                  onChange={(e) =>
                    patchItem(activeItem.id, { cover: e.target.value })
                  }
                  className="text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={() => triggerCoverUpload(activeItem.id)}
                  disabled={uploadingId === activeItem.id}
                  aria-label={isZh ? '上传封面' : 'Upload cover'}
                  className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-black/[0.08] bg-white/85 text-[#525252] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white hover:text-[#111111]"
                >
                  {uploadingId === activeItem.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </EditorField>

            <EditorField label={isZh ? '外链 URL' : 'Link URL'}>
              <EditorInput
                type="url"
                value={activeItem.url || ''}
                placeholder="https://movie.douban.com/subject/..."
                onChange={(e) =>
                  patchItem(activeItem.id, {
                    url: e.target.value || undefined,
                  })
                }
                className="text-[12.5px]"
              />
            </EditorField>
          </div>
        )}
      </div>
    </div>
  );
}
