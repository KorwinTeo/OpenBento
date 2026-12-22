import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  type WidgetEditorProps,
} from '../../sdk';
import { fetchXiaohongshuData, isXiaohongshuInput } from './fetchXiaohongshuData';
import type { XiaohongshuWidgetData } from './types';

export function XiaohongshuEditor({
  data,
  onChange,
}: WidgetEditorProps<XiaohongshuWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);

  const lastSyncedRef = useRef(data.url.trim());
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current || !isXiaohongshuInput(clean)) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchXiaohongshuData(clean);
        if (cancelled || !result) return;
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...dataRef.current,
          ...result,
          name:
            result.name && result.name !== '小红书'
              ? result.name
              : dataRef.current.name || result.name,
          bio: result.bio ?? dataRef.current.bio,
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

  return (
    <div className="space-y-3">
      <EditorField label={isZh ? '小红书链接' : 'RedNote URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://www.xiaohongshu.com/user/profile/..."
            onChange={(e) => setUrlInput(e.target.value)}
            className="pr-9"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>

      <EditorField label={isZh ? '昵称' : 'Name'}>
        <EditorInput
          type="text"
          value={data.name}
          placeholder={isZh ? '输入小红书昵称' : 'Display name'}
          onChange={(e) => onChange({ ...data, name: e.target.value })}
        />
      </EditorField>

      <EditorField label={isZh ? '小红书号' : 'RedNote ID'}>
        <EditorInput
          type="text"
          value={data.redId ?? ''}
          placeholder={isZh ? '输入小红书号' : 'Enter RedNote ID'}
          onChange={(e) =>
            onChange({
              ...data,
              redId: e.target.value.replace(/^@/, '') || undefined,
            })
          }
        />
      </EditorField>

      <EditorField label={isZh ? '简介' : 'Bio'}>
        <EditorTextarea
          rows={2}
          value={data.bio ?? ''}
          placeholder={isZh ? '一句话简介' : 'Short bio'}
          onChange={(e) =>
            onChange({ ...data, bio: e.target.value || undefined })
          }
        />
      </EditorField>
    </div>
  );
}
