import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link2, Loader2, Play, Plus, Upload, X } from 'lucide-react';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import { useI18n } from '../../i18n';
import {
  detectMediaKindFromUrl,
  isExternalMediaUrl,
  normalizeMediaUrl,
  type MediaUrlKind,
} from './mediaUrl';
import type {
  MediaCaptionAlign,
  MediaFit,
  MediaPosition,
  MediaSlide,
  MediaWidgetData,
} from './types';

const CAPTION_ALIGN_OPTIONS: Array<{ value: MediaCaptionAlign; zh: string; en: string }> = [
  { value: 'left', zh: '居左', en: 'Left' },
  { value: 'center', zh: '居中', en: 'Center' },
  { value: 'right', zh: '居右', en: 'Right' },
];

const FIT_OPTIONS: Array<{ value: MediaFit; zh: string; en: string }> = [
  { value: 'cover', zh: '铺满', en: 'Cover' },
  { value: 'contain', zh: '完整', en: 'Contain' },
];

const POSITION_OPTIONS: Array<{ value: MediaPosition; zh: string; en: string }> = [
  { value: 'center', zh: '居中', en: 'Center' },
  { value: 'top', zh: '偏上', en: 'Top' },
  { value: 'bottom', zh: '偏下', en: 'Bottom' },
  { value: 'left', zh: '偏左', en: 'Left' },
  { value: 'right', zh: '偏右', en: 'Right' },
];

const INTERVAL_OPTIONS: Array<{ value: number; zh: string; en: string }> = [
  { value: 3, zh: '3秒', en: '3s' },
  { value: 4, zh: '4秒', en: '4s' },
  { value: 6, zh: '6秒', en: '6s' },
  { value: 0, zh: '关闭', en: 'Off' },
];

const NON_NATIVE_IMAGE_EXT_RE = /\.(heic|heif|tif|tiff|dng)$/i;

function getDisplayFilename(url?: string, fallback = '已上传媒体'): string {
  if (!url) return fallback;
  if (url.startsWith('data:')) return fallback;
  if (url.startsWith('blob:')) return fallback;
  try {
    const clean = url.split('#')[0].split('?')[0].split('/').pop() || '';
    const decoded = decodeURIComponent(clean).replace(/^\d{10,}-/, '');
    if (decoded) return decoded;
    if (isExternalMediaUrl(url)) return new URL(url).hostname;
    return fallback;
  } catch {
    return fallback;
  }
}

async function uploadSingleFile(
  file: File,
  isZh: boolean,
): Promise<{ url: string; isVideo: boolean; cover?: string } | { error: string }> {
  const isVideo = file.type.startsWith('video/');
  const isNonNativeImage = NON_NATIVE_IMAGE_EXT_RE.test(file.name);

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
        const json = (await res.json()) as { url?: string; cover?: string };
        if (json.url) {
          return { url: json.url, isVideo, cover: json.cover };
        }
      }
    } catch {
      // fall through
    }
  }

  if (isVideo) {
    return { url: URL.createObjectURL(file), isVideo: true };
  }

  if (isNonNativeImage) {
    return {
      error: isZh
        ? '该图片格式需要转换后才能显示，请重试或导出为 JPG / PNG / WebP'
        : 'Unsupported image format. Please convert to JPG, PNG, or WebP.',
    };
  }

  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

  if (!dataUrl) {
    return { error: isZh ? '读取文件失败，请重试' : 'Failed to read file, please try again.' };
  }
  return { url: dataUrl, isVideo: false };
}

