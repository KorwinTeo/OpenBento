import { useEffect, useRef, useState, type RefObject } from 'react';

const OBJECT_POSITION_CLASS = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
} as const;

interface MediaSlotProps {
  src?: string;
  video?: string;
  autoPlayVideo?: boolean;
  muted?: boolean;
  fit?: 'cover' | 'contain';
  objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right';
  paused?: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  alt?: string;
  className?: string;
  imgClassName?: string;
}

export function MediaSlot({
  src,
  video,
  autoPlayVideo = false,
  muted = true,
  fit = 'cover',
  objectPosition = 'center',
  paused = false,
  videoRef: externalVideoRef,
  alt = '',
  className = '',
  imgClassName = '',
}: MediaSlotProps) {
  const positionClass = OBJECT_POSITION_CLASS[objectPosition];
  const isContain = fit === 'contain';
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = externalVideoRef ?? internalVideoRef;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (!video || !autoPlayVideo) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { rootMargin: '120px 0px', threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [video, autoPlayVideo]);

  useEffect(() => {
    const el = videoRef.current;
    if (!video || !el) return;
    if (paused || !inView) {
      el.pause();
      return;
    }
    if (!autoPlayVideo) return;

    let cancelled = false;
    const cleanupGesture = () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
    };
    const onFirstGesture = () => {
      cleanupGesture();
      if (cancelled) return;
      el.muted = false;
      void el.play().catch(() => {});
    };

    if (muted) {
      el.muted = true;
      void el.play().catch(() => {});
    } else {
      el.muted = false;
      el.play().catch(() => {
        if (cancelled) return;
        // Browser blocked unmuted autoplay before user gesture:
        // keep video playing muted and unmute on first interaction.
        el.muted = true;
        void el.play().catch(() => {});
        window.addEventListener('pointerdown', onFirstGesture, { once: true });
        window.addEventListener('keydown', onFirstGesture, { once: true });
        window.addEventListener('touchstart', onFirstGesture, { once: true });
      });
    }

    return () => {
      cancelled = true;
      cleanupGesture();
    };
  }, [autoPlayVideo, video, paused, inView, muted, videoRef]);

  if (video && autoPlayVideo) {
    return (
      <div
        ref={containerRef}
        className={`relative overflow-hidden rounded-[inherit] ${
          isContain
            ? 'flex items-center justify-center bg-[#F5F5F4] p-3.5'
            : 'bg-black/[0.04]'
        } ${className}`}
      >
        <video
          ref={videoRef}
          src={video}
          poster={src || undefined}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          className={
            isContain
              ? `max-h-full max-w-full transform-gpu rounded-[10px] object-contain shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [backface-visibility:hidden] group-hover:scale-[1.02] ${imgClassName}`
              : `h-full w-full transform-gpu object-cover ${positionClass} transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [backface-visibility:hidden] group-hover:scale-[1.03] ${imgClassName}`
          }
        />
      </div>
    );
  }

  const handleEnter = () => {
    setHovering(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => {});
    }
  };

  const handleLeave = () => {
    setHovering(false);
    videoRef.current?.pause();
  };

  return (
    <div
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden rounded-[inherit] ${
        isContain ? 'flex items-center justify-center bg-[#F5F5F4] p-3.5' : ''
      } ${className}`}
    >
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={
            isContain
              ? `max-h-full max-w-full rounded-[10px] object-contain shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/[0.06] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  hovering ? 'scale-[1.02]' : 'scale-100'
                } ${imgClassName}`
              : `h-full w-full object-cover ${positionClass} transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  hovering ? 'scale-[1.03]' : 'scale-100'
                } ${imgClassName}`
          }
        />
      )}
      {video && (
        <video
          ref={videoRef}
          src={video}
          muted
          loop
          playsInline
          preload="metadata"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            hovering ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
