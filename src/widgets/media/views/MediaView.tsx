import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  MediaSlot,
  WidgetFrame,
  type WidgetViewProps,
} from '../../../sdk';
import type { MediaCaptionAlign, MediaWidgetData } from '../types';

const CAPTION_JUSTIFY_CLASS: Record<MediaCaptionAlign, string> = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
};

function CaptionPill({ text }: { text: string }) {
  return (
    <span className="inline-flex h-7 max-w-full items-center rounded-full bg-white/92 px-3.5 text-[12px] font-medium text-[#111111] shadow-[0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] backdrop-blur-xl">
      <span className="truncate">{text}</span>
    </span>
  );
}

export function MediaView({ data, tone = 'white' }: WidgetViewProps<MediaWidgetData>) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const cardVideoRef = useRef<HTMLVideoElement | null>(null);
  const startTimeRef = useRef(0);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const canOpenLightbox = Boolean(!data.url && (data.video || data.image));
  const isContain = data.fit === 'contain';
  const justifyClass = CAPTION_JUSTIFY_CLASS[data.captionAlign ?? 'left'];

  const handleOpenLightbox = () => {
    if (cardVideoRef.current) {
      startTimeRef.current = cardVideoRef.current.currentTime || 0;
      cardVideoRef.current.pause();
    } else {
      startTimeRef.current = 0;
    }
    setLightboxOpen(true);
  };

  return (
    <>
      <WidgetFrame
        tone={tone}
        href={data.url}
        onClick={canOpenLightbox ? handleOpenLightbox : undefined}
        padding="none"
      >
        {isContain ? (
          <div className="flex h-full w-full flex-col bg-[#F5F5F4]">
            <MediaSlot
              src={data.image}
              video={data.video}
              autoPlayVideo
              muted={!data.sound}
              fit="contain"
              objectPosition={data.position}
              paused={lightboxOpen}
              videoRef={cardVideoRef}
              alt={data.caption ?? ''}
              className="min-h-0 w-full flex-1"
            />
            {data.caption && (
              <div className={`-mt-0.5 flex shrink-0 px-3.5 pb-3.5 ${justifyClass}`}>
                <CaptionPill text={data.caption} />
              </div>
            )}
          </div>
        ) : (
          <>
            <MediaSlot
              src={data.image}
              video={data.video}
              autoPlayVideo
              muted={!data.sound}
              fit="cover"
              objectPosition={data.position}
              paused={lightboxOpen}
              videoRef={cardVideoRef}
              alt={data.caption ?? ''}
              className="h-full w-full"
            />
            {data.caption && (
              <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex p-3.5 ${justifyClass}`}>
                <CaptionPill text={data.caption} />
              </div>
            )}
          </>
        )}
      </WidgetFrame>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxOpen && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={data.caption || 'Media preview'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={() => setLightboxOpen(false)}
                className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-black/88 p-6"
              >
                <button
                  type="button"
                  aria-label="关闭预览"
                  onClick={() => setLightboxOpen(false)}
                  className="fixed top-5 right-5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>

                <motion.div
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.98, opacity: 0 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col items-center gap-3 will-change-transform"
                >
                  {data.video ? (
                    <video
                      src={data.video}
                      controls
                      autoPlay
                      loop
                      playsInline
                      preload="auto"
                      onLoadedMetadata={(e) => {
                        if (startTimeRef.current > 0) {
                          e.currentTarget.currentTime = startTimeRef.current;
                        }
                      }}
                      className="max-h-[84vh] max-w-[92vw] rounded-[18px] bg-black shadow-2xl"
                    />
                  ) : data.image ? (
                    <img
                      src={data.image}
                      alt={data.caption ?? ''}
                      className="max-h-[84vh] max-w-[92vw] rounded-[18px] object-contain shadow-2xl"
                    />
                  ) : null}

                  {data.caption && (
                    <div className="max-w-[80vw] truncate rounded-full bg-white/12 px-4 py-1.5 text-[13px] font-medium text-white/95">
                      {data.caption}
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
