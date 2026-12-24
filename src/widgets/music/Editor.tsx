import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Disc3, Link2, Loader2, Upload, X } from 'lucide-react';
import {
  EditorAssetInput,
  EditorField,
  EditorInput,
  type WidgetEditorProps,
} from '../../sdk';
import { useI18n } from '../../i18n';
import { normalizeMediaUrl } from '../media/mediaUrl';
import { fetchMusicData, isDirectAudioUrl, isMusicUrl } from './fetchMusicData';
import type { MusicPlayMode, MusicWidgetData } from './types';

const PLAY_MODE_OPTIONS: Array<{ value: MusicPlayMode; zh: string; en: string }> = [
  { value: 'once', zh: '单次', en: 'Once' },
  { value: 'loop', zh: '循环', en: 'Loop' },
  { value: 'list', zh: '列表', en: 'List' },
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

function extractFilenameFromUrl(url: string): string {
  const clean = url.split('#')[0].split('?')[0];
  const last = clean.split('/').pop() || '';
  try {
    return decodeURIComponent(last).replace(/^\d{10,}-/, '');
  } catch {
    return last;
  }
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
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const [urlInput, setUrlInput] = useState(data.url);
  const [loading, setLoading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrlOpen, setAudioUrlOpen] = useState(false);
  const [audioUrlDraft, setAudioUrlDraft] = useState('');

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

    if (isDirectAudioUrl(clean)) {
      const parsed = parseAudioFilename(extractFilenameFromUrl(clean));
      setError(null);
      lastSyncedRef.current = '';
      setUrlInput('');
      onChangeRef.current({
        platform: 'local',
        kind: 'track',
        url: '',
        title: parsed.title,
        artist: parsed.artist,
        audioUrl: clean,
        cover:
          dataRef.current.platform === 'local'
            ? dataRef.current.cover
            : undefined,
        tracks: undefined,
        autoPlay: dataRef.current.autoPlay,
        playMode: dataRef.current.playMode,
      });
      return;
    }

    if (!isMusicUrl(clean)) {
      setError(
        isZh
          ? '支持网易云、QQ音乐、汽水音乐、Spotify 或音频直链'
          : 'Supports NetEase, QQ Music, Qishui, Spotify, or direct audio URLs',
      );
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
          setError(isZh ? '未获取到歌曲或歌单信息' : 'Track or playlist not found');
          return;
        }
        lastSyncedRef.current = clean;
        onChangeRef.current({
          ...result,
          autoPlay: dataRef.current.autoPlay,
          playMode: dataRef.current.playMode,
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
        setError(isZh ? '音频上传失败' : 'Audio upload failed');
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

  const resetToEmptyMusic = () =>
    onChange({
      platform: 'local',
      kind: 'track',
      url: '',
      title: isZh ? '添加音乐' : 'Add music',
      artist: isZh ? '网易云 / QQ / 汽水 / Spotify' : 'Spotify / NetEase / QQ / Qishui',
    });

  const applyAudioUrl = () => {
    const normalized = normalizeMediaUrl(audioUrlDraft);
    if (!normalized) {
      setError(
        isZh
          ? '请输入有效的 http(s):// 音频链接'
          : 'Please enter a valid http(s):// audio URL',
      );
      return;
    }
    const parsed = parseAudioFilename(extractFilenameFromUrl(normalized));
    setError(null);
    lastSyncedRef.current = '';
    setUrlInput('');
    setAudioUrlDraft('');
    setAudioUrlOpen(false);
    onChangeRef.current({
      platform: 'local',
      kind: 'track',
      url: '',
      title: parsed.title,
      artist: parsed.artist,
      audioUrl: normalized,
      cover:
        dataRef.current.platform === 'local'
          ? dataRef.current.cover
          : undefined,
      tracks: undefined,
      autoPlay: dataRef.current.autoPlay,
      playMode: dataRef.current.playMode,
    });
  };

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
                  {data.title || (isZh ? '音乐' : 'Music')}
                </p>
                <p className="truncate text-[11px] text-[#737373]">
                  {isZh ? '音乐' : 'Music'}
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
                <span>{isZh ? '替换音频' : 'Replace audio'}</span>
              </button>
              <button
                type="button"
                aria-label={isZh ? '清除音频' : 'Clear audio'}
                onClick={resetToEmptyMusic}
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-white text-[#666666] ring-1 ring-black/[0.06] transition-colors hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <EditorField label={isZh ? '音频链接' : 'Audio URL'}>
            <EditorAssetInput
              value={data.audioUrl ?? ''}
              placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
              uploading={uploadingAudio}
              uploadAriaLabel={isZh ? '上传本地音频' : 'Upload local audio'}
              clearAriaLabel={isZh ? '清除音频' : 'Clear audio'}
              onValueChange={(next) => {
                const trimmed = next.trim();
                if (!trimmed) {
                  resetToEmptyMusic();
                  return;
                }
                onChange({ ...data, audioUrl: trimmed });
              }}
              onUploadClick={() => audioFileRef.current?.click()}
              onClear={resetToEmptyMusic}
            />
          </EditorField>

          <EditorField label={isZh ? '歌名' : 'Title'}>
            <EditorInput
              type="text"
              value={data.title}
              placeholder={isZh ? '输入歌名' : 'Track title'}
              onChange={(e) => onChange({ ...data, title: e.target.value })}
            />
          </EditorField>

          <EditorField label={isZh ? '歌手' : 'Artist'}>
            <EditorInput
              type="text"
              value={data.artist}
              placeholder={isZh ? '输入歌手' : 'Artist name'}
              onChange={(e) => onChange({ ...data, artist: e.target.value })}
            />
          </EditorField>

          <EditorField label={isZh ? '封面图' : 'Cover image'}>
            <EditorAssetInput
              value={data.cover ?? ''}
              placeholder={isZh ? 'https://... 或点击右侧上传' : 'https://... or upload'}
              uploading={uploadingCover}
              uploadAriaLabel={isZh ? '上传封面' : 'Upload cover'}
              clearAriaLabel={isZh ? '清除封面' : 'Clear cover'}
              onValueChange={(next) =>
                onChange({ ...data, cover: next.trim() || undefined })
              }
              onUploadClick={() => coverFileRef.current?.click()}
              onClear={() => onChange({ ...data, cover: undefined })}
            />
          </EditorField>
        </div>
      ) : (
        <>
          <EditorField label={isZh ? '音乐链接' : 'Music link'}>
            <div className="relative">
              <EditorInput
                type="text"
                value={urlInput}
                placeholder={
                  isZh
                    ? '网易云 / QQ / 汽水 / Spotify 或音频直链'
                    : 'Spotify / NetEase / QQ / Qishui or audio URL'
                }
                onChange={(e) => setUrlInput(e.target.value)}
                className="pr-9"
              />
              {loading && (
                <Loader2 className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#8A8A8A]" />
              )}
            </div>
          </EditorField>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={uploadingAudio}
              onClick={() => audioFileRef.current?.click()}
              className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-black/[0.08] bg-white/85 px-2.5 py-2 text-[12.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white disabled:cursor-wait disabled:opacity-60"
            >
              {uploadingAudio ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={2} />
              ) : (
                <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              )}
              <span>
                {uploadingAudio
                  ? isZh
                    ? '上传中...'
                    : 'Uploading...'
                  : isZh
                    ? '上传本地音频'
                    : 'Upload local audio'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAudioUrlOpen((prev) => !prev);
                setError(null);
              }}
              className={`flex shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[12px] border px-2.5 py-2 text-[12.5px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors ${
                audioUrlOpen
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-black/[0.08] bg-white/85 text-[#111111] hover:border-black/20 hover:bg-white'
              }`}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>{isZh ? '音频直链' : 'Audio URL'}</span>
            </button>
          </div>

          {audioUrlOpen && (
            <div className="flex items-center gap-1.5">
              <EditorInput
                type="url"
                value={audioUrlDraft}
                placeholder={isZh ? '粘贴音频直链 https://...' : 'Paste audio URL https://...'}
                onChange={(e) => {
                  setAudioUrlDraft(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyAudioUrl();
                  } else if (e.key === 'Escape') {
                    setAudioUrlOpen(false);
                    setAudioUrlDraft('');
                  }
                }}
                className="min-w-0 flex-1 py-1.5 text-[12px]"
              />
              <button
                type="button"
                onClick={applyAudioUrl}
                className="h-[34px] shrink-0 cursor-pointer rounded-[10px] bg-[#111111] px-2.5 text-[11.5px] font-medium text-white transition-opacity hover:opacity-85"
              >
                {isZh ? '使用' : 'Apply'}
              </button>
            </div>
          )}
        </>
      )}

      <EditorField label={isZh ? '播放模式' : 'Play mode'}>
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
                {isZh ? opt.zh : opt.en}
              </button>
            );
          })}
        </div>
      </EditorField>

      <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
        <span className="text-[12px] font-medium text-[#262626]">
          {isZh ? '自动播放' : 'Autoplay'}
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
