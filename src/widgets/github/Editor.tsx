import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { fetchGithubProfile, parseGithubTarget } from './fetchGithubData';
import type { GithubWidgetData } from './types';

async function uploadCoverFile(file: File): Promise<string | null> {
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/__bento/upload', {
        method: 'POST',
        headers: {
          'X-Filename': encodeURIComponent(file.name),
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) return json.url;
      }
    } catch {
      // fall through to FileReader
    }
  }

  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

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
        if (!cancelled) setError(isZh ? '网络请求失败' : 'Network request failed');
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
      const uploadedUrl = await uploadCoverFile(file);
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
        {data.customCover ? (
          <div className="flex items-center gap-2 rounded-[12px] bg-black/[0.035] p-2 ring-1 ring-black/[0.05]">
            <div className="h-9 w-14 shrink-0 overflow-hidden rounded-[7px] bg-black/10 ring-1 ring-black/[0.06]">
              <img
                src={data.customCover}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverFileRef.current?.click()}
              className="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[9px] bg-white px-2 text-[11.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white/90 disabled:opacity-50"
            >
              {uploadingCover ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Upload className="h-3 w-3 shrink-0" />
              )}
              <span>{isZh ? '更换封面' : 'Replace cover'}</span>
            </button>
            <button
              type="button"
              aria-label={isZh ? '清除自定义封面' : 'Clear custom cover'}
              onClick={() => onChange({ ...data, customCover: undefined })}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-white text-[#666666] ring-1 ring-black/[0.06] transition-colors hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploadingCover}
            onClick={() => coverFileRef.current?.click()}
            className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-black/[0.045] px-2.5 text-[11.5px] font-medium text-[#222222] transition-colors hover:bg-black/[0.08] disabled:opacity-50"
          >
            {uploadingCover ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {uploadingCover
                ? isZh
                  ? '上传中...'
                  : 'Uploading...'
                : isZh
                  ? '上传自定义封面'
                  : 'Upload custom cover'}
            </span>
          </button>
        )}
      </EditorField>

      {error && (
        <p className="rounded-[9px] bg-red-50 px-2.5 py-1.5 text-[11.5px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
