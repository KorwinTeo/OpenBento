import { useEffect, useRef, useState } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import { fetchLinkData, isLinkInput } from './fetchLinkData';
import type { LinkWidgetData } from './types';

async function uploadImageFile(file: File): Promise<string | null> {
  const res = await fetch('/__bento/upload', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'x-filename': encodeURIComponent(file.name),
    },
    body: file,
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { ok?: boolean; url?: string };
  return json.ok && json.url ? json.url : null;
}

export function LinkEditor({
  data,
  onChange,
}: WidgetEditorProps<LinkWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState<'iconUrl' | 'thumbnail' | null>(null);

  const iconFileRef = useRef<HTMLInputElement | null>(null);
  const thumbFileRef = useRef<HTMLInputElement | null>(null);
  const lastSyncedRef = useRef(data.url.trim());
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current || !isLinkInput(clean)) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchLinkData(clean);
        if (cancelled || !result) return;
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...dataRef.current,
          ...result,
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [urlInput]);

  const handleUpload = async (field: 'iconUrl' | 'thumbnail', file?: File) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const uploadedUrl = await uploadImageFile(file);
      if (!uploadedUrl) return;
      onChangeRef.current({
        ...dataRef.current,
        [field]: uploadedUrl,
        ...(field === 'iconUrl' ? { iconFit: 'cover' as const } : {}),
      });
    } finally {
      setUploadingField(null);
    }
  };

  return (
    <div className="space-y-3">
      <EditorField label={isZh ? '网页 / App 链接' : 'Web / App URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder={isZh ? 'https://... 或 App Store 链接' : 'https://... or App Store link'}
            onChange={(e) => setUrlInput(e.target.value)}
            className="pr-9"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>

      <EditorField label={isZh ? '标题' : 'Title'}>
        <EditorInput
          type="text"
          value={data.title}
          placeholder={isZh ? '输入名称或标题' : 'Enter name or title'}
          onChange={(e) => onChange({ ...data, title: e.target.value })}
        />
      </EditorField>

      <EditorField label={isZh ? '副标题 / 域名' : 'Subtitle / Domain'}>
        <EditorInput
          type="text"
          value={data.domain}
          placeholder="example.com"
          onChange={(e) => onChange({ ...data, domain: e.target.value })}
        />
      </EditorField>

      <EditorField label={isZh ? '简介' : 'Description'}>
        <EditorTextarea
          rows={2}
          value={data.description ?? ''}
          placeholder={isZh ? '一句话简介' : 'Short description'}
          onChange={(e) =>
            onChange({ ...data, description: e.target.value || undefined })
          }
        />
      </EditorField>

      <div className="space-y-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <input
            ref={iconFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleUpload('iconUrl', e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => iconFileRef.current?.click()}
            disabled={uploadingField !== null}
            className="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-black/[0.045] px-2.5 text-[11.5px] font-medium text-[#222222] transition-colors hover:bg-black/[0.08] disabled:opacity-50"
          >
            {uploadingField === 'iconUrl' ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isZh ? '上传图标' : 'Upload icon'}</span>
          </button>
          {data.iconUrl && (
            <button
              type="button"
              aria-label={isZh ? '清除图标' : 'Clear icon'}
              onClick={() => onChange({ ...data, iconUrl: undefined })}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-black/[0.045] text-[#666666] transition-colors hover:bg-black/[0.08] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={thumbFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleUpload('thumbnail', e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => thumbFileRef.current?.click()}
            disabled={uploadingField !== null}
            className="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-black/[0.045] px-2.5 text-[11.5px] font-medium text-[#222222] transition-colors hover:bg-black/[0.08] disabled:opacity-50"
          >
            {uploadingField === 'thumbnail' ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isZh ? '上传封面' : 'Upload cover'}</span>
          </button>
          {data.thumbnail && (
            <button
              type="button"
              aria-label={isZh ? '清除封面' : 'Clear cover'}
              onClick={() => onChange({ ...data, thumbnail: undefined })}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-black/[0.045] text-[#666666] transition-colors hover:bg-black/[0.08] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
