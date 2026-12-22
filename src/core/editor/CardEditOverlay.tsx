import { SlidersHorizontal, Trash2 } from 'lucide-react';
import type { CardSize } from '../../sdk';

function SizeGlyph({ size }: { size: CardSize }) {
  switch (size) {
    case '1x1':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case '2x1':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="2" y="5" width="12" height="6" rx="2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case '1x2':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="5" y="2" width="6" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case '2x2':
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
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

interface CardEditOverlayProps {
  currentSize: CardSize;
  supportedSizes: readonly CardSize[];
  visible: boolean;
  showEdit?: boolean;
  onSelectSize: (size: CardSize) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function CardEditOverlay({
  currentSize,
  supportedSizes,
  visible,
  showEdit = true,
  onSelectSize,
  onEdit,
  onDelete,
}: CardEditOverlayProps) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-150 ${
        visible ? 'opacity-100' : 'opacity-0 group-hover/edit:opacity-100'
      }`}
    >
      {/* Top-left delete button */}
      <button
        type="button"
        aria-label="Remove widget"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="pointer-events-auto absolute -top-2.5 -left-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[#525252] shadow-[0_4px_12px_rgba(0,0,0,0.14)] ring-1 ring-black/10 transition-colors hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
      </button>

      {/* Top-right edit properties button (only for widgets with a custom Editor) */}
      {showEdit && (
        <button
          type="button"
          aria-label="Edit widget"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className="pointer-events-auto absolute -top-2.5 -right-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[#525252] shadow-[0_4px_12px_rgba(0,0,0,0.14)] ring-1 ring-black/10 transition-colors hover:bg-[#111111] hover:text-white"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      )}

      {/* Bottom floating size toolbar (Bento.me style) */}
      {supportedSizes.length > 1 && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-[12px] bg-[#141416]/95 p-1 text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] ring-1 ring-white/10 backdrop-blur-md"
        >
          {supportedSizes.map((size) => {
            const active = size === currentSize;
            return (
              <button
                key={size}
                type="button"
                aria-label={`Resize to ${size}`}
                title={size}
                onClick={() => {
                  if (!active) onSelectSize(size);
                }}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors ${
                  active
                    ? 'bg-white text-[#111111]'
                    : 'text-white/75 hover:bg-white/12 hover:text-white'
                }`}
              >
                <SizeGlyph size={size} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
