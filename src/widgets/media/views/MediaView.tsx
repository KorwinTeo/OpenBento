import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react';
import {
  MediaSlot,
  WidgetFrame,
  type WidgetViewProps,
} from '../../../sdk';
import { useI18n } from '../../../i18n';
import type { MediaCaptionAlign, MediaWidgetData } from '../types';

const OBJECT_POSITION_CLASS = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
} as const;

const CAPTION_JUSTIFY_CLASS: Record<MediaCaptionAlign, string> = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
};

let scrollLockCount = 0;
let savedBodyOverflow = '';

function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (scrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
  return () => {
    scrollLockCount = Math.max(0, scrollLockCount - 1);
    if (scrollLockCount === 0) {
      document.body.style.overflow = savedBodyOverflow;
    }
  };
}

interface LightboxVideoProps {
  src: string;
  poster?: string;
  controlsVisible: boolean;
  onRevealControls: () => void;
}

function LightboxVideo({
  src,
  poster,
  controlsVisible,
  onRevealControls,
}: LightboxVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;
    el.play().catch(() => {
      if (cancelled) return;
      // Mobile / Safari blocked unmuted autoplay: fall back to muted playback
      // and reveal controls so the user can unmute or control playback.
      el.muted = true;
      void el.play().catch(() => {});
      onRevealControls();
    });
    return () => {
      cancelled = true;
    };
  }, [src, onRevealControls]);

  return (
    <video
      ref={videoRef}
      src={src}
      poster={poster}
      controls={controlsVisible}
      autoPlay
      loop
      playsInline
      preload="auto"
      onClick={(e) => {
        if (!controlsVisible) {
          onRevealControls();
          if (e.currentTarget.paused) {
            void e.currentTarget.play().catch(() => {});
          }
        }
      }}
      className={`max-h-[84dvh] max-w-[92vw] rounded-[18px] bg-black shadow-2xl ${
        controlsVisible ? '' : 'cursor-pointer'
      }`}
    />
  );
}

function CaptionPill({ text }: { text: string }) {
  return (
    <span className="inline-flex h-7 max-w-full items-center rounded-full bg-white/92 px-3.5 text-[12px] font-medium text-[#111111] shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] backdrop-blur-xl">
      <span className="truncate">{text}</span>
    </span>
  );
}

