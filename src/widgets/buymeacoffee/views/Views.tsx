import { useState } from 'react';
import { motion } from 'framer-motion';
import { Coffee } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { BuyMeACoffeeIcon } from '../BuyMeACoffeeIcon';
import type { BuyMeACoffeeWidgetData } from '../types';

type CupQty = 1 | 3 | 5;
const QTY_OPTIONS: readonly CupQty[] = [1, 3, 5];

function formatCount(n?: number): string | undefined {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return undefined;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function currencySymbol(currency?: string): string {
  switch ((currency || 'USD').toUpperCase()) {
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'JPY':
      return '¥';
    case 'CNY':
      return '¥';
    default:
      return '$';
  }
}

function SupportPill({ supporters }: { supporters?: number }) {
  const { t } = useI18n();
  const count = formatCount(supporters);
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFDD00] px-3 text-[12px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.08]">
      <span>{t.support}</span>
      {count && <span className="font-medium text-[#111111]/70">{count}</span>}
    </span>
  );
}

function getSubtitle(data: BuyMeACoffeeWidgetData): string {
  if (data.slug) return `@${data.slug.replace(/^@/, '')}`;
  return 'buymeacoffee.com';
}

function VerticalTierStack({
  url,
  price = 5,
  currency = 'USD',
}: {
  url?: string;
  price?: number;
  currency?: string;
}) {
  const sym = currencySymbol(currency);
  const href = url || 'https://buymeacoffee.com';

  return (
    <div className="flex w-full max-w-[116px] flex-col gap-2">
      {QTY_OPTIONS.map((qty, index) => (
        <motion.a
          key={qty}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          initial={false}
          whileHover={{ x: -3, scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={{
            type: 'spring',
            stiffness: 420,
            damping: 22,
            delay: index * 0.015,
          }}
          className="inline-flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-full bg-[#FFF6BF] px-3 text-[12px] font-semibold tabular-nums text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-[#E5BE00]/55 transition-colors hover:bg-[#FFDD00] hover:shadow-[0_4px_12px_rgba(255,221,0,0.42)] hover:ring-[#111111]/15"
        >
          <Coffee className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
          <span>{sym}{qty * price}</span>
        </motion.a>
      ))}
    </div>
  );
}

function AnimatedCoffeeCup({ qty }: { qty: CupQty }) {
  const level = qty === 1 ? 36 : qty === 3 ? 66 : 92;
  const liquidY = 92 - (level / 100) * 56;
  const liquidHeight = 96 - liquidY;
  const clipId = `bmc-cup-clip-${qty}`;

  return (
    <motion.div
      key={qty}
      initial={{ scale: 0.94, rotate: -1.5 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
      className="relative flex items-center justify-center"
    >
      <svg viewBox="0 0 120 120" className="h-24 w-24 overflow-visible" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M31 36h58l-6.5 58a10 10 0 0 1-10 9h-25a10 10 0 0 1-10-9L31 36z" />
          </clipPath>
        </defs>

        {/* Rising steam wisps */}
        {[0, 1, 2].map((i) => (
          <motion.path
            key={i}
            d={
              i === 0
                ? 'M47 22c-3-6 3-10 0-16'
                : i === 1
                  ? 'M60 20c-3-7 3-11 0-18'
                  : 'M73 22c-3-6 3-10 0-16'
            }
            stroke="#C99A00"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            animate={{
              y: [2, -5, -10],
              opacity: [0, qty === 5 ? 0.85 : qty === 3 ? 0.6 : 0.38, 0],
            }}
            transition={{
              duration: 1.9,
              repeat: Infinity,
              delay: i * 0.38,
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* Cup body */}
        <path
          d="M31 36h58l-6.5 58a10 10 0 0 1-10 9h-25a10 10 0 0 1-10-9L31 36z"
          fill="#FFFFFF"
        />

        {/* Animated coffee fill */}
        <g clipPath={`url(#${clipId})`}>
          <motion.rect
            x="24"
            width="72"
            initial={false}
            animate={{ y: liquidY, height: liquidHeight + 12 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            fill="#FFDD00"
          />
          <motion.rect
            x="24"
            width="72"
            height="6"
            initial={false}
            animate={{ y: liquidY }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            fill="#FFE855"
          />
        </g>

        {/* Cup outline & lid */}
        <path
          d="M31 36h58l-6.5 58a10 10 0 0 1-10 9h-25a10 10 0 0 1-10-9L31 36z"
          stroke="#111111"
          strokeWidth="5"
          strokeLinejoin="round"
          fill="none"
        />
        <rect
          x="24"
          y="27"
          width="72"
          height="10"
          rx="5"
          fill="#FFFFFF"
          stroke="#111111"
          strokeWidth="4.5"
        />
      </svg>
    </motion.div>
  );
}

function InteractiveCoffeeSelector({
  url,
  price = 5,
  currency = 'USD',
  compact = false,
}: {
  url?: string;
  price?: number;
  currency?: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [selectedQty, setSelectedQty] = useState<CupQty>(3);
  const sym = currencySymbol(currency);
  const total = selectedQty * price;
  const href = url || 'https://buymeacoffee.com';

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-between gap-2.5">
      <div className="my-auto flex flex-col items-center justify-center">
        <AnimatedCoffeeCup qty={selectedQty} />
      </div>

      <div className="flex w-full flex-col items-center gap-2.5">
        <div
          className="inline-flex items-center gap-1 rounded-full bg-black/[0.045] p-1"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {QTY_OPTIONS.map((qty) => {
            const active = selectedQty === qty;
            return (
              <button
                key={qty}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedQty(qty);
                }}
                className={`relative cursor-pointer rounded-full font-semibold tabular-nums transition-colors ${
                  compact ? 'px-2.5 py-1 text-[11.5px]' : 'px-3.5 py-1 text-[12px]'
                } ${active ? 'text-[#111111]' : 'text-[#6B6A63] hover:text-[#111111]'}`}
              >
                {active && (
                  <motion.span
                    layoutId={`bmc-qty-pill-${compact ? '1x2' : '2x2'}`}
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#FFDD00] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  />
                )}
                <span className="relative z-10">×{qty}</span>
              </button>
            );
          })}
        </div>

        <motion.a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          whileHover={{ scale: 1.02, y: -1 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#111111] px-4 text-[12.5px] font-semibold tabular-nums text-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-colors hover:bg-[#27272A]"
        >
          <Coffee className="h-3.5 w-3.5 shrink-0 text-[#FFDD00]" strokeWidth={2.2} />
          <span>{t.support} · {sym}{total}</span>
        </motion.a>
      </div>
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<BuyMeACoffeeWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
            <BuyMeACoffeeIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            Buy me a Coffee
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {getSubtitle(data)}
          </p>
        </div>

        <div className="shrink-0">
          <SupportPill supporters={data.supporters} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<BuyMeACoffeeWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
              <BuyMeACoffeeIcon size={40} />
            </div>
            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              Buy me a Coffee
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getSubtitle(data)}
            </p>
          </div>

          <div className="shrink-0">
            <SupportPill supporters={data.supporters} />
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end">
          <VerticalTierStack
            url={data.url}
            price={data.price ?? 5}
            currency={data.currency}
          />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<BuyMeACoffeeWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
            <BuyMeACoffeeIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            Buy me a Coffee
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {getSubtitle(data)}
          </p>
        </div>

        <InteractiveCoffeeSelector
          url={data.url}
          price={data.price ?? 5}
          currency={data.currency}
          compact
        />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<BuyMeACoffeeWidgetData>) {
  return (
    <WidgetFrame tone="butter" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-black/8">
              <BuyMeACoffeeIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                Buy me a Coffee
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getSubtitle(data)}
              </p>
            </div>
          </div>
          <SupportPill supporters={data.supporters} />
        </div>

        <InteractiveCoffeeSelector
          url={data.url}
          price={data.price ?? 5}
          currency={data.currency}
        />
      </div>
    </WidgetFrame>
  );
}
