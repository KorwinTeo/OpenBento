import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { fetchGithubProfile, parseGithubTarget } from './fetchGithubData';
import type { GithubWidgetData } from './types';

export function GithubEditor({
  data,
  onChange,
}: WidgetEditorProps<GithubWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const initialUrl =
    data.url ||
    (data.username
      ? data.kind === 'repo' && data.repoName
        ? `https://github.com/${data.username}/${data.repoName}`
        : `https://github.com/${data.username}`
      : '');
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastSyncedRef = useRef(initialUrl.trim());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current) return;

    const target = parseGithubTarget(clean);
    if (!target) {
      setError(isZh ? '请输入有效的 GitHub 链接' : 'Please enter a valid GitHub URL');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchGithubProfile(clean);
        if (cancelled) return;
        if (!result) {
          setError(isZh ? '未获取到仓库或账号信息' : 'Failed to fetch repo or profile');
          return;
        }
        lastSyncedRef.current = result.url;
        onChangeRef.current({
          kind: result.kind,
          url: result.url,
          username: result.username,
          repoName: result.repoName,
          name: result.name,
          description: result.description,
          followers: result.followers,
          stars: result.stars,
          forks: result.forks,
          language: result.language,
          mediaUrl: result.mediaUrl,
          mediaType: result.mediaType,
          mediaPoster: result.mediaPoster,
          contributions: result.contributions,
          repos: result.repos,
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
  }, [urlInput]);

  return (
    <div className="space-y-3">
      <EditorField label={isZh ? 'GitHub 链接' : 'GitHub URL'}>
        <div className="relative">
          <EditorInput
            type="text"
            value={urlInput}
            placeholder="https://github.com/owner/repo"
            onChange={(e) => setUrlInput(e.target.value)}
            className="pr-8"
          />
          {loading && (
            <Loader2 className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
          )}
        </div>
      </EditorField>

      {error && (
        <p className="rounded-[9px] bg-red-50 px-2.5 py-1.5 text-[11.5px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