export function MediaView({ data, tone = 'white' }: WidgetViewProps<MediaWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxControlsVisible, setLightboxControlsVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const cardVideoRef = useRef<HTMLVideoElement | null>(null);
  const slides =
    data.slides && data.slides.length > 0 ? data.slides : null;
  const isCarousel = Boolean(!data.video && slides && slides.length > 1);
  const slideCount = slides?.length ?? 0;
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;
  const currentSlide = isCarousel && slides ? slides[safeIndex] : null;
  const displayImage = currentSlide ? currentSlide.image : data.image;
  const displayCaption = currentSlide ? currentSlide.caption : data.caption;
  const displayUrl = currentSlide ? (currentSlide.url || data.url) : data.url;
  const showCardCaption = Boolean(displayCaption && (data.showCaption ?? true));

  const [loadedSlides, setLoadedSlides] = useState<Set<string>>(() =>
    slides?.[0]?.image ? new Set([slides[0].image]) : new Set(),
  );

  useEffect(() => {
    if (!isCarousel || !slides || slideCount <= 1) return;
    const currentUrl = slides[safeIndex]?.image;
    const nextUrl = slides[(safeIndex + 1) % slideCount]?.image;
    const shouldPrefetchNext = hovering || lightboxOpen || safeIndex > 0;
    setLoadedSlides((prev) => {
      const hasCurrent = !currentUrl || prev.has(currentUrl);
      const hasNext = !shouldPrefetchNext || !nextUrl || prev.has(nextUrl);
      if (hasCurrent && hasNext) return prev;
      const next = new Set(prev);
      if (currentUrl) next.add(currentUrl);
      if (shouldPrefetchNext && nextUrl) next.add(nextUrl);
      return next;
    });
  }, [isCarousel, slides, slideCount, safeIndex, hovering, lightboxOpen]);

  useEffect(() => {
    if (!isCarousel || slideCount <= 1) return;
    const intervalSec = data.interval ?? 4;
    if (intervalSec <= 0 || hovering || lightboxOpen) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, intervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [isCarousel, slideCount, data.interval, hovering, lightboxOpen]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const unlockScroll = lockBodyScroll();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (isCarousel && e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
      } else if (isCarousel && e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slideCount);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, isCarousel, slideCount]);

  const hasMedia = Boolean(data.video || displayImage);
  const canOpenLightbox = Boolean(!displayUrl && hasMedia);
  const isContain = data.fit === 'contain';
  const justifyClass = CAPTION_JUSTIFY_CLASS[data.captionAlign ?? 'left'];

  if (!hasMedia) {
    const isDark = tone === 'dark';
    return (
      <WidgetFrame tone={tone} padding="compact">
        <div
          className={`flex h-full w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed px-4 text-center ${
            isDark
              ? 'border-white/15 bg-white/[0.03] text-white/55'
              : 'border-black/12 bg-black/[0.02] text-[#737373]'
          }`}
        >
          <ImagePlus className="h-5 w-5 opacity-60" strokeWidth={1.6} />
          <p className="text-[12px] font-medium">
            {isZh ? '添加图片或视频' : 'Add image or video'}
          </p>
        </div>
      </WidgetFrame>
    );
  }

  const handleOpenLightbox = () => {
    if (cardVideoRef.current) {
      cardVideoRef.current.pause();
    }
    setLightboxControlsVisible(false);
    setLightboxOpen(true);
  };

  const stepSlide = (delta: number) => {
    if (!isCarousel) return;
    setActiveIndex((prev) => (prev + delta + slideCount) % slideCount);
  };

  const renderCarouselMedia = (className: string) => (
    <div
      className={`relative overflow-hidden ${
        isContain ? 'bg-[#F5F5F4]' : 'bg-black/[0.04]'
      } ${className}`}
    >
      {slides!.map((slide, idx) => {
        const active = idx === safeIndex;
        return (
          <div
            key={`${idx}-${slide.image}`}
            aria-hidden={!active}
            className={`absolute inset-0 transition-opacity duration-500 ease-in-out will-change-[opacity] ${
              isContain ? 'flex items-center justify-center p-3.5' : ''
            } ${active ? 'z-[1] opacity-100' : 'pointer-events-none z-0 opacity-0'}`}
          >
            {idx === safeIndex || loadedSlides.has(slide.image) ? (
              <img
                src={slide.image}
                alt={slide.caption ?? ''}
                loading="lazy"
                decoding="async"
                draggable={false}
                className={
                  isContain
                    ? 'max-h-full max-w-full rounded-[10px] object-contain shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06]'
                    : `h-full w-full object-cover ${OBJECT_POSITION_CLASS[slide.position ?? data.position ?? 'center']}`
                }
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div
        className="h-full w-full"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
      >
        <WidgetFrame
          tone={tone}
          href={displayUrl}
          onClick={canOpenLightbox ? handleOpenLightbox : undefined}
          ariaLabel={
            canOpenLightbox
              ? displayCaption || (isZh ? '预览媒体' : 'Preview media')
              : undefined
          }
          padding="none"
        >
          {isContain ? (
            <div className="flex h-full w-full flex-col overflow-hidden rounded-[calc(var(--bento-radius)-1px)] bg-[#F5F5F4] [clip-path:inset(0_round_calc(var(--bento-radius)-1px))]">
              {isCarousel ? (
                renderCarouselMedia('min-h-0 w-full flex-1')
              ) : (
                <MediaSlot
                  src={displayImage}
                  video={data.video}
                  autoPlayVideo
                  muted={!data.sound}
                  fit="contain"
                  objectPosition={data.position}
                  paused={lightboxOpen}
                  videoRef={cardVideoRef}
                  alt={displayCaption ?? ''}
                  className="min-h-0 w-full flex-1"
                />
              )}
              {showCardCaption && (
                <div className={`-mt-0.5 flex shrink-0 px-3.5 pb-3.5 ${justifyClass}`}>
                  <CaptionPill text={displayCaption!} />
                </div>
              )}
            </div>
          ) : (
            <div className="relative h-full w-full overflow-hidden rounded-[calc(var(--bento-radius)-1px)] [clip-path:inset(0_round_calc(var(--bento-radius)-1px))]">
              {isCarousel ? (
                renderCarouselMedia('h-full w-full')
              ) : (
                <MediaSlot
                  src={displayImage}
                  video={data.video}
                  autoPlayVideo
                  muted={!data.sound}
                  fit="cover"
                  objectPosition={data.position}
                  paused={lightboxOpen}
                  videoRef={cardVideoRef}
                  alt={displayCaption ?? ''}
                  className="h-full w-full"
                />
              )}
              {showCardCaption && (
                <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 flex p-3.5 ${justifyClass}`}>
                  <CaptionPill text={displayCaption!} />
                </div>
              )}
            </div>
          )}
        </WidgetFrame>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxOpen && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={displayCaption || 'Media preview'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={() => setLightboxOpen(false)}
                className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-black/88 p-6"
              >
                <button
                  type="button"
                  aria-label={isZh ? '关闭预览' : 'Close preview'}
                  onClick={() => setLightboxOpen(false)}
                  className="fixed top-[max(1.25rem,env(safe-area-inset-top))] right-[max(1.25rem,env(safe-area-inset-right))] flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>

                {isCarousel && (
                  <>
                    <button
                      type="button"
                      aria-label={isZh ? '上一张' : 'Previous'}
                      onClick={(e) => {
                        e.stopPropagation();
                        stepSlide(-1);
                      }}
                      className="fixed top-1/2 left-[max(0.75rem,env(safe-area-inset-left))] flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                    >
                      <ChevronLeft className="h-6 w-6" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      aria-label={isZh ? '下一张' : 'Next'}
                      onClick={(e) => {
                        e.stopPropagation();
                        stepSlide(1);
                      }}
                      className="fixed top-1/2 right-[max(0.75rem,env(safe-area-inset-right))] flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                    >
                      <ChevronRight className="h-6 w-6" strokeWidth={2} />
                    </button>
                  </>
                )}

                <motion.div
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.98, opacity: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col items-center gap-3 will-change-transform"
                >
                  {data.video ? (
                    <LightboxVideo
                      src={data.video}
                      poster={displayImage || undefined}
                      controlsVisible={lightboxControlsVisible}
                      onRevealControls={() => setLightboxControlsVisible(true)}
                    />
                  ) : displayImage ? (
                    <img
                      src={displayImage}
                      alt={displayCaption ?? ''}
                      className="max-h-[84dvh] max-w-[92vw] rounded-[18px] object-contain shadow-2xl"
                    />
                  ) : null}

                  {(displayCaption || isCarousel) && (
                    <div className="flex max-w-[80vw] items-center gap-2 rounded-full bg-white/12 px-4 py-1.5 text-[13px] font-medium text-white/95">
                      {isCarousel && (
                        <span className="shrink-0 tabular-nums text-white/70">
                          {safeIndex + 1} / {slideCount}
                        </span>
                      )}
                      {displayCaption && <span className="truncate">{displayCaption}</span>}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
