import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '../../../i18n';
import { WidgetFrame, type WidgetViewProps } from '../../../sdk';
import { EmailIcon } from '../EmailIcon';
import type { EmailWidgetData } from '../types';

function sanitizeEmail(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/^(?:mailto|email|mail|邮箱)\s*[:：]\s*/i, '').trim();
}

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

function useCopyEmail(email?: string) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    if (!email) return;
    const ok = await copyToClipboard(email);
    if (ok) setCopied(true);
  };

  return { copied, handleCopy };
}

function getDomain(email?: string, showEmail?: boolean): string | undefined {
  if (!showEmail || !email) return undefined;
  const at = email.indexOf('@');
  if (at === -1 || at === email.length - 1) return email;
  return email.slice(at + 1);
}

function SendPill({ hasEmail }: { hasEmail: boolean }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex h-7 w-fit shrink-0 items-center whitespace-nowrap rounded-full bg-[#2563EB] px-3 text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(37,99,235,0.24)]">
      {hasEmail ? t.send : 'Email'}
    </span>
  );
}

function CopyPillButton({ email }: { email: string }) {
  const { t } = useI18n();
  const { copied, handleCopy } = useCopyEmail(email);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void handleCopy();
      }}
      className="inline-flex h-7 w-fit shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-black/[0.05] px-2.5 text-[11.5px] font-medium text-[#27272A] transition-colors hover:bg-black/10"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-[#16A34A]" strokeWidth={2.5} />
          <span>{t.copied}</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" strokeWidth={2} />
          <span>{t.copy}</span>
        </>
      )}
    </button>
  );
}

function EmailDetailCard({
  email,
  showEmail,
  bio,
}: {
  email: string;
  showEmail?: boolean;
  bio?: string;
}) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col justify-between gap-2.5 rounded-[16px] bg-white/90 p-3.5 ring-1 ring-black/[0.05]">
      <div className="min-w-0 space-y-1">
        {showEmail && email ? (
          <>
            <p className="break-all text-[13px] font-medium leading-[1.45] text-[#111111]">
              {email}
            </p>
            {bio && (
              <p className="line-clamp-3 text-[12px] leading-[1.45] text-[#6B7280]">
                {bio}
              </p>
            )}
          </>
        ) : bio ? (
          <p className="line-clamp-4 text-[12.5px] leading-[1.5] text-[#525252]">
            {bio}
          </p>
        ) : null}
      </div>
      {email && <CopyPillButton email={email} />}
    </div>
  );
}

export function View1x1({ data }: WidgetViewProps<EmailWidgetData>) {
  const { t } = useI18n();
  const email = sanitizeEmail(data.email);
  const { copied, handleCopy } = useCopyEmail(email);

  return (
    <WidgetFrame tone="sky" href={email ? `mailto:${email}` : undefined}>
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(37,99,235,0.22)] ring-1 ring-black/6">
              <EmailIcon size={40} />
            </div>

            {email && (
              <button
                type="button"
                aria-label={t.copy}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleCopy();
                }}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#111111] ring-1 ring-black/[0.06] transition-colors hover:bg-white"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" strokeWidth={2.4} />
                ) : (
                  <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                )}
              </button>
            )}
          </div>

          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.label || 'Email'}
          </h3>
          {((data.showEmail && email) || data.bio) && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {data.showEmail && email ? email : data.bio}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <SendPill hasEmail={Boolean(email)} />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View2x1({ data }: WidgetViewProps<EmailWidgetData>) {
  const email = sanitizeEmail(data.email);
  return (
    <WidgetFrame tone="sky" href={email ? `mailto:${email}` : undefined}>
      <div className="flex h-full items-stretch gap-4">
        <div className="flex w-[44%] min-w-0 shrink-0 flex-col justify-between">
          <div className="min-w-0">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(37,99,235,0.22)] ring-1 ring-black/6">
              <EmailIcon size={40} />
            </div>
            <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
              {data.label || 'Email'}
            </h3>
            {getDomain(email, data.showEmail) && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                {getDomain(email, data.showEmail)}
              </p>
            )}
          </div>
          <div className="shrink-0">
            <SendPill hasEmail={Boolean(email)} />
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch">
          <EmailDetailCard
            email={email}
            showEmail={data.showEmail}
            bio={data.bio}
          />
        </div>
      </div>
    </WidgetFrame>
  );
}

export function View1x2({ data }: WidgetViewProps<EmailWidgetData>) {
  const email = sanitizeEmail(data.email);
  return (
    <WidgetFrame tone="sky" href={email ? `mailto:${email}` : undefined}>
      <div className="flex h-full flex-col gap-3">
        <div className="shrink-0 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(37,99,235,0.22)] ring-1 ring-black/6">
            <EmailIcon size={40} />
          </div>
          <h3 className="mt-2.5 truncate text-[14.5px] font-semibold leading-[1.25] tracking-[-0.015em] text-[#111111]">
            {data.label || 'Email'}
          </h3>
          {getDomain(email, data.showEmail) && (
            <p className="mt-0.5 truncate text-[12px] text-[#737373]">
              {getDomain(email, data.showEmail)}
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <EmailDetailCard
            email={email}
            showEmail={data.showEmail}
            bio={data.bio}
          />
        </div>

        <SendPill hasEmail={Boolean(email)} />
      </div>
    </WidgetFrame>
  );
}

export function View2x2({ data }: WidgetViewProps<EmailWidgetData>) {
  const email = sanitizeEmail(data.email);
  return (
    <WidgetFrame tone="sky" href={email ? `mailto:${email}` : undefined}>
      <div className="flex h-full flex-col gap-3.5">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(37,99,235,0.22)] ring-1 ring-black/6">
              <EmailIcon size={40} />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.02em] text-[#111111]">
                {data.label || 'Email'}
              </h3>
              {getDomain(email, data.showEmail) && (
                <p className="mt-0.5 truncate text-[12px] text-[#737373]">
                  {getDomain(email, data.showEmail)}
                </p>
              )}
            </div>
          </div>
          <SendPill hasEmail={Boolean(email)} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <EmailDetailCard
            email={email}
            showEmail={data.showEmail}
            bio={data.bio}
          />
        </div>
      </div>
    </WidgetFrame>
  );
}
