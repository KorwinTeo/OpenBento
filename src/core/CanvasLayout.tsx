import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import {
  copyToClipboard,
  type CardSize,
  type GridPosition,
  type PageConfig,
  type PageTheme,
  type ProfileData,
  type ResolvedPageTheme,
  type WidgetInstance,
} from '../sdk';
import { getWidget } from '../registry/widgetRegistry';
import { useI18n } from '../i18n';
import { getLocalizedWidgetMeta } from '../i18n/widgetMeta';
import { ProfileColumn } from './ProfileColumn';
import { BentoGrid } from './BentoGrid';
import type { PreviewMode } from './PreviewDock';
import { getCurrentSeasonTheme, resolvePageTheme } from './theme/themes';
import {
  useLiveWeatherTheme,
  type LiveWeatherFallbackLocation,
} from './theme/useLiveWeatherTheme';
import {
  compactSectionVertically,
  normalizeSectionPositions,
  placeItemWithCollision,
} from './editor/gridLayout';
import { createWidgetFromUrl } from './editor/resolveSocialLink';

const PreviewDock = lazy(() =>
  import('./PreviewDock').then((m) => ({
    default: m.PreviewDock,
  })),
);

const WidgetMarketplaceModal = lazy(() =>
  import('./editor/WidgetMarketplaceModal').then((m) => ({
    default: m.WidgetMarketplaceModal,
  })),
);

const ThemeBackdrop = lazy(() =>
  import('./theme/ThemeBackdrop').then((m) => ({
    default: m.ThemeBackdrop,
  })),
);

interface CanvasLayoutProps {
  config: PageConfig;
}

