import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { fetchJikeProfile, isJikeUrl } from './fetchJikeData';
import type { JikeWidgetData } from './types';

export function JikeEditor({
  data,
  onChange,
}: WidgetEditorProps<JikeWidgetData>) {
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCachedData = Boolean(data.avatar || data.followers || data.posts?.length);
  const lastSyncedRef = useRef(hasCachedData ? data.url.trim() : '');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current) return;

    if (!isJikeUrl(clean)) {
      setError('请输入有效的即刻主页或动态链接');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchJikeProfile(clean);
        if (cancelled) return;
        if (!result) {
          setError('未获取到即刻主页信息');
          return;
        }
        lastSyncedRef.current = clean;
        onChangeRef.current(result);
      } catch {
        if (!cancelled) setError('网络请求失败');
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
      <EditorField label="即刻主页链接">
        <div className="relative">
          <EditorInput
            type="url"
            value={urlInput}
            placeholder="https://web.okjike.com/u/..."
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
