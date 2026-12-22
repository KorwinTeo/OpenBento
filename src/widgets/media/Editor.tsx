import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Loader2, Play, Upload, X } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import type {
  MediaCaptionAlign,
  MediaFit,
  MediaPosition,
  MediaWidgetData,
} from './types';

const CAPTION_ALIGN_OPTIONS: Array<{ value: MediaCaptionAlign; label: string }> = [
  { value: 'left', label: '居左' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '居右' },
];

const FIT_OPTIONS: Array<{ value: MediaFit; label: string }> = [
  { value: 'cover', label: '铺满' },
  { value: 'contain', label: '完整画框' },
];

const POSITION_OPTIONS: Array<{ value: MediaPosition; label: string }> = [
  { value: 'center', label: '居中' },
  { value: 'top', label: '偏上' },
  { value: 'bottom', label: '偏下' },
  { value: 'left', label: '偏左' },
  { value: 'right', label: '偏右' },
];

const DEFAULT_MEDIA_IMAGE = '/screens/media-default.svg';

function getDisplayFilename(url?: string, fallback = '已上传媒体'): string {
  if (!url) return fallback;
  if (url.startsWith('data:')) return fallback;
  if (url.startsWith('blob:')) return fallback;
  try {
    const clean = url.split('?')[0].split('/').pop() || '';
    const decoded = decodeURIComponent(clean);
    return decoded.replace(/^\d{10,}-/, '') || fallback;
  } catch {
    return fallback;
  }
}

export function MediaEditor({
  data,
  onChange,
}: WidgetEditorProps<MediaWidgetData>) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const uploadSeqRef = useRef(0);
  const blobUrlRef = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const update = (patch: Partial<MediaWidgetData>) =>
    onChange({ ...data, ...patch });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const seq = ++uploadSeqRef.current;
    const isVideo = file.type.startsWith('video/');
    setUploading(true);

    try {
      if (import.meta.env.DEV) {
        const res = await fetch('/__bento/upload', {
          method: 'POST',
          headers: {
            'X-Filename': encodeURIComponent(file.name),
            'Content-Type': file.type || 'application/octet-stream',
          },
          body: file,
        });
        if (seq !== uploadSeqRef.current) return;
        if (res.ok) {
          const json = (await res.json()) as { url?: string };
          if (seq !== uploadSeqRef.current) return;
          if (json.url) {
            if (blobUrlRef.current) {
              URL.revokeObjectURL(blobUrlRef.current);
              blobUrlRef.current = null;
            }
            update(
              isVideo
                ? { video: json.url, image: undefined }
                : { image: json.url, video: undefined, sound: undefined },
            );
            return;
          }
        }
      }

      if (isVideo) {
        const nextBlobUrl = URL.createObjectURL(file);
        if (seq !== uploadSeqRef.current) {
          URL.revokeObjectURL(nextBlobUrl);
          return;
        }
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
        }
        blobUrlRef.current = nextBlobUrl;
        update({ video: nextBlobUrl, image: undefined });
        return;
      }

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (seq !== uploadSeqRef.current) return;
      if (dataUrl) {
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
        }
        update({ image: dataUrl, video: undefined, sound: undefined });
      }
    } finally {
      if (seq === uploadSeqRef.current) {
        setUploading(false);
      }
    }
  };

  const isVideo = Boolean(data.video);
  const hasCustomMedia = Boolean(
    data.video || (data.image && data.image !== DEFAULT_MEDIA_IMAGE),
  );
  const filename = getDisplayFilename(
    isVideo ? data.video : data.image,
    isVideo ? '已上传视频' : '已上传图片',
  );

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {hasCustomMedia ? (
        <div className="space-y-2 rounded-[12px] bg-black/[0.035] p-2.5 ring-1 ring-black/[0.05]">
          <div className="flex items-center gap-2.5">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-[9px] bg-black/10 ring-1 ring-black/[0.06]">
              {isVideo ? (
                <>
                  <video
                    src={data.video}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>
                </>
              ) : (
                <img
                  src={data.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center rounded-[5px] bg-black/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-[#262626]">
                  {isVideo ? '视频' : '图片'}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11.5px] text-[#525252]">
                {filename}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex h-7 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] bg-white px-2 text-[11.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white/90 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Upload className="h-3 w-3 shrink-0" />
              )}
              <span>{uploading ? '上传中...' : '替换'}</span>
            </button>
            <button
              type="button"
              aria-label="清除媒体"
              onClick={() =>
                update({
                  image: DEFAULT_MEDIA_IMAGE,
                  video: undefined,
                  sound: undefined,
                  fit: undefined,
                  position: undefined,
                })
              }
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-white text-[#666666] ring-1 ring-black/[0.06] transition-colors hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] border border-black/[0.08] bg-white/85 py-2 text-[13px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white disabled:cursor-wait disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" strokeWidth={2} />
          ) : (
            <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          )}
          <span>{uploading ? '上传中...' : '上传图片 / 视频'}</span>
        </button>
      )}

      {hasCustomMedia && (
        <EditorField label="显示模式">
          <div className="grid grid-cols-2 gap-1 rounded-[11px] bg-black/[0.045] p-1">
            {FIT_OPTIONS.map((opt) => {
              const active = (data.fit ?? 'cover') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ fit: opt.value })}
                  className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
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
      )}

      {hasCustomMedia && (data.fit ?? 'cover') === 'cover' && (
        <EditorField label="裁切焦点">
          <div className="grid grid-cols-5 gap-0.5 rounded-[11px] bg-black/[0.045] p-1">
            {POSITION_OPTIONS.map((opt) => {
              const active = (data.position ?? 'center') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ position: opt.value })}
                  className={`cursor-pointer whitespace-nowrap rounded-[7px] px-0.5 py-1.5 text-[10.5px] font-medium transition-colors ${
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
      )}

      {isVideo && (
        <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
          <span className="text-[12px] font-medium text-[#262626]">
            开启声音
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(data.sound)}
            onClick={() => update({ sound: !data.sound })}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              data.sound ? 'bg-[#111111]' : 'bg-black/[0.16]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                data.sound ? 'translate-x-[18px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
        </div>
      )}

      <EditorField label="底部文字">
        <EditorInput
          value={data.caption ?? ''}
          placeholder="媒体说明文字"
          onChange={(e) => update({ caption: e.target.value || undefined })}
        />
      </EditorField>

      {data.caption?.trim() && (
        <EditorField label="文字位置">
          <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.045] p-1">
            {CAPTION_ALIGN_OPTIONS.map((opt) => {
              const active = (data.captionAlign ?? 'left') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ captionAlign: opt.value })}
                  className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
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
      )}

      <EditorField label="跳转链接">
        <EditorInput
          type="url"
          value={data.url ?? ''}
          placeholder="https://..."
          onChange={(e) => update({ url: e.target.value || undefined })}
        />
      </EditorField>
    </div>
  );
}
