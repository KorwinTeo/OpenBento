import { useEffect, useRef, useState } from 'react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import type { NoteFont, NoteWidgetData } from '../types';

const FONT_CLASS: Record<NoteFont, string> = {
  sans: 'font-sans',
  serif: 'font-[Georgia,"Songti_SC","Noto_Serif_SC",serif]',
  mono: 'font-mono',
};

function QuoteMark({ large = false }: { large?: boolean }) {
  return (
    <svg
      viewBox="0 0 36 28"
      fill="none"
      aria-hidden="true"
      className={large ? 'h-7 w-9 shrink-0 text-[#111111]' : 'h-5 w-6 shrink-0 text-[#111111]'}
    >
      <path
        fill="currentColor"
        d="M8.5 27.2C3.9 27.2 0.8 23.8 0.8 18.4 0.8 10.7 6.3 4.2 14.3 0.8L16.2 3.8C11.4 6.5 9.1 10.1 8.6 13.7C9.4 13.3 10.3 13.1 11.4 13.1C15.1 13.1 17.8 16 17.8 19.9C17.8 24.1 14.1 27.2 8.5 27.2ZM26.7 27.2C22.1 27.2 19 23.8 19 18.4C19 10.7 24.5 4.2 32.5 0.8L34.4 3.8C29.6 6.5 27.3 10.1 26.8 13.7C27.6 13.3 28.5 13.1 29.6 13.1C33.3 13.1 36 16 36 19.9C36 24.1 32.3 27.2 26.7 27.2Z"
      />
    </svg>
  );
}

function QuoteCardBody({
  data,
  large = false,
}: {
  data: NoteWidgetData;
  large?: boolean;
}) {
  const { locale } = useI18n();
  const fontClass = FONT_CLASS[data.font ?? 'sans'];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [maxLines, setMaxLines] = useState<number | undefined>(undefined);

  useEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) return;

    const measure = () => {
      const height = container.clientHeight;
      if (height <= 0) return;
      const computed = window.getComputedStyle(textEl);
      const lineHeight =
        parseFloat(computed.lineHeight) || (large ? 27.65 : 21);
      const fittingLines = Math.max(1, Math.floor((height + 2) / lineHeight));
      setMaxLines((prev) => (prev === fittingLines ? prev : fittingLines));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
  }, [large, data.font, data.content]);

  return (
    <WidgetFrame
      tone="white"
      padding="none"
      className={`flex flex-col justify-start gap-2.5 overflow-hidden ${
        large ? 'p-6' : 'p-5'
      }`}
    >
      <QuoteMark large={large} />
      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden">
        <p
          ref={textRef}
          style={
            maxLines
              ? {
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: maxLines,
                  overflow: 'hidden',
                }
              : undefined
          }
          className={`${fontClass} whitespace-pre-line font-normal tracking-[-0.01em] text-[#27272A] ${
            large ? 'text-[17.5px] leading-[1.58]' : 'text-[14px] leading-[1.5]'
          }`}
        >
          {data.content || (locale === 'zh' ? '写点什么...' : 'Write something...')}
        </p>
      </div>
    </WidgetFrame>
  );
}

export function View1x1({ data }: WidgetViewProps<NoteWidgetData>) {
  return <QuoteCardBody data={data} />;
}
export function View2x1({ data }: WidgetViewProps<NoteWidgetData>) {
  return <QuoteCardBody data={data} />;
}
export function View1x2({ data }: WidgetViewProps<NoteWidgetData>) {
  return <QuoteCardBody data={data} />;
}
export function View2x2({ data }: WidgetViewProps<NoteWidgetData>) {
  return <QuoteCardBody data={data} large />;
}
