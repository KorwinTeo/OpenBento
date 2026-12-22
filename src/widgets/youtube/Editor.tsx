import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { fetchYoutubeChannel, isYoutubeUrl } from './fetchYoutubeData';
import type { YoutubeWidgetData } from './types';

export function YoutubeEditor({
  data,
  onChange,
}: WidgetEditorProps<YoutubeWidgetData>) {
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCachedData = Boolean(
    data.subscribers || data.videos?.length || data.thumbnails?.length,
  );
  const lastSyncedRef = useRef(hasCachedData ? data.url.trim() : '');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current) return;

    if (!isYoutubeUrl(clean)) {
      setError('请输入有效的 YouTube 频道链接');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchYoutubeChannel(clean);
        if (cancelled) return;
        if (!result) {
          setError('未获取到频道信息');
          return;
        }
        lastSyncedRef.current = result.url;
        onChangeRef.current({
          channelName: result.channelName,
          url: result.url,
          subscribers: result.subscribers,
          videos: result.videos,
          thumbnails: result.videos.map((v) => v.thumbnail),
        });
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
    <div className="space-y-4">
      <EditorField label="YouTube 频道链接">
        <div className="relative">
          <EditorInput
            type="url"
            value={urlInput}
            placeholder="https://www.youtube.com/@channel"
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
