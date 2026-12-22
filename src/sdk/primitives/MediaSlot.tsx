import { useEffect, useRef, useState, type RefObject } from 'react';

interface MediaSlotProps {
  src?: string;
  video?: string;
  autoPlayVideo?: boolean;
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
  paused = false,
  videoRef: externalVideoRef,
  alt = '',
  className = '',
  imgClassName = '',
}: MediaSlotProps) {
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoRef = externalVideoRef ?? internalVideoRef;
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!video || !el) return;
    if (paused) {
      el.pause();
      return;
    }
    if (autoPlayVideo) {
      void el.play().catch(() => {});
    }
  }, [autoPlayVideo, video, paused, videoRef]);

  if (video && autoPlayVideo) {
    return (
      <div className={`relative overflow-hidden bg-black/[0.04] ${className}`}>
        <video
          ref={videoRef}
          src={video}
          poster={src || undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${imgClassName}`}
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
      className={`relative overflow-hidden ${className}`}
    >
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hovering ? 'scale-[1.03]' : 'scale-100'
          } ${imgClassName}`}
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
