import type { ReactNode } from 'react';

interface StatPillProps {
  icon: ReactNode;
  value: string;
  tone?: 'default' | 'blue';
  className?: string;
}

export function StatPill({
  icon,
  value,
  tone = 'default',
  className = '',
}: StatPillProps) {
  const styles =
    tone === 'blue'
      ? 'bg-[#3B82F6] text-white'
      : 'bg-white text-[#27272A] ring-1 ring-black/10';

  return (
    <span
      className={`inline-flex h-7 min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[8px] px-2 text-[11.5px] font-medium tabular-nums ${styles} ${className}`}
    >
      <span className="inline-flex shrink-0 items-center">{icon}</span>
      <span className="truncate">{value}</span>
    </span>
  );
}
