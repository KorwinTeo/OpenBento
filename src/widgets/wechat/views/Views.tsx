import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n';
import { createPortal } from 'react-dom';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { WeChatIcon } from '../WeChatIcon';
import type { WeChatWidgetData } from '../types';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

function useCopyWeChatId(wechatId?: string) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    if (!wechatId) return;
    const ok = await copyToClipboard(wechatId);
    if (ok) setCopied(true);
  };

  return { copied, handleCopy };
}

function QrLightbox({
  data,
  open,
  onClose,
}: {
  data: WeChatWidgetData;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { copied, handleCopy } = useCopyWeChatId(data.wechatId);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !data.qrCode) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-[300px] flex-col items-center gap-4 rounded-[24px] bg-white p-6 shadow-[0_24px_64px_rgba(0,0,0,0.22)] ring-1 ring-black/6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute top-3.5 right-3.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/[0.05] text-[#525252] transition-colors hover:bg-black/10 hover:text-[#111111]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>

        <div className="flex items-center gap-2.5 self-start">
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-[10px] ring-1 ring-black/6">
            <WeChatIcon size={36} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-[#111111]">
              {data.name || '微信'}
            </p>
            {data.showId && data.wechatId && (
              <p className="truncate text-[12px] text-[#737373]">
                {data.wechatId}
              </p>
            )}
          </div>
        </div>

        <div className="aspect-square w-full overflow-hidden rounded-[16px] bg-[#FAFAFA] p-2 ring-1 ring-black/[0.06]">
          <img
            src={data.qrCode}
            alt="微信二维码"
            className="h-full w-full object-contain"
          />
        </div>

        {data.wechatId && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#07C160] text-[13px] font-semibold text-white transition-colors hover:bg-[#06AD56]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>{t.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>{t.copyId}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

function ActionPill({
  wechatId,
  hasQr,
  onOpenQr,
}: {
  wechatId?: string;
  hasQr: boolean;
  onOpenQr: () => void;
}) {
  const { t } = useI18n();
  const { copied, handleCopy } = useCopyWeChatId(wechatId);

  if (wechatId) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void handleCopy();
        }}
        className="inline-flex h-7 w-fit shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#07C160] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(7,193,96,0.22)] transition-colors hover:bg-[#06AD56]"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3" strokeWidth={2.6} />
            <span>{t.copied}</span>
          </>
        ) : (
          <span>{t.copy}</span>
        )}
      </button>
    );
  }

  if (hasQr) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenQr();
        }}
        className="inline-flex h-7 w-fit shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-[#07C160] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(7,193,96,0.22)] transition-colors hover:bg-[#06AD56]"
      >
        <QrCode className="h-3 w-3" strokeWidth={2.2} />
        <span>{t.scan}</span>
      </button>
    );
  }

  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center whitespace-nowrap rounded-full bg-[#07C160] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(7,193,96,0.22)]">
      WeChat
    </span>
  );
}

function getSubtitle(data: WeChatWidgetData): string | undefined {
  if (data.showId && data.wechatId) return data.wechatId;
  return undefined;
}

function QrCard({
  data,
  onOpenQr,
}: {
  data: WeChatWidgetData;
  onOpenQr: () => void;
}) {
  if (data.qrCode) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenQr();
        }}
        className="flex h-full min-h-0 min-w-0 flex-1 cursor-pointer items-center justify-center overflow-hidden rounded-[16px] bg-white/95 p-2 ring-1 ring-black/[0.05] transition-colors hover:bg-white"
      >
        <img
          src={data.qrCode}
          alt="微信二维码"
          draggable={false}
          className="h-full w-full object-contain"
        />
      </button>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
      <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
        {data.bio || (data.showId ? data.wechatId : undefined) || 'WeChat'}
      </p>
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<WeChatWidgetData>) {
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <>
      <WidgetFrame tone="mint" href={data.url && !data.wechatId && !data.qrCode ? data.url : undefined}>
        <div className="flex h-full flex-col justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(7,193,96,0.2)] ring-1 ring-black/6">
                <WeChatIcon size={40} />
              </div>

              {data.qrCode && (
                <button
                  type="button"
                  aria-label="放大二维码"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQrOpen(true);
                  }}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#111111] ring-1 ring-black/[0.06] transition-colors hover:bg-white"
                >
                  <QrCode className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.name || '微信'}
            </h3>
            {(data.bio || getSubtitle(data)) && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {data.bio || getSubtitle(data)}
              </p>
            )}
          </div>

          <div className="shrink-0">
            <ActionPill
              wechatId={data.wechatId}
              hasQr={Boolean(data.qrCode)}
              onOpenQr={() => setQrOpen(true)}
            />
          </div>
        </div>
      </WidgetFrame>
      <QrLightbox data={data} open={qrOpen} onClose={() => setQrOpen(false)} />
    </>
  );
}

export function View2x1({ data }: WidgetViewProps<WeChatWidgetData>) {
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <>
      <WidgetFrame tone="mint">
        <div className="flex h-full items-stretch gap-4">
          <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
            <div className="min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(7,193,96,0.2)] ring-1 ring-black/6">
              <WeChatIcon size={40} />
            </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                  {data.name || '微信'}
                </h3>
                {getSubtitle(data) && (
                  <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                    {getSubtitle(data)}
                  </p>
                )}
              </div>
        <div className="shrink-0">
          <ActionPill
                wechatId={data.wechatId}
                hasQr={Boolean(data.qrCode)}
                onOpenQr={() => setQrOpen(true)}
              />
        </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
            <QrCard data={data} onOpenQr={() => setQrOpen(true)} />
          </div>
        </div>
      </WidgetFrame>
      <QrLightbox data={data} open={qrOpen} onClose={() => setQrOpen(false)} />
    </>
  );
}

export function View1x2({ data }: WidgetViewProps<WeChatWidgetData>) {
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <>
      <WidgetFrame tone="mint">
        <div className="flex h-full flex-col gap-3">
          <div className="shrink-0 min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(7,193,96,0.2)] ring-1 ring-black/6">
              <WeChatIcon size={40} />
            </div>
            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
                {data.name || '微信'}
              </h3>
              {getSubtitle(data) && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  {getSubtitle(data)}
                </p>
              )}
            </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <QrCard data={data} onOpenQr={() => setQrOpen(true)} />
          </div>

          <ActionPill
            wechatId={data.wechatId}
            hasQr={Boolean(data.qrCode)}
            onOpenQr={() => setQrOpen(true)}
          />
        </div>
      </WidgetFrame>
      <QrLightbox data={data} open={qrOpen} onClose={() => setQrOpen(false)} />
    </>
  );
}

export function View2x2({ data }: WidgetViewProps<WeChatWidgetData>) {
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <>
      <WidgetFrame tone="mint">
        <div className="flex h-full flex-col gap-3.5">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(7,193,96,0.2)] ring-1 ring-black/6">
                <WeChatIcon size={40} />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                  {data.name || '微信'}
                </h3>
                {getSubtitle(data) && (
                  <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                    {getSubtitle(data)}
                  </p>
                )}
              </div>
            </div>
            <ActionPill
              wechatId={data.wechatId}
              hasQr={Boolean(data.qrCode)}
              onOpenQr={() => setQrOpen(true)}
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <QrCard data={data} onOpenQr={() => setQrOpen(true)} />
          </div>
        </div>
      </WidgetFrame>
      <QrLightbox data={data} open={qrOpen} onClose={() => setQrOpen(false)} />
    </>
  );
}