export function MediaEditor({
  data,
  onChange,
}: WidgetEditorProps<MediaWidgetData>) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const addMoreRef = useRef<HTMLInputElement | null>(null);
  const uploadSeqRef = useRef(0);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const dataRef = useRef(data);
  dataRef.current = data;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [urlPanelMode, setUrlPanelMode] = useState<null | 'replace' | 'addSlide'>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [urlKind, setUrlKind] = useState<MediaUrlKind>('image');
  const [posterDraft, setPosterDraft] = useState(data.video ? (data.image ?? '') : '');
  const [posterInvalid, setPosterInvalid] = useState(false);

  useEffect(() => {
    if (data.video) {
      setPosterDraft(data.image ?? '');
      setPosterInvalid(false);
    }
  }, [data.video, data.image]);

  useEffect(() => {
    return () => {
      for (const u of blobUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      blobUrlsRef.current.clear();
    };
  }, []);

  const update = (patch: Partial<MediaWidgetData>) =>
    onChange({ ...data, ...patch });

  const slides =
    data.slides && data.slides.length > 0 ? data.slides : null;
  const isCarousel = Boolean(!data.video && slides && slides.length > 1);
  const isVideo = Boolean(data.video);
  const hasCustomMedia = Boolean(isCarousel || data.video || data.image);
  const safeSlideIdx =
    slides && slides.length > 0 ? Math.min(selectedSlideIdx, slides.length - 1) : 0;

  const trackBlob = (url: string) => {
    if (url.startsWith('blob:')) blobUrlsRef.current.add(url);
  };

  const handleUrlDraftChange = (value: string) => {
    setUrlDraft(value);
    const trimmed = value.trim();
    if (trimmed) {
      setUrlKind(detectMediaKindFromUrl(trimmed));
    }
    if (error) setError(null);
  };

  const openReplaceUrlPanel = () => {
    if (urlPanelMode === 'replace') {
      setUrlPanelMode(null);
      setUrlDraft('');
      setError(null);
      return;
    }
    setUrlPanelMode('replace');
    setUrlDraft(isVideo ? (data.video ?? '') : (data.image ?? ''));
    setUrlKind(isVideo ? 'video' : 'image');
    setError(null);
  };

  const openAddSlideUrlPanel = () => {
    if (urlPanelMode === 'addSlide') {
      setUrlPanelMode(null);
      setUrlDraft('');
      setError(null);
      return;
    }
    setUrlPanelMode('addSlide');
    setUrlDraft('');
    setUrlKind('image');
    setError(null);
  };

  const applyMediaUrl = () => {
    const normalized = normalizeMediaUrl(urlDraft);
    if (!normalized) {
      setError(
        isZh
          ? '请输入有效的 http(s):// 媒体链接'
          : 'Please enter a valid http(s):// media URL',
      );
      return;
    }
    if (urlKind === 'video') {
      update({
        video: normalized,
        image: isVideo ? data.image : undefined,
        slides: undefined,
        interval: undefined,
      });
    } else {
      update({
        image: normalized,
        video: undefined,
        sound: undefined,
        slides: undefined,
        interval: undefined,
      });
    }
    setError(null);
    setUrlDraft('');
    setUrlPanelMode(null);
  };

  const addSlideByUrl = () => {
    const normalized = normalizeMediaUrl(urlDraft);
    if (!normalized) {
      setError(
        isZh
          ? '请输入有效的 http(s):// 媒体链接'
          : 'Please enter a valid http(s):// media URL',
      );
      return;
    }
    const baseSlides: MediaSlide[] =
      data.slides && data.slides.length > 0
        ? [...data.slides]
        : data.image
          ? [
              {
                image: data.image,
                caption: data.caption,
                url: data.url,
                position: data.position,
              },
            ]
          : [];
    const nextSlides = [...baseSlides, { image: normalized }];
    update({
      image: nextSlides[0].image,
      video: undefined,
      sound: undefined,
      url: nextSlides.length > 1 ? undefined : data.url,
      slides: nextSlides.length > 1 ? nextSlides : undefined,
      interval: data.interval ?? 4,
    });
    setSelectedSlideIdx(nextSlides.length - 1);
    setError(null);
    setUrlDraft('');
    setUrlPanelMode(null);
  };

  const handlePrimaryUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const seq = ++uploadSeqRef.current;
    setUploading(true);
    setError(null);

    try {
      // Multi-file image selection -> create carousel directly
      if (files.length > 1) {
        const uploadedSlides: MediaSlide[] = [];
        let firstError: string | null = null;
        for (const file of files) {
          if (file.type.startsWith('video/')) continue;
          const result = await uploadSingleFile(file, isZh);
          if (seq !== uploadSeqRef.current) return;
          if ('error' in result) {
            firstError = firstError ?? result.error;
          } else {
            trackBlob(result.url);
            uploadedSlides.push({ image: result.url });
          }
        }
        if (uploadedSlides.length === 0) {
          if (firstError) setError(firstError);
          return;
        }
        if (firstError) setError(firstError);
        if (uploadedSlides.length === 1) {
          onChangeRef.current({
            ...dataRef.current,
            image: uploadedSlides[0].image,
            video: undefined,
            sound: undefined,
            slides: undefined,
            interval: undefined,
          });
        } else {
          onChangeRef.current({
            ...dataRef.current,
            image: uploadedSlides[0].image,
            video: undefined,
            sound: undefined,
            slides: uploadedSlides,
            interval: dataRef.current.interval ?? 4,
          });
          setSelectedSlideIdx(0);
        }
        return;
      }

      // Single file replace
      const result = await uploadSingleFile(files[0], isZh);
      if (seq !== uploadSeqRef.current) return;
      if ('error' in result) {
        setError(result.error);
        return;
      }
      trackBlob(result.url);
      if (result.isVideo) {
        onChangeRef.current({
          ...dataRef.current,
          video: result.url,
          image: result.cover,
          slides: undefined,
          interval: undefined,
        });
      } else {
        onChangeRef.current({
          ...dataRef.current,
          image: result.url,
          video: undefined,
          sound: undefined,
          slides: undefined,
          interval: undefined,
        });
      }
    } finally {
      if (seq === uploadSeqRef.current) setUploading(false);
    }
  };

  const handleAddSlides = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter(
      (f) => !f.type.startsWith('video/'),
    );
    e.target.value = '';
    if (files.length === 0) return;

    const seq = ++uploadSeqRef.current;
    setUploading(true);
    setError(null);

    try {
      const added: MediaSlide[] = [];
      let firstError: string | null = null;
      for (const file of files) {
        const result = await uploadSingleFile(file, isZh);
        if (seq !== uploadSeqRef.current) return;
        if ('error' in result) {
          firstError = firstError ?? result.error;
        } else {
          trackBlob(result.url);
          added.push({ image: result.url });
        }
      }
      if (firstError) setError(firstError);
      if (added.length === 0) return;

      const curr = dataRef.current;
      const baseSlides: MediaSlide[] =
        curr.slides && curr.slides.length > 0
          ? [...curr.slides]
          : curr.image
            ? [
                {
                  image: curr.image,
                  caption: curr.caption,
                  url: curr.url,
                  position: curr.position,
                },
              ]
            : [];
      const nextSlides = [...baseSlides, ...added];

      onChangeRef.current({
        ...curr,
        image: nextSlides[0].image,
        video: undefined,
        sound: undefined,
        url: nextSlides.length > 1 ? undefined : curr.url,
        slides: nextSlides.length > 1 ? nextSlides : undefined,
        interval: curr.interval ?? 4,
      });
      setSelectedSlideIdx(nextSlides.length - 1);
    } finally {
      if (seq === uploadSeqRef.current) setUploading(false);
    }
  };

  const handleRemoveSlide = (idx: number) => {
    if (!slides) return;
    const nextSlides = slides.filter((_, i) => i !== idx);
    if (nextSlides.length === 0) {
      update({
        image: undefined,
        video: undefined,
        sound: undefined,
        fit: undefined,
        position: undefined,
        slides: undefined,
        interval: undefined,
        caption: undefined,
        url: undefined,
      });
      setSelectedSlideIdx(0);
      return;
    }
    if (nextSlides.length === 1) {
      update({
        image: nextSlides[0].image,
        caption: nextSlides[0].caption,
        url: nextSlides[0].url,
        position: nextSlides[0].position ?? data.position,
        slides: undefined,
        interval: undefined,
      });
      setSelectedSlideIdx(0);
      return;
    }
    update({
      image: nextSlides[0].image,
      slides: nextSlides,
    });
    setSelectedSlideIdx((prev) => Math.min(prev, nextSlides.length - 1));
  };

  const handleSlideCaptionChange = (idx: number, val: string) => {
    if (!slides) return;
    const nextSlides = slides.map((s, i) =>
      i === idx ? { ...s, caption: val || undefined } : s,
    );
    update({ slides: nextSlides });
  };

  const handleSlideUrlChange = (idx: number, val: string) => {
    if (!slides) return;
    const nextSlides = slides.map((s, i) =>
      i === idx ? { ...s, url: val || undefined } : s,
    );
    update({ slides: nextSlides, url: undefined });
  };

  const handleSlidePositionChange = (idx: number, pos: MediaPosition) => {
    if (!slides) return;
    const nextSlides = slides.map((s, i) =>
      i === idx ? { ...s, position: pos } : s,
    );
    update({ slides: nextSlides });
  };

  const hasAnyCaption = isCarousel
    ? Boolean(slides?.some((s) => s.caption?.trim()))
    : Boolean(data.caption?.trim());

  const activeMediaUrl = isVideo ? data.video : data.image;
  const isExternalMedia = isExternalMediaUrl(activeMediaUrl);

  const filename = getDisplayFilename(
    activeMediaUrl,
    isVideo
      ? isZh
        ? '已上传视频'
        : 'Uploaded video'
      : isZh
        ? '已上传图片'
        : 'Uploaded image',
  );

  const renderUrlKindToggle = () => (
    <div className="grid grid-cols-2 gap-1 rounded-[9px] bg-black/[0.045] p-0.5">
      {(['image', 'video'] as const).map((kind) => {
        const active = urlKind === kind;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => setUrlKind(kind)}
            className={`min-w-0 cursor-pointer rounded-[7px] px-2 py-1 text-[10.5px] font-medium transition-colors ${
              active
                ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                : 'text-[#6B7280] hover:text-[#111111]'
            }`}
          >
            {kind === 'image' ? (isZh ? '图片' : 'Image') : isZh ? '视频' : 'Video'}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="@container space-y-3">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.tif,.tiff,.bmp,.dng,video/*"
        onChange={handlePrimaryUpload}
        className="hidden"
      />
      <input
        ref={addMoreRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif,.tif,.tiff,.bmp,.dng"
        onChange={handleAddSlides}
        className="hidden"
      />

      {isCarousel && slides ? (
        <div className="space-y-2.5 rounded-[12px] bg-black/[0.035] p-2.5 ring-1 ring-black/[0.05]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center rounded-[5px] bg-black/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-[#262626]">
              {isZh ? `轮播 · ${slides.length} 张` : `Slides · ${slides.length}`}
            </span>
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => addMoreRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-[#111111] transition-opacity hover:opacity-70 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" strokeWidth={2.2} />
                <span>{isZh ? '加图' : 'Add'}</span>
              </button>
              <button
                type="button"
                onClick={openAddSlideUrlPanel}
                className={`inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium transition-opacity hover:opacity-70 ${
                  urlPanelMode === 'addSlide' ? 'text-[#111111] underline underline-offset-2' : 'text-[#525252]'
                }`}
              >
                <Link2 className="h-3 w-3" strokeWidth={2} />
                <span>{isZh ? '链接' : 'URL'}</span>
              </button>
              <button
                type="button"
                aria-label={isZh ? '清空全部图片' : 'Clear all slides'}
                onClick={() => {
                  update({
                    image: undefined,
                    video: undefined,
                    sound: undefined,
                    fit: undefined,
                    position: undefined,
                    slides: undefined,
                    interval: undefined,
                    caption: undefined,
                  });
                  setSelectedSlideIdx(0);
                  setUrlPanelMode(null);
                  setUrlDraft('');
                }}
                className="cursor-pointer text-[11px] font-medium text-[#737373] transition-colors hover:text-[#111111]"
              >
                {isZh ? '清空' : 'Clear'}
              </button>
            </div>
          </div>

          {urlPanelMode === 'addSlide' && (
            <div className="flex items-center gap-1.5">
              <EditorInput
                type="url"
                value={urlDraft}
                placeholder={isZh ? '粘贴图片链接 https://...' : 'Paste image URL https://...'}
                onChange={(e) => handleUrlDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSlideByUrl();
                  } else if (e.key === 'Escape') {
                    setUrlPanelMode(null);
                    setUrlDraft('');
                  }
                }}
                className="min-w-0 flex-1 py-1.5 text-[12px]"
              />
              <button
                type="button"
                onClick={addSlideByUrl}
                className="h-[34px] shrink-0 cursor-pointer rounded-[10px] bg-[#111111] px-2.5 text-[11.5px] font-medium text-white transition-opacity hover:opacity-85"
              >
                {isZh ? '添加' : 'Add'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-2 pt-1.5 pb-0.5">
            {slides.map((slide, idx) => {
              const active = idx === safeSlideIdx;
              return (
                <div key={`${idx}-${slide.image}`} className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedSlideIdx(idx)}
                    className={`relative block aspect-square w-full cursor-pointer overflow-hidden rounded-[9px] bg-black/10 transition-all ${
                      active
                        ? 'ring-2 ring-[#111111] ring-offset-1 ring-offset-white'
                        : 'ring-1 ring-black/[0.08] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={slide.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    aria-label={isZh ? `移除第 ${idx + 1} 张` : `Remove slide ${idx + 1}`}
                    onClick={() => handleRemoveSlide(idx)}
                    className="absolute -top-1 -right-1 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-white shadow-sm transition-transform hover:scale-110"
                  >
                    <X className="h-2.5 w-2.5" strokeWidth={2.5} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              disabled={uploading}
              aria-label={isZh ? '添加图片' : 'Add images'}
              onClick={() => addMoreRef.current?.click()}
              className="flex aspect-square w-full cursor-pointer items-center justify-center rounded-[9px] border border-dashed border-black/20 bg-white/70 text-[#525252] transition-colors hover:border-black/35 hover:bg-white hover:text-[#111111] disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      ) : hasCustomMedia ? (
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
                  {isVideo ? (isZh ? '视频' : 'Video') : isZh ? '图片' : 'Image'}
                </span>
                {isExternalMedia && (
                  <span className="inline-flex shrink-0 items-center rounded-[5px] bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-[#525252]">
                    {isZh ? '外链' : 'URL'}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11.5px] text-[#525252]">
                {filename}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-1.5 @[210px]:flex @[210px]:flex-wrap @[210px]:items-center">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex h-7 min-w-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[9px] bg-white px-2 text-[11.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white/90 disabled:opacity-50 @[210px]:flex-1"
            >
              {uploading ? (
                <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
              ) : (
                <Upload className="h-3 w-3 shrink-0" />
              )}
              <span>
                {uploading
                  ? isZh
                    ? '上传中...'
                    : 'Uploading...'
                  : isZh
                    ? '替换'
                    : 'Replace'}
              </span>
            </button>
            <button
              type="button"
              onClick={openReplaceUrlPanel}
              className={`flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[9px] px-2 text-[11.5px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 transition-colors ${
                urlPanelMode === 'replace'
                  ? 'bg-[#111111] text-white ring-[#111111]'
                  : 'bg-white text-[#111111] ring-black/[0.06] hover:bg-white/90'
              }`}
            >
              <Link2 className="h-3 w-3 shrink-0" />
              <span>{isZh ? '链接' : 'URL'}</span>
            </button>
            <button
              type="button"
              aria-label={isZh ? '清除媒体' : 'Clear media'}
              onClick={() => {
                update({
                  image: undefined,
                  video: undefined,
                  sound: undefined,
                  fit: undefined,
                  position: undefined,
                  slides: undefined,
                  interval: undefined,
                });
                setUrlPanelMode(null);
                setUrlDraft('');
              }}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[9px] bg-white text-[#666666] ring-1 ring-black/[0.06] transition-colors hover:text-[#111111] @[210px]:order-last"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {!isVideo && (
              <div className="col-span-2 flex gap-1.5 @[210px]:w-full">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => addMoreRef.current?.click()}
                  className="flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[9px] bg-white px-2 text-[11.5px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white/90 disabled:opacity-50"
                >
                  <Plus className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                  <span>{isZh ? '加图' : 'Add'}</span>
                </button>
                <button
                  type="button"
                  onClick={openAddSlideUrlPanel}
                  className={`flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-[9px] px-2 text-[11.5px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] ring-1 transition-colors ${
                    urlPanelMode === 'addSlide'
                      ? 'bg-[#111111] text-white ring-[#111111]'
                      : 'bg-white text-[#111111] ring-black/[0.06] hover:bg-white/90'
                  }`}
                >
                  <Link2 className="h-3 w-3 shrink-0" />
                  <span>{isZh ? '+ 链接' : '+ URL'}</span>
                </button>
              </div>
            )}
          </div>

          {urlPanelMode && (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center gap-1.5">
                <EditorInput
                  type="url"
                  value={urlDraft}
                  placeholder={
                    urlPanelMode === 'addSlide'
                      ? isZh
                        ? '粘贴图片链接 https://...'
                        : 'Paste image URL https://...'
                      : isZh
                        ? '粘贴图片或视频链接 https://...'
                        : 'Paste image or video URL https://...'
                  }
                  onChange={(e) => handleUrlDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (urlPanelMode === 'addSlide') addSlideByUrl();
                      else applyMediaUrl();
                    } else if (e.key === 'Escape') {
                      setUrlPanelMode(null);
                      setUrlDraft('');
                    }
                  }}
                  className="min-w-0 flex-1 py-1.5 text-[12px]"
                />
                <button
                  type="button"
                  onClick={urlPanelMode === 'addSlide' ? addSlideByUrl : applyMediaUrl}
                  className="h-[34px] shrink-0 cursor-pointer rounded-[10px] bg-[#111111] px-2.5 text-[11.5px] font-medium text-white transition-opacity hover:opacity-85"
                >
                  {urlPanelMode === 'addSlide'
                    ? isZh
                      ? '添加'
                      : 'Add'
                    : isZh
                      ? '应用'
                      : 'Apply'}
                </button>
              </div>
              {urlPanelMode === 'replace' && renderUrlKindToggle()}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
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
            <span>
              {uploading
                ? isZh
                  ? '上传中...'
                  : 'Uploading...'
                : isZh
                  ? '上传图片 / 视频'
                  : 'Upload image / video'}
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <EditorInput
              type="url"
              value={urlDraft}
              placeholder={
                isZh
                  ? '粘贴图片或视频链接 https://...'
                  : 'Paste image or video URL https://...'
              }
              onChange={(e) => handleUrlDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyMediaUrl();
                }
              }}
              className="min-w-0 flex-1 py-1.5 text-[12px]"
            />
            <button
              type="button"
              onClick={applyMediaUrl}
              className="h-[34px] shrink-0 cursor-pointer rounded-[10px] bg-[#111111] px-2.5 text-[11.5px] font-medium text-white transition-opacity hover:opacity-85"
            >
              {isZh ? '使用' : 'Apply'}
            </button>
          </div>
          {urlDraft.trim() && renderUrlKindToggle()}
        </div>
      )}

      {hasCustomMedia && (
        <EditorField label={isZh ? '显示模式' : 'Fit mode'}>
          <div className="grid grid-cols-2 gap-1 rounded-[11px] bg-black/[0.045] p-1">
            {FIT_OPTIONS.map((opt) => {
              const active = (data.fit ?? 'cover') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ fit: opt.value })}
                  className={`min-w-0 cursor-pointer truncate whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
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
      )}

      {hasCustomMedia && (data.fit ?? 'cover') === 'cover' && (
        <EditorField
          label={
            isCarousel && slides
              ? isZh
                ? `第 ${safeSlideIdx + 1} 张裁切焦点`
                : `Slide ${safeSlideIdx + 1} focus`
              : isZh
                ? '裁切焦点'
                : 'Crop focus'
          }
        >
          <div className="grid grid-cols-3 gap-0.5 rounded-[11px] bg-black/[0.045] p-1 @[210px]:grid-cols-5">
            {POSITION_OPTIONS.map((opt) => {
              const currentPos =
                isCarousel && slides
                  ? (slides[safeSlideIdx]?.position ?? data.position ?? 'center')
                  : (data.position ?? 'center');
              const active = currentPos === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    isCarousel && slides
                      ? handleSlidePositionChange(safeSlideIdx, opt.value)
                      : update({ position: opt.value })
                  }
                  className={`min-w-0 cursor-pointer truncate whitespace-nowrap rounded-[7px] px-1 py-1.5 text-[10.5px] font-medium transition-colors ${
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
      )}

      {isCarousel && (
        <EditorField label={isZh ? '轮播间隔' : 'Slide interval'}>
          <div className="grid grid-cols-4 gap-1 rounded-[11px] bg-black/[0.045] p-1">
            {INTERVAL_OPTIONS.map((opt) => {
              const active = (data.interval ?? 4) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ interval: opt.value })}
                  className={`min-w-0 cursor-pointer truncate whitespace-nowrap rounded-[8px] px-1 py-1.5 text-[11px] font-medium transition-colors ${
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
      )}

      {isVideo && (
        <>
          <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
            <span className="text-[12px] font-medium text-[#262626]">
              {isZh ? '开启声音' : 'Enable sound'}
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
          <EditorField label={isZh ? '封面图链接' : 'Poster image URL'}>
            <div className="space-y-1">
              <EditorInput
                type="url"
                value={posterDraft}
                placeholder="https://..."
                onChange={(e) => {
                  const raw = e.target.value;
                  setPosterDraft(raw);
                  const trimmed = raw.trim();
                  if (!trimmed) {
                    setPosterInvalid(false);
                    update({ image: undefined });
                    return;
                  }
                  const normalized = normalizeMediaUrl(trimmed);
                  if (normalized) {
                    setPosterInvalid(false);
                    update({ image: normalized });
                  }
                }}
                onBlur={() => {
                  const trimmed = posterDraft.trim();
                  setPosterInvalid(Boolean(trimmed && !normalizeMediaUrl(trimmed)));
                }}
                className={posterInvalid ? 'border-red-300 focus:border-red-400' : ''}
              />
              {posterInvalid && (
                <p className="text-[11px] text-red-600">
                  {isZh
                    ? '请输入有效的 http(s):// 图片链接'
                    : 'Please enter a valid http(s):// image URL'}
                </p>
              )}
            </div>
          </EditorField>
        </>
      )}

      {error && (
        <p className="rounded-[10px] bg-red-50 px-3 py-2 text-[11.5px] text-red-600">
          {error}
        </p>
      )}

      {isCarousel && slides ? (
        <EditorField label={isZh ? `第 ${safeSlideIdx + 1} 张文字` : `Slide ${safeSlideIdx + 1} caption`}>
          <EditorInput
            value={slides[safeSlideIdx]?.caption ?? ''}
            placeholder={isZh ? '这张照片的说明文字' : 'Caption for this photo'}
            onChange={(e) => handleSlideCaptionChange(safeSlideIdx, e.target.value)}
          />
        </EditorField>
      ) : (
        <EditorField label={isZh ? '底部文字' : 'Caption'}>
          <EditorInput
            value={data.caption ?? ''}
            placeholder={isZh ? '媒体说明文字' : 'Optional caption'}
            onChange={(e) => update({ caption: e.target.value || undefined })}
          />
        </EditorField>
      )}

      {hasAnyCaption && (
        <div className="flex items-center justify-between rounded-[11px] bg-black/[0.035] px-3 py-2 ring-1 ring-black/[0.04]">
          <span className="text-[12px] font-medium text-[#262626]">
            {isZh ? '显示文字' : 'Show caption'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={data.showCaption ?? true}
            onClick={() => update({ showCaption: !(data.showCaption ?? true) })}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              (data.showCaption ?? true) ? 'bg-[#111111]' : 'bg-black/[0.16]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                (data.showCaption ?? true) ? 'translate-x-[18px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
        </div>
      )}

      {hasAnyCaption && (data.showCaption ?? true) && (
        <EditorField label={isZh ? '文字位置' : 'Caption alignment'}>
          <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.045] p-1">
            {CAPTION_ALIGN_OPTIONS.map((opt) => {
              const active = (data.captionAlign ?? 'left') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ captionAlign: opt.value })}
                  className={`min-w-0 cursor-pointer truncate whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[11px] font-medium transition-colors ${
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
      )}

      {isCarousel && slides ? (
        <EditorField label={isZh ? `第 ${safeSlideIdx + 1} 张链接` : `Slide ${safeSlideIdx + 1} link`}>
          <EditorInput
            type="url"
            value={slides[safeSlideIdx]?.url ?? ''}
            placeholder="https://..."
            onChange={(e) => handleSlideUrlChange(safeSlideIdx, e.target.value)}
          />
        </EditorField>
      ) : (
        <EditorField label={isZh ? '跳转链接' : 'Link URL'}>
          <EditorInput
            type="url"
            value={data.url ?? ''}
            placeholder="https://..."
            onChange={(e) => update({ url: e.target.value || undefined })}
          />
        </EditorField>
      )}
    </div>
  );
}
