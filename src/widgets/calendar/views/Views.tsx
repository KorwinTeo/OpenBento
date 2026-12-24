import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import type { CalendarWidgetData } from '../types';

function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      5,
    );
    const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = window.setTimeout(() => setToday(new Date()), delay);
    return () => window.clearTimeout(timer);
  }, [today]);

  return today;
}

function buildMonthGrid(
  year: number,
  month: number,
  weekStartsOn: 0 | 1,
): { leading: number; daysInMonth: number; cells: Array<number | null> } {
  const firstDay = new Date(year, month, 1).getDay();
  const leading = weekStartsOn === 1 ? (firstDay + 6) % 7 : firstDay;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [];

  for (let i = 0; i < leading; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  return { leading, daysInMonth, cells };
}

function BookPill() {
  const { t } = useI18n();
  return (
    <span className="inline-flex h-6 w-fit shrink-0 items-center whitespace-nowrap rounded-full bg-[#D70015] px-2.5 text-[11px] font-semibold text-white shadow-[0_1px_2px_rgba(255,59,48,0.24)]">
      {t.book}
    </span>
  );
}

function MonthGrid({
  today,
  weekStartsOn = 1,
  compact = false,
}: {
  today: Date;
  weekStartsOn?: 0 | 1;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const year = today.getFullYear();
  const month = today.getMonth();
  const currentDate = today.getDate();
  const headers = weekStartsOn === 1 ? t.weekdaysMon : t.weekdaysSun;
  const { cells } = buildMonthGrid(year, month, weekStartsOn);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col justify-between">
      <div className="grid shrink-0 grid-cols-7 text-center">
        {headers.map((h, i) => (
          <span
            key={`${h}-${i}`}
            className={`${
              compact ? 'text-[9.5px]' : 'text-[10.5px]'
            } font-semibold text-[#8E8E93]`}
          >
            {h}
          </span>
        ))}
      </div>

      <div
        className={`mt-1 grid min-h-0 flex-1 grid-cols-7 place-items-center ${
          compact ? 'gap-y-0' : 'gap-y-1'
        }`}
      >
        {cells.map((day, idx) => {
          if (day === null) {
            return <span key={`empty-${idx}`} />;
          }
          const isToday = day === currentDate;
          return (
            <span
              key={day}
              className={`flex items-center justify-center rounded-full tabular-nums ${
                compact
                  ? 'h-[18px] w-[18px] text-[10px]'
                  : 'h-6 w-6 text-[11.5px]'
              } ${
                isToday
                  ? 'bg-[#D70015] font-semibold text-white shadow-[0_1px_3px_rgba(255,59,48,0.3)]'
                  : 'font-medium text-[#1C1C1E]'
              }`}
            >
              {day}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<CalendarWidgetData>) {
  const { t } = useI18n();
  const today = useToday();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  const weekday = t.weekdayFull[today.getDay()];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#D70015]">
            {weekday}
          </span>
          <span className="text-[11px] font-medium tabular-nums text-[#8E8E93]">
            {t.formatMonthShort(month)}
          </span>
        </div>

        <div className="my-auto text-[54px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#111111]">
          {day}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11.5px] font-medium text-[#737373]">
            {data.label || t.formatMonthYear(year, month)}
          </span>
          {data.url && <BookPill />}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<CalendarWidgetData>) {
  const { t } = useI18n();
  const today = useToday();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  const weekday = t.weekdayFull[today.getDay()];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[38%] min-w-0 shrink-0 flex-col justify-between">
          <span className="text-[12px] font-semibold text-[#D70015]">
            {weekday}
          </span>

          <div className="space-y-1">
            <div className="text-[52px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#111111]">
              {day}
            </div>
            <p className="truncate text-[11.5px] font-medium tabular-nums text-[#737373]">
              {t.formatMonthYear(year, month)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {data.url ? (
              <BookPill />
            ) : data.label ? (
              <span className="truncate text-[11.5px] font-medium text-[#525252]">
                {data.label}
              </span>
            ) : (
              <span className="h-5" />
            )}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <MonthGrid
            today={today}
            weekStartsOn={data.weekStartsOn ?? 1}
            compact
          />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<CalendarWidgetData>) {
  const { t } = useI18n();
  const today = useToday();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  const weekday = t.weekdayFull[today.getDay()];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#D70015]">
              {weekday}
            </span>
            <span className="text-[11px] font-medium tabular-nums text-[#8E8E93]">
              {t.formatMonthYear(year, month)}
            </span>
          </div>
          <div className="text-[46px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#111111]">
            {day}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-[14px] bg-[#FAFAFA] p-2.5 ring-1 ring-black/[0.04]">
          <MonthGrid
            today={today}
            weekStartsOn={data.weekStartsOn ?? 1}
            compact
          />
        </div>

        {(data.label || data.url) && (
          <div className="flex shrink-0 items-center justify-between gap-2">
            <span className="truncate text-[11.5px] font-medium text-[#737373]">
              {data.label || ''}
            </span>
            {data.url && <BookPill />}
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<CalendarWidgetData>) {
  const { t } = useI18n();
  const today = useToday();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const weekday = t.weekdayFull[today.getDay()];

  return (
    <WidgetFrame tone="white" href={data.url || undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h3 className="text-[20px] font-bold tracking-[-0.03em] tabular-nums text-[#111111]">
              {t.formatMonthYear(year, month)}
            </h3>
            <span className="text-[12px] font-semibold text-[#D70015]">
              {weekday}
            </span>
          </div>
          {data.url && <BookPill />}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <MonthGrid today={today} weekStartsOn={data.weekStartsOn ?? 1} />
        </div>

        {data.label && (
          <div className="shrink-0 truncate border-t border-black/[0.05] pt-2.5 text-[12px] font-medium text-[#737373]">
            {data.label}
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
