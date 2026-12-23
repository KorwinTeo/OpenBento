import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { BrandIconSvg, type SurfaceTone, type WidgetIcon } from '../../sdk';
import { useI18n } from '../../i18n';

const FLIP_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

interface FlippableCardProps {
  isFlipped: boolean;
  icon: WidgetIcon;
  name: string;
  tone?: SurfaceTone;
  front: ReactNode;
  back: ReactNode;
  onDone: () => void;
}

export function FlippableCard({
  isFlipped,
  icon,
  name,
  tone = 'white',
  front,
  back,
  onDone,
}: FlippableCardProps) {
  const { t } = useI18n();
  return (
    <div className="relative h-full w-full [perspective:1100px]">
      <motion.div
        initial={false}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={FLIP_SPRING}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative h-full w-full"
      >
        {/* Front Face */}
        <div
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
          className={`absolute inset-0 h-full w-full ${
            isFlipped ? 'pointer-events-none' : ''
          }`}
        >
          {front}
        </div>

        {/* Back Face — In-place Widget Editor */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={`widget-surface tone-${tone} absolute inset-0 flex h-full w-full flex-col gap-3.5 overflow-hidden p-4 xl:p-5 ${
            isFlipped ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0 overflow-hidden rounded-[8px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/6">
                {typeof icon === 'function' ? (
                  (() => {
                    const CustomIcon = icon;
                    return <CustomIcon size={28} />;
                  })()
                ) : (
                  <BrandIconSvg name={icon} size={28} />
                )}
              </span>
              <span className="truncate text-[14px] font-medium tracking-[-0.015em] text-[#111111]">
                {name}
              </span>
            </div>

            <button
              type="button"
              aria-label={t.doneEditing}
              onClick={(e) => {
                e.stopPropagation();
                onDone();
              }}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-white transition-transform hover:scale-105 active:scale-95"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
            </button>
          </div>

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
            {isFlipped ? back : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
