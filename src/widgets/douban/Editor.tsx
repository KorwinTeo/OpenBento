import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import { fetchDoubanData, isDoubanInput } from './fetchDoubanData';
import type { DoubanWidgetData } from './types';

export function DoubanEditor({
  data,
  onChange,
}: WidgetEditorProps<DoubanWidgetData>) {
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
    if (!clean || clean === lastSyncedRef.current || !isDoubanInput(clean)) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchDoubanData(clean);
        if (cancelled || !result) return;
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...dataRef.current,
          ...result,
          name:
            result.name && result.name !== '豆瓣'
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
      <EditorField label={isZh ? '豆瓣主页链接' : 'Douban profile URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://www.douban.com/people/..."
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
          placeholder={isZh ? '输入豆瓣昵称' : 'Display name'}
          onChange={(e) => onChange({ ...data, name: e.target.value })}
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
