import { useState } from 'react';
import { Globe, Star } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { useI18n } from '../../../i18n';
import type { LinkWidgetData } from '../types';

function SiteLogo({ data }: { data: LinkWidgetData }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = data.iconUrl && data.iconUrl !== failedSrc ? data.iconUrl : undefined;
  const fit = data.iconFit ?? (data.kind === 'app' ? 'cover' : 'contain');

  if (src) {
    return (
      <span
        className={`inline-flex h-10 w-10 shrink-0 self-start items-center justify-center overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] ${
          fit === 'contain' ? 'bg-white p-1' : 'bg-[#F5F5F7]'
        }`}
      >
        <img
          src={src}
          alt={data.domain || data.title}
          width={40}
          height={40}
          loading="lazy"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className={`block h-full w-full ${
            fit === 'contain' ? 'object-contain' : 'object-cover'
          }`}
        />
      </span>
    );
  }

  const letter = (data.title || data.domain || '').trim().charAt(0).toUpperCase();
  return (
    <span className="inline-flex h-10 w-10 shrink-0 self-start items-center justify-center overflow-hidden rounded-[11px] bg-[#F4F4F5] text-[15px] font-semibold text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06]">
      {/[A-Z0-9\u4e00-\u9fa5]/.test(letter) ? (
        letter
      ) : (
        <Globe className="h-4.5 w-4.5 text-[#52525B]" />
      )}
    </span>
  );
}

function ActionPill({
  data,
  showForWeb = false,
}: {
  data: LinkWidgetData;
  showForWeb?: boolean;
}) {
  const { t } = useI18n();
  if (data.kind === 'app') {
    const hasRating =
      typeof data.rating === 'number' && Number.isFinite(data.rating) && data.rating > 0;
    return (
      <span className="inline-flex h-7 w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#007AFF] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(0,122,255,0.28)]">
        <span>{t.get}</span>
        {hasRating ? (
          <span className="inline-flex items-center gap-0.5 font-medium text-white/90">
            <Star className="h-2.5 w-2.5 fill-current" />
            <span>{data.rating!.toFixed(1)}</span>
          </span>
        ) : data.price ? (
          <span className="font-medium text-white/85">{data.price}</span>
        ) : null}
      </span>
    );
  }

  if (!showForWeb) return null;
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center whitespace-nowrap rounded-full bg-[#111111] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
      {t.open}
    </span>
  );
}

function PreviewMedia({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return null;
  return (
    <div
      className={`relative overflow-hidden bg-[#F4F4F5] ring-1 ring-black/[0.06] ${className}`}
    >
      <img
        key={src}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}

function DescriptionPanel({
  data,
  clampClass = 'line-clamp-4',
}: {
  data: LinkWidgetData;
  clampClass?: string;
}) {
  const text = data.description?.trim();
  if (!text) {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-end rounded-[14px] bg-black/[0.025] p-3.5 ring-1 ring-black/[0.04]">
        <span className="truncate text-[12px] font-medium text-[#737373]">
          {data.domain}
        </span>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between rounded-[14px] bg-black/[0.025] p-3.5 ring-1 ring-black/[0.04]">
      <p className={`text-[12.5px] leading-[1.48] text-[#3F3F46] ${clampClass}`}>
        {text}
      </p>
      {data.category && (
        <span className="mt-2 truncate text-[11px] font-medium text-[#71717A]">
          {data.category}
        </span>
      )}
    </div>
  );
}

export function View1x1({ data, tone = 'white' }: WidgetViewProps<LinkWidgetData>) {
  return (
    <WidgetFrame tone={tone} href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <SiteLogo data={data} />
          <h3 className="mt-2.5 line-clamp-2 text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.title || data.domain}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {data.domain}
          </p>
        </div>
        <div className="shrink-0">
          <ActionPill data={data} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data, tone = 'white' }: WidgetViewProps<LinkWidgetData>) {
  const hasThumb = Boolean(data.thumbnail);
  return (
    <WidgetFrame tone={tone} href={data.url || undefined}>
      <div className="flex h-full items-stretch justify-between gap-4">
        <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
            <SiteLogo data={data} />
            <h3 className="mt-2.5 line-clamp-2 text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.title || data.domain}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.domain}
            </p>
          </div>
          <div className="shrink-0">
            <ActionPill data={data} />
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          {hasThumb ? (
            <PreviewMedia
              src={data.thumbnail!}
              alt={data.title}
              className="h-full w-full rounded-[14px]"
            />
          ) : (
            <DescriptionPanel data={data} clampClass="line-clamp-4" />
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data, tone = 'white' }: WidgetViewProps<LinkWidgetData>) {
  const hasThumb = Boolean(data.thumbnail);
  return (
    <WidgetFrame tone={tone} href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="min-w-0 shrink-0">
          <SiteLogo data={data} />
          <h3 className="mt-2.5 line-clamp-2 text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.title || data.domain}
          </h3>
          <p className="mt-0.5 truncate text-[12px] text-[#737373]">
            {data.domain}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {hasThumb ? (
            <PreviewMedia
              src={data.thumbnail!}
              alt={data.title}
              className="min-h-0 flex-1 rounded-[14px]"
            />
          ) : (
            <DescriptionPanel data={data} clampClass="line-clamp-7" />
          )}
        </div>

        {data.kind === 'app' && (
          <div className="shrink-0">
            <ActionPill data={data} />
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data, tone = 'white' }: WidgetViewProps<LinkWidgetData>) {
  const hasThumb = Boolean(data.thumbnail);
  return (
    <WidgetFrame tone={tone} href={data.url || undefined}>
      <div className="flex h-full flex-col justify-between gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <SiteLogo data={data} />
            <div className="min-w-0">
              <h3 className="line-clamp-1 text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.title || data.domain}
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {data.domain}
              </p>
            </div>
          </div>
          <ActionPill data={data} showForWeb />
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          {hasThumb ? (
            <PreviewMedia
              src={data.thumbnail!}
              alt={data.title}
              className="min-h-0 flex-1 rounded-[16px]"
            />
          ) : (
            <DescriptionPanel data={data} clampClass="line-clamp-6" />
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
