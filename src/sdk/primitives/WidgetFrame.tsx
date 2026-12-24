import type { ReactNode } from 'react';
import type { SurfaceTone } from '../types';
import { sanitizeHref } from '../utils/sanitizeHref';

const TONE_CLASS: Record<SurfaceTone, string> = {
  white: 'tone-white',
  sky: 'tone-sky',
  peach: 'tone-peach',
  rose: 'tone-rose',
  butter: 'tone-butter',
  mint: 'tone-mint',
  violet: 'tone-violet',
  dark: 'tone-dark',
};

interface WidgetFrameProps {
  tone?: SurfaceTone;
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
  padding?: 'default' | 'none' | 'compact';
  className?: string;
  children: ReactNode;
}

export function WidgetFrame({
  tone = 'white',
  href,
  onClick,
  ariaLabel,
  padding = 'default',
  className = '',
  children,
}: WidgetFrameProps) {
  const padClass =
    padding === 'none' ? '' : padding === 'compact' ? 'p-3.5' : 'p-4 xl:p-5';
  const baseClass = `widget-surface group relative block h-full w-full overflow-hidden ${TONE_CLASS[tone]} ${padClass} ${className}`;
  const safeHref = sanitizeHref(href);

  if (safeHref) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel}
        className={`${baseClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-black/15`}
      >
        {children}
      </a>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`${baseClass} cursor-pointer appearance-none text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black/15`}
      >
        {children}
      </button>
    );
  }

  return <div className={baseClass}>{children}</div>;
}
