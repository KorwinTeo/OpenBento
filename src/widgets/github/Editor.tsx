import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  EditorAssetInput,
  EditorField,
  EditorInput,
  uploadImageFile,
  type WidgetEditorProps,
} from '../../sdk';
import { fetchGithubProfile, parseGithubTarget, resolveGithubUrl } from './fetchGithubData';
import type { GithubWidgetData } from './types';

export function GithubEditor({
  data,
  onChange,
}: WidgetEditorProps<GithubWidgetData>) {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh';
  const initialUrl =
    resolveGithubUrl(data) ||
    (data.username
      ? data.kind === 'repo' && data.repoName
        ? `https://github.com/${data.username}/${data.repoName}`
        : `https://github.com/${data.username}`
      : '');
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coverFileRef = useRef<HTMLInputElement | null>(null);
  const lastSyncedRef = useRef(initialUrl.trim());
  const dataRef = useRef(data);
  dataRef.current = data;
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
          customCover: dataRef.current.customCover,
          contributions: result.contributions,
          repos: result.repos,
        });
      } catch {
        if (!cancelled) setError(t.editorNetworkError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [urlInput, isZh]);

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    try {
      const uploadedUrl = await uploadImageFile(file);
      if (uploadedUrl) {
        onChangeRef.current({
          ...dataRef.current,
          customCover: uploadedUrl,
        });
      }
    } finally {
      setUploadingCover(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={coverFileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleCoverUpload}
      />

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

      <EditorField label={isZh ? '自定义封面' : 'Custom cover'}>
        <div className="space-y-2">
          {data.customCover && (
            <div className="h-12 w-20 overflow-hidden rounded-[8px] bg-black/10 ring-1 ring-black/[0.06]">
              <img
                src={data.customCover}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <EditorAssetInput
            value={data.customCover ?? ''}
            placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
            uploading={uploadingCover}
            uploadAriaLabel={isZh ? '上传自定义封面' : 'Upload custom cover'}
            clearAriaLabel={isZh ? '清除自定义封面' : 'Clear custom cover'}
            onValueChange={(next) =>
              onChange({ ...data, customCover: next.trim() || undefined })
            }
            onUploadClick={() => coverFileRef.current?.click()}
            onClear={() => onChange({ ...data, customCover: undefined })}
          />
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
