import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import {
  extractInstagramUsername,
  fetchInstagramProfile,
  isInstagramInput,
} from './fetchInstagramData';
import type { InstagramWidgetData } from './types';

export function InstagramEditor({
  data,
  onChange,
}: WidgetEditorProps<InstagramWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url || data.username);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCachedData = Boolean(data.followers || data.posts?.length);
  const lastSyncedRef = useRef(
    hasCachedData ? extractInstagramUsername(data.url || data.username) ?? '' : '',
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean) return;

    const username = extractInstagramUsername(clean);
    if (!username || !isInstagramInput(clean)) {
      setError(isZh ? '请输入有效的 Instagram 主页链接或用户名' : 'Enter a valid Instagram URL or username');
      return;
    }
    if (username === lastSyncedRef.current) return;

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchInstagramProfile(clean);
        if (cancelled) return;
        if (!result) {
          setError(isZh ? '未获取到 Instagram 主页信息' : 'Failed to fetch Instagram profile');
          return;
        }
        lastSyncedRef.current = result.username;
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
      <EditorField label={isZh ? 'Instagram 主页链接' : 'Instagram profile URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://www.instagram.com/username"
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
