import type { ReactNode } from 'react';

export type ActionPillTone =
  | 'blue'
  | 'sky'
  | 'red'
  | 'indigo'
  | 'dark'
  | 'green'
  | 'outline';

const PILL_STYLES: Record<ActionPillTone, string> = {
  blue: 'bg-[#2B9CF2] text-white hover:bg-[#1E8FE5]',
  sky: 'bg-[#55ACEE] text-white hover:bg-[#439FE5]',
  red: 'bg-[#FF0000] text-white hover:bg-[#E00000]',
  indigo: 'bg-[#5B54E8] text-white hover:bg-[#4D46D6]',
  dark: 'bg-[#111111] text-white hover:bg-[#27272A]',
  green: 'bg-[#4ADE80] text-[#052E16] hover:bg-[#3BD172]',
  outline:
    'bg-white text-[#111111] ring-1 ring-black/10 hover:bg-[#FAFAFA] hover:ring-black/18',
};

interface ActionPillProps {
  tone?: ActionPillTone;
  count?: string;
  children: ReactNode;
  className?: string;
}

export function ActionPill({
  tone = 'outline',
  count,
  children,
  className = '',
}: ActionPillProps) {
  return (
    <span
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold tracking-[-0.01em] transition-colors xl:px-3.5 ${PILL_STYLES[tone]} ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {children}
      </span>
      {count && (
        <span className="whitespace-nowrap font-normal opacity-80 tabular-nums">
          {count}
        </span>
      )}
    </span>
  );
}
