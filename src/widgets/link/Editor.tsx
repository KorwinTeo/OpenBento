import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  EditorAssetInput,
  EditorField,
  EditorInput,
  EditorTextarea,
  uploadImageFile,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import { fetchLinkData, isLinkInput } from './fetchLinkData';
import type { LinkWidgetData } from './types';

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

      <div className="space-y-3 pt-0.5">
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
        <EditorField label={isZh ? '自定义图标' : 'Custom icon'}>
          <div className="space-y-2">
            {data.iconUrl && (
              <div className="h-8 w-8 overflow-hidden rounded-[8px] bg-black/10 ring-1 ring-black/[0.06]">
                <img
                  key={data.iconUrl}
                  src={data.iconUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <EditorAssetInput
              value={data.iconUrl ?? ''}
              placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
              uploading={uploadingField === 'iconUrl'}
              disabled={uploadingField !== null}
              uploadAriaLabel={isZh ? '上传图标' : 'Upload icon'}
              clearAriaLabel={isZh ? '清除图标' : 'Clear icon'}
              onValueChange={(next) => {
                const trimmed = next.trim();
                onChange({
                  ...data,
                  iconUrl: trimmed || undefined,
                  ...(trimmed ? { iconFit: 'cover' as const } : {}),
                });
              }}
              onUploadClick={() => iconFileRef.current?.click()}
              onClear={() => onChange({ ...data, iconUrl: undefined })}
            />
          </div>
        </EditorField>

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
        <EditorField label={isZh ? '自定义封面' : 'Custom cover'}>
          <div className="space-y-2">
            {data.thumbnail && (
              <div className="h-12 w-20 overflow-hidden rounded-[8px] bg-black/10 ring-1 ring-black/[0.06]">
                <img
                  key={data.thumbnail}
                  src={data.thumbnail}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <EditorAssetInput
              value={data.thumbnail ?? ''}
              placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
              uploading={uploadingField === 'thumbnail'}
              disabled={uploadingField !== null}
              uploadAriaLabel={isZh ? '上传封面' : 'Upload cover'}
              clearAriaLabel={isZh ? '清除封面' : 'Clear cover'}
              onValueChange={(next) =>
                onChange({ ...data, thumbnail: next.trim() || undefined })
              }
              onUploadClick={() => thumbFileRef.current?.click()}
              onClear={() => onChange({ ...data, thumbnail: undefined })}
            />
          </div>
        </EditorField>
      </div>
    </div>
  );
}
