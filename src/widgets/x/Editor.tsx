import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import {
  fetchXProfileAndPost,
  parseXHandle,
  parseXStatusUrl,
} from './fetchXData';
import type { XWidgetData } from './types';

export function XEditor({ data, onChange }: WidgetEditorProps<XWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.profileUrl);
  const [postUrlInput, setPostUrlInput] = useState(data.latestPostUrl ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastSyncedRef = useRef<string>(
    `${data.profileUrl.trim()}|${(data.latestPostUrl ?? '').trim()}`,
  );
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const cleanUrl = urlInput.trim();
    const cleanPost = postUrlInput.trim();
    const key = `${cleanUrl}|${cleanPost}`;

    if (key === lastSyncedRef.current) return;
    if (!cleanUrl) return;

    const handle = parseXHandle(cleanUrl);
    if (!handle) {
      setError(isZh ? '请输入有效的 X 链接' : 'Please enter a valid X URL');
      return;
    }
    if (cleanPost && !parseXStatusUrl(cleanPost)) {
      setError(isZh ? '请输入有效的帖子链接' : 'Please enter a valid post URL');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchXProfileAndPost(cleanUrl, cleanPost);
        if (cancelled) return;
        if (!result) {
          setError(isZh ? '未获取到账号信息' : 'Failed to fetch account data');
          return;
        }
        lastSyncedRef.current = `${result.profileUrl}|${cleanPost}`;
        onChangeRef.current({
          profileUrl: result.profileUrl,
          latestPostUrl: cleanPost || undefined,
          handle: result.handle,
          name: result.name,
          followers: result.followers,
          bio: result.bio,
          latestPost: result.latestPost,
        });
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
  }, [urlInput, postUrlInput]);

  return (
    <div className="space-y-4">
      <EditorField label={isZh ? 'X 链接' : 'X URL'}>
        <div className="relative">
          <EditorInput
            type="url"
            value={urlInput}
            placeholder="https://x.com/username"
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

      <EditorField label={isZh ? '指定帖子链接' : 'Featured post URL'}>
        <EditorInput
          type="url"
          value={postUrlInput}
          placeholder="https://x.com/user/status/..."
          onChange={(e) => setPostUrlInput(e.target.value)}
        />
      </EditorField>
    </div>
  );
}
