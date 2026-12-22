import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import {
  extractFacebookHandle,
  fetchFacebookProfile,
  isFacebookInput,
} from './fetchFacebookData';
import type { FacebookWidgetData } from './types';

export function FacebookEditor({
  data,
  onChange,
}: WidgetEditorProps<FacebookWidgetData>) {
  const [urlInput, setUrlInput] = useState(data.url || data.handle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCachedData = Boolean(data.followers || data.avatar);
  const lastSyncedRef = useRef(
    hasCachedData ? extractFacebookHandle(data.url || data.handle) ?? '' : '',
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean) return;

    const handle = extractFacebookHandle(clean);
    if (!handle || !isFacebookInput(clean)) {
      setError('请输入有效的 Facebook 主页链接或用户名');
      return;
    }
    if (handle === lastSyncedRef.current) return;

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchFacebookProfile(clean);
        if (cancelled) return;
        if (!result) {
          setError('未获取到 Facebook 主页信息');
          return;
        }
        lastSyncedRef.current = result.handle;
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
      <EditorField label="Facebook 主页链接">
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://www.facebook.com/username"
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