export function CanvasLayout({ config }: CanvasLayoutProps) {
  const { locale, t } = useI18n();
  const canSaveToDisk = import.meta.env.DEV;
  const showPreviewDock = useMemo(() => {
    if (import.meta.env.DEV) return true;
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === '1';
  }, []);

  const [pageData, setPageData] = useState<PageConfig>(config);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(config),
  );
  const lastPropConfigRef = useRef<string>(savedSnapshot);

  // Sync local state when page.data.json is replaced externally (e.g. `npm run reset` during dev HMR)
  useEffect(() => {
    const nextSnapshot = JSON.stringify(config);
    if (nextSnapshot !== lastPropConfigRef.current) {
      lastPropConfigRef.current = nextSnapshot;
      setPageData(config);
      setSavedSnapshot(nextSnapshot);
    }
  }, [config]);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('desktop');
  const [editMode, setEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const handleFocusHandled = useCallback(() => setFocusItemId(null), []);
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(pageData) !== savedSnapshot,
    [pageData, savedSnapshot],
  );

  const configuredTheme = resolvePageTheme(pageData.theme);

  const fallbackLocation = useMemo<LiveWeatherFallbackLocation | undefined>(() => {
    for (const sec of pageData.sections) {
      for (const item of sec.items) {
        if (item.widget === 'map') {
          const lat = Number(item.data?.lat);
          const lon = Number(item.data?.lon);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            const label = typeof item.data?.label === 'string' ? item.data.label : undefined;
            return { lat, lon, label };
          }
        }
      }
    }
    return undefined;
  }, [pageData.sections]);

  const liveWeather = useLiveWeatherTheme(
    configuredTheme === 'weather',
    fallbackLocation,
  );

  const activeTheme: ResolvedPageTheme =
    configuredTheme === 'weather'
      ? (liveWeather.resolvedTheme ?? 'cloudy')
      : configuredTheme === 'season'
        ? getCurrentSeasonTheme()
        : configuredTheme;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = activeTheme;
    return () => {
      delete root.dataset.theme;
    };
  }, [activeTheme]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    const name = pageData.profile.name?.trim() || 'OpenBento';
    const bioLines = pageData.profile.bio.map((line) => line.trim()).filter(Boolean);
    const title = bioLines.length > 0 ? `${name} — ${bioLines.slice(0, 2).join(' · ')}` : name;
    document.title = title.length > 60 ? `${title.slice(0, 59).trimEnd()}…` : title;
  }, [pageData.profile.name, pageData.profile.bio]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyToClipboard(window.location.href);
    notify(ok ? 'Link copied' : window.location.href);
  }, [notify]);

  const enterEditMode = useCallback(() => {
    setPreviewMode('desktop');
    setEditMode(true);
    setPageData((curr) => ({
      ...curr,
      sections: curr.sections.map((section) => ({
        ...section,
        items: normalizeSectionPositions(section.items),
      })),
    }));
  }, []);

  const handleToggleEdit = useCallback(() => {
    setEditMode((prev) => {
      const next = !prev;
      if (next) {
        setPreviewMode('desktop');
        setPageData((curr) => ({
          ...curr,
          sections: curr.sections.map((section) => ({
            ...section,
            items: normalizeSectionPositions(section.items),
          })),
        }));
      }
      return next;
    });
  }, []);

  const handleChangeMode = useCallback((mode: PreviewMode) => {
    setPreviewMode(mode);
    if (mode === 'mobile') {
      setEditMode(false);
    }
  }, []);

  const handleChangeTheme = useCallback(
    (nextTheme: PageTheme) => {
      setPageData((curr) => ({
        ...curr,
        theme: nextTheme === 'default' ? undefined : nextTheme,
      }));
      const labels: Record<PageTheme, string> = {
        default: t.themeDefault,
        weather: t.themeWeatherAuto,
        season: t.themeSeason,
        sunny: t.themeSunny,
        cloudy: t.themeCloudy,
        fog: t.themeFog,
        snow: t.themeSnow,
        rain: t.themeRain,
        thunderstorm: t.themeThunderstorm,
        sleet: t.themeSleet,
        hail: t.themeHail,
        windy: t.themeWindy,
        sandstorm: t.themeSandstorm,
        spring: t.themeSpring,
        summer: t.themeSummer,
        autumn: t.themeAutumn,
        winter: t.themeWinter,
      };
      notify(t.themeChanged(labels[nextTheme]));
    },
    [notify, t],
  );

  const appendWidget = useCallback(
    (newItem: WidgetInstance, label: string) => {
      enterEditMode();
      setPageData((curr) => {
        const firstSectionId = curr.sections[0]?.id;
        if (!firstSectionId) {
          return {
            ...curr,
            sections: [
              {
                id: `section-${Date.now().toString(36)}`,
                items: normalizeSectionPositions([newItem]),
              },
            ],
          };
        }

        return {
          ...curr,
          sections: curr.sections.map((sec) =>
            sec.id === firstSectionId
              ? {
                  ...sec,
                  items: compactSectionVertically(
                    normalizeSectionPositions([...sec.items, newItem]),
                  ),
                }
              : sec,
          ),
        };
      });
      setFocusItemId(newItem.id);
      notify(t.addedWidget(label));
    },
    [enterEditMode, notify, t],
  );

  const handleAddFromUrl = useCallback(
    async (rawUrl: string): Promise<boolean> => {
      setIsAddingLink(true);
      try {
        const item = await createWidgetFromUrl(rawUrl);
        if (!item) {
          notify(t.invalidLink);
          return false;
        }
        const def = getWidget(item.widget);
        const label = def
          ? getLocalizedWidgetMeta(def.manifest.id, locale, def.manifest).name
          : item.widget;
        appendWidget(item, label);
        return true;
      } catch {
        notify(t.linkResolveFailed);
        return false;
      } finally {
        setIsAddingLink(false);
      }
    },
    [appendWidget, locale, notify, t],
  );

  const handleQuickAdd = useCallback(
    (widgetId: 'media' | 'note' | 'map' | 'title') => {
      const def = getWidget(widgetId);
      if (!def) return;
      const newItem: WidgetInstance = {
        id: `${widgetId}-${Date.now().toString(36)}`,
        widget: widgetId,
        size:
          widgetId === 'title'
            ? '4x1'
            : widgetId === 'map'
              ? '2x2'
              : '1x1',
        data:
          widgetId === 'title'
            ? { text: t.newSection }
            : { ...(def.defaultData as Record<string, unknown>) },
      };
      appendWidget(
        newItem,
        getLocalizedWidgetMeta(def.manifest.id, locale, def.manifest).name,
      );
    },
    [appendWidget, locale, t.newSection],
  );

  const handleAddWidgetFromMarketplace = useCallback(
    (widgetId: string) => {
      const def = getWidget(widgetId);
      if (!def) return;
      const newItem: WidgetInstance = {
        id: `${widgetId}-${Date.now().toString(36)}`,
        widget: widgetId,
        size:
          widgetId === 'title'
            ? '4x1'
            : widgetId === 'map'
              ? '2x2'
              : widgetId === 'music'
                ? '2x1'
                : def.manifest.defaultSize,
        data:
          widgetId === 'title'
            ? { text: t.newSection }
            : widgetId === 'music'
              ? {
                  platform: 'local',
                  kind: 'track',
                  url: '',
                  title: t.musicDefaultTitle,
                  artist: t.musicDefaultArtist,
                }
              : { ...(def.defaultData as Record<string, unknown>) },
      };
      setMarketplaceOpen(false);
      appendWidget(
        newItem,
        getLocalizedWidgetMeta(def.manifest.id, locale, def.manifest).name,
      );
    },
    [appendWidget, locale, t.musicDefaultArtist, t.musicDefaultTitle, t.newSection],
  );

  const handleMoveItem = useCallback(
    (sectionId: string, itemId: string, position: GridPosition) => {
      setPageData((curr) => ({
        ...curr,
        sections: curr.sections.map((section) =>
          section.id === sectionId
            ? {
                ...section,
                items: placeItemWithCollision(section.items, itemId, position),
              }
            : section,
        ),
      }));
    },
    [],
  );

  const handleResizeItem = useCallback(
    (sectionId: string, itemId: string, nextSize: CardSize) => {
      setPageData((curr) => ({
        ...curr,
        sections: curr.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const target = section.items.find((i) => i.id === itemId);
          if (!target) return section;
          const pos = target.position ?? { x: 1, y: 1 };
          return {
            ...section,
            items: placeItemWithCollision(section.items, itemId, pos, nextSize),
          };
        }),
      }));
    },
    [],
  );

  const handleDeleteItem = useCallback((sectionId: string, itemId: string) => {
    setPageData((curr) => ({
      ...curr,
      sections: curr.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: compactSectionVertically(
                section.items.filter((i) => i.id !== itemId),
              ),
            }
          : section,
      ),
    }));
  }, []);

  const handleUpdateWidget = useCallback(
    (
      sectionId: string,
      itemId: string,
      patch: {
        size?: CardSize;
        data?: Record<string, unknown>;
      },
    ) => {
      setPageData((curr) => ({
        ...curr,
        sections: curr.sections.map((sec) => {
          if (sec.id !== sectionId) return sec;
          let items = sec.items.map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              ...(patch.data !== undefined ? { data: patch.data } : {}),
            };
          });
          if (patch.size !== undefined) {
            const target = items.find((i) => i.id === itemId);
            if (target) {
              items = placeItemWithCollision(
                items,
                itemId,
                target.position ?? { x: 1, y: 1 },
                patch.size,
              );
            }
          }
          return { ...sec, items };
        }),
      }));
    },
    [],
  );

  const handleUpdateProfile = useCallback((patch: Partial<ProfileData>) => {
    setPageData((curr) => ({
      ...curr,
      profile: { ...curr.profile, ...patch },
    }));
  }, []);

  const handleUpdateSectionTitle = useCallback(
    (sectionId: string, title: string) => {
      setPageData((curr) => ({
        ...curr,
        sections: curr.sections.map((sec) =>
          sec.id === sectionId ? { ...sec, title } : sec,
        ),
      }));
    },
    [],
  );

  const handleRemoveSectionTitle = useCallback((sectionId: string) => {
    setPageData((curr) => ({
      ...curr,
      sections: curr.sections
        .map((sec) =>
          sec.id === sectionId ? { ...sec, title: undefined } : sec,
        )
        .filter((sec) => sec.title !== undefined || sec.items.length > 0),
    }));
  }, []);

  const handleReset = useCallback(() => {
    try {
      const restored = JSON.parse(savedSnapshot) as PageConfig;
      setPageData(restored);
      notify('Changes discarded');
    } catch {
      setPageData(config);
    }
  }, [savedSnapshot, config, notify]);

  const handleSave = useCallback(async () => {
    if (!canSaveToDisk) {
      const blob = new Blob([`${JSON.stringify(pageData, null, 2)}\n`], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'page.data.json';
      a.click();
      URL.revokeObjectURL(url);
      notify('Exported page.data.json');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/__bento/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pageData),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setSavedSnapshot(JSON.stringify(pageData));
    } catch {
      notify(t.autoSaveFailed);
    } finally {
      setIsSaving(false);
    }
  }, [canSaveToDisk, pageData, notify, t.autoSaveFailed]);

  // Debounced auto-save in local dev mode (matches Bento.me's seamless Saving... flow)
  useEffect(() => {
    if (!canSaveToDisk || !isDirty) return;

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const snapshot = JSON.stringify(pageData);
      setIsSaving(true);
      try {
        const res = await fetch('/__bento/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: snapshot,
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (!cancelled) {
          setSavedSnapshot(snapshot);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!cancelled) notify(t.autoSaveFailed);
      } finally {
        if (!cancelled) setIsSaving(false);
      }
    }, 600);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [canSaveToDisk, isDirty, pageData, notify, t.autoSaveFailed]);

  const forceMobile = showPreviewDock && previewMode === 'mobile';
  const activeEditMode = showPreviewDock && editMode && !forceMobile;

  return (
    <div
      data-theme={activeTheme}
      className="relative min-h-dvh overflow-x-clip bg-[var(--bento-canvas)] transition-colors duration-500"
    >
      {!forceMobile && activeTheme !== 'default' && (
        <Suspense fallback={null}>
          <ThemeBackdrop theme={activeTheme} />
        </Suspense>
      )}

      {forceMobile ? (
        <div className="flex justify-center px-4 pt-10 pb-28">
          <div className="relative w-[390px] max-w-full overflow-hidden rounded-[40px] bg-[var(--bento-canvas)] px-5 py-9 shadow-[0_24px_64px_rgba(0,0,0,0.09)] ring-1 ring-black/8 transition-colors duration-500">
            {activeTheme !== 'default' && (
              <Suspense fallback={null}>
                <ThemeBackdrop theme={activeTheme} scoped />
              </Suspense>
            )}
            <div className="relative z-10 flex flex-col gap-10">
              <ProfileColumn profile={pageData.profile} theme={activeTheme} forceMobile />
              <BentoGrid
                sections={pageData.sections}
                theme={activeTheme}
                forceMobile
                onNotify={notify}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 mx-auto max-w-[1380px] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(2.5rem,calc(env(safe-area-inset-top)+1.5rem))] sm:px-10 sm:pt-12 lg:px-14 lg:pt-16">
          <div className="flex flex-col gap-12 lg:flex-row lg:gap-16 xl:gap-24">
            <ProfileColumn
              profile={pageData.profile}
              theme={activeTheme}
              editMode={activeEditMode}
              onUpdateProfile={handleUpdateProfile}
            />
            <div className={`min-w-0 flex-1 ${showPreviewDock ? 'pb-32' : 'pb-20'}`}>
              <BentoGrid
                sections={pageData.sections}
                theme={activeTheme}
                editMode={activeEditMode}
                focusItemId={focusItemId}
                onFocusHandled={handleFocusHandled}
                onNotify={notify}
                onMoveItem={handleMoveItem}
                onResizeItem={handleResizeItem}
                onUpdateItemData={(sectionId, itemId, data) =>
                  handleUpdateWidget(sectionId, itemId, { data })
                }
                onDeleteItem={handleDeleteItem}
                onUpdateSectionTitle={handleUpdateSectionTitle}
                onRemoveSectionTitle={handleRemoveSectionTitle}
              />
            </div>
          </div>
        </div>
      )}

      {showPreviewDock && (
        <Suspense fallback={null}>
          <PreviewDock
            mode={previewMode}
            theme={configuredTheme}
            liveWeather={liveWeather}
            editMode={activeEditMode}
            isDirty={isDirty}
            isSaving={isSaving}
            canSaveToDisk={canSaveToDisk}
            isAddingLink={isAddingLink}
            onChangeMode={handleChangeMode}
            onChangeTheme={handleChangeTheme}
            onToggleEdit={handleToggleEdit}
            onCopyLink={handleCopyLink}
            onSave={handleSave}
            onReset={handleReset}
            onAddFromUrl={handleAddFromUrl}
            onQuickAdd={handleQuickAdd}
            onOpenMarketplace={() => setMarketplaceOpen(true)}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <WidgetMarketplaceModal
          open={marketplaceOpen}
          onClose={() => setMarketplaceOpen(false)}
          onSelectWidget={handleAddWidgetFromMarketplace}
        />
      </Suspense>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 ${
              showPreviewDock
                ? 'bottom-[max(6rem,calc(env(safe-area-inset-bottom)+5rem))]'
                : 'bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))]'
            }`}
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-4 py-2 text-[12.5px] font-medium text-white shadow-[0_10px_28px_rgba(0,0,0,0.18)]">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>{toast}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
