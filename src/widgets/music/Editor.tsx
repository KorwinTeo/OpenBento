import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Disc3, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { fetchMusicData, isMusicUrl } from './fetchMusicData';
import type { MusicPlayMode, MusicWidgetData } from './types';

const PLAY_MODE_OPTIONS: Array<{ value: MusicPlayMode; label: string }> = [
  { value: 'once', label: '单次' },
  { value: 'loop', label: '循环' },
  { value: 'list', label: '列表' },
];

function parseAudioFilename(filename: string): { title: string; artist: string } {
  const withoutExt = filename.replace(/\.[^.]+$/, '').trim();
  const dashIdx = withoutExt.indexOf(' - ');
  if (dashIdx > 0) {
    const artist = withoutExt.slice(0, dashIdx).trim();
    const title = withoutExt.slice(dashIdx + 3).trim();
    if (artist && title) return { artist, title };
  }
  return {
    title: withoutExt || '音乐',
    artist: '音乐',
  };
}

interface UploadMediaResult {
  url: string;
  cover?: string;
  title?: string;
  artist?: string;
}

async function uploadMediaFile(file: File): Promise<UploadMediaResult | null> {
  if (import.meta.env.DEV) {
    const res = await fetch('/__bento/upload', {
      method: 'POST',
      headers: {
        'X-Filename': encodeURIComponent(file.name),
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        url?: string;
        cover?: string;
        title?: string;
        artist?: string;
      };
      if (json.url) {
        return {
          url: json.url,
          cover: json.cover,
          title: json.title,
          artist: json.artist,
        };
      }
    }
    return null;
  }
  return { url: URL.createObjectURL(file) };
}

export function MusicEditor({
  data,
  onChange,
}: WidgetEditorProps<MusicWidgetData>) {
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const coverFileRef = useRef<HTMLInputElement | null>(null);
  const audioSeqRef = useRef(0);
  const coverSeqRef = useRef(0);
  const blobUrlsRef = useRef<{ audio: string | null; cover: string | null }>({
    audio: null,
    cover: null,
  });

  useEffect(() => {
    return () => {
      if (blobUrlsRef.current.audio) URL.revokeObjectURL(blobUrlsRef.current.audio);
      if (blobUrlsRef.current.cover) URL.revokeObjectURL(blobUrlsRef.current.cover);
    };
  }, []);

  const hasCachedData = Boolean(data.cover || data.audioUrl || data.tracks?.length);
  const lastSyncedRef = useRef(hasCachedData ? data.url.trim() : '');
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const clean = urlInput.trim();
    if (!clean || clean === lastSyncedRef.current) return;

    if (!isMusicUrl(clean)) {
      setError('支持网易云、QQ音乐、汽水音乐或 Spotify 链接');
      return;
    }

    setError(null);
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchMusicData(clean);
        if (cancelled) return;
        if (!result) {
          setError('未获取到歌曲或歌单信息');
          return;
        }
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...result,
          autoPlay: dataRef.current.autoPlay,
          playMode: dataRef.current.playMode,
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

  const handleAudioUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const seq = ++audioSeqRef.current;
    setUploadingAudio(true);
    setError(null);
    try {
      const uploaded = await uploadMediaFile(file);
      if (seq !== audioSeqRef.current) {
        if (uploaded?.url.startsWith('blob:')) URL.revokeObjectURL(uploaded.url);
        return;
      }
      if (!uploaded) {
        setError('音频上传失败');
        return;
      }
      if (blobUrlsRef.current.audio && blobUrlsRef.current.audio !== uploaded.url) {
        URL.revokeObjectURL(blobUrlsRef.current.audio);
      }
      blobUrlsRef.current.audio = uploaded.url.startsWith('blob:') ? uploaded.url : null;
      const parsed = parseAudioFilename(file.name);
      lastSyncedRef.current = '';
      setUrlInput('');
      onChangeRef.current({
        platform: 'local',
        kind: 'track',
        url: '',
        title: uploaded.title || parsed.title,
        artist: uploaded.artist || parsed.artist,
        audioUrl: uploaded.url,
        cover:
          uploaded.cover ??
          (dataRef.current.platform === 'local'
            ? dataRef.current.cover
            : undefined),
        tracks: undefined,
        autoPlay: dataRef.current.autoPlay,
        playMode: dataRef.current.playMode,
      });
    } finally {
      if (seq === audioSeqRef.current) {
        setUploadingAudio(false);
      }
    }
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const seq = ++coverSeqRef.current;
    setUploadingCover(true);
    try {
      const uploaded = await uploadMediaFile(file);
      if (seq !== coverSeqRef.current) {
        if (uploaded?.url.startsWith('blob:')) URL.revokeObjectURL(uploaded.url);
        return;
      }
      if (!uploaded) return;
      if (blobUrlsRef.current.cover && blobUrlsRef.current.cover !== uploaded.url) {
        URL.revokeObjectURL(blobUrlsRef.current.cover);
      }
      blobUrlsRef.current.cover = uploaded.url.startsWith('blob:') ? uploaded.url : null;
      onChangeRef.current({
        ...dataRef.current,
        cover: uploaded.url,
      });
    } finally {
      if (seq === coverSeqRef.current) {
        setUploadingCover(false);
      }
    }
  };

  const isLocal = data.platform === 'local' && Boolean(data.audioUrl);

  return (
    <div className="space-y-3">
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac"
        onChange={handleAudioUpload}
        className="hidden"
      />
      <input
        ref={coverFileRef}
        type="file"
        accept="image/*"
        onChange={handleCoverUpload}
        className="hidden"
      />

      {isLocal ? (
        <div className="space-y-2.5">
          <div className="space-y-2 rounded-[12px] bg-black/[0.035] p-2.5 ring-1 ring-black/[0.05]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[9px] bg-[#18181B] text-white">
                {data.cover ? (
                  <img
                    src={data.cover}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Disc3 className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[#111111]">
                  {data.title || '音乐'}
                </p>
                <p className="truncate text-[11px] text-[#737373]">
                  音乐
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploadingAudio}
                onClick={() => audioFileRef.current?.click()}
                className="flex h-7 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] bg-white px-2 text-[11.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white/90 disabled:opacity-50"
              >
                {uploadingAudio ? (
                  <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3 shrink-0" />
                )}
                <span>替换音频</span>
              </button>
              <button
                type="button"
                aria-label="清除音频"
                onClick={() =>
                  onChange({
                    platform: 'local',
                    kind: 'track',
                    url: '',
                    title: '添加音乐',
                    artist: '网易云 / QQ / 汽水 / Spotify',
                  })
                }
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-white text-[#666666] ring-1 ring-black/[0.06] transition-colors hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <EditorField label="歌名">
            <EditorInput
              type="text"
              value={data.title}
              placeholder="输入歌名"
              onChange={(e) => onChange({ ...data, title: e.target.value })}
            />
          </EditorField>

          <EditorField label="歌手">
            <EditorInput
              type="text"
              value={data.artist}
              placeholder="输入歌手"
              onChange={(e) => onChange({ ...data, artist: e.target.value })}
            />
          </EditorField>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => coverFileRef.current?.click()}
              className="flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-black/[0.045] px-2.5 text-[11.5px] font-medium text-[#222222] transition-colors hover:bg-black/[0.08] disabled:opacity-50"
            >
              {uploadingCover ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{data.cover ? '更换封面' : '上传封面'}</span>
            </button>
            {data.cover && (
              <button
                type="button"
                aria-label="清除封面"
                onClick={() => onChange({ ...data, cover: undefined })}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-black/[0.045] text-[#666666] transition-colors hover:bg-black/[0.08] hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <EditorField label="音乐链接">
            <div className="relative">
              <EditorInput
                type="text"
                value={urlInput}
                placeholder="粘贴网易云 / QQ / 汽水 / Spotify 链接"
                onChange={(e) => setUrlInput(e.target.value)}
                className="pr-9"
              />
              {loading && (
                <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
              )}
            </div>
          </EditorField>

          <button
            type="button"
            disabled={uploadingAudio}
            onClick={() => audioFileRef.current?.click()}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-black/[0.08] bg-white/85 py-2 text-[12.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white disabled:cursor-wait disabled:opacity-60"
          >
            {uploadingAudio ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={2} />
            ) : (
              <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            )}
            <span>{uploadingAudio ? '上传中...' : '上传本地音频'}</span>
          </button>
        </>
      )}

      <EditorField label="播放模式">
        <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.045] p-1">
          {PLAY_MODE_OPTIONS.map((opt) => {
            const active = (data.playMode ?? 'once') === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...data, playMode: opt.value })}
                className={`cursor-pointer whitespace-nowrap rounded-[8px] px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                    : 'text-[#6B7280] hover:text-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </EditorField>

      <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
        <span className="text-[12px] font-medium text-[#262626]">
          自动播放
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(data.autoPlay)}
          onClick={() => onChange({ ...data, autoPlay: !data.autoPlay })}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            data.autoPlay ? 'bg-[#111111]' : 'bg-black/[0.16]'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
              data.autoPlay ? 'translate-x-[18px]' : 'translate-x-[3px]'
            }`}
          />
        </button>
      </div>

      {error && (
        <p className="rounded-[10px] bg-red-50 px-3 py-2 text-[12px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
