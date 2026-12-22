import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { useI18n } from '../../i18n';
import { fetchBilibiliProfile, isBilibiliInput } from './fetchBilibiliData';
import type { BilibiliWidgetData } from './types';

export function BilibiliEditor({
  data,
  onChange,
}: WidgetEditorProps<BilibiliWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCachedData = Boolean(data.followers || data.videos?.length);
  const lastSyncedRef = useRef(hasCachedData ? data.url.trim() : '');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current) return;

    if (!isBilibiliInput(clean)) {
      setError(isZh ? '请输入有效的 B 站主页或视频链接' : 'Please enter a valid Bilibili URL');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchBilibiliProfile(clean);
        if (cancelled) return;
        if (!result) {
          setError(isZh ? '未获取到 B 站信息' : 'Failed to fetch Bilibili data');
          return;
        }
        lastSyncedRef.current = clean;
        onChangeRef.current(result);
      } catch {
        if (!cancelled) setError(isZh ? '网络请求失败' : 'Network request failed');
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
      <EditorField label={isZh ? '哔哩哔哩链接' : 'Bilibili URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://space.bilibili.com/..."
            onChange={(e) => setUrlInput(e.target.value)}
            className="pr-9"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>

      {error && (
        <p className="rounded-[10px] bg-red-50 px-3 py-2 text-[12px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
