import { useRef, useState, type ChangeEvent } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  type WidgetEditorProps,
} from '../../sdk';
import type { WeChatWidgetData } from './types';

export function WeChatEditor({
  data,
  onChange,
}: WidgetEditorProps<WeChatWidgetData>) {
  const { locale } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const update = (patch: Partial<WeChatWidgetData>) =>
    onChange({ ...data, ...patch });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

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
        if (res.ok) {
          const json = (await res.json()) as { url?: string };
          if (json.url) {
            update({ qrCode: json.url });
            return;
          }
        }
      }

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        update({ qrCode: dataUrl });
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-black/[0.08] bg-white/85 py-2 text-[13px] font-medium text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-colors hover:border-black/20 hover:bg-white disabled:cursor-wait disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
          ) : (
            <Upload className="h-3.5 w-3.5" strokeWidth={2} />
          )}
          <span>
            {uploading
              ? locale === 'zh'
                ? '上传中...'
                : 'Uploading...'
              : data.qrCode
                ? locale === 'zh'
                  ? '更换二维码'
                  : 'Replace QR code'
                : locale === 'zh'
                  ? '上传微信二维码'
                  : 'Upload WeChat QR code'}
          </span>
        </button>

        {data.qrCode && (
          <button
            type="button"
            aria-label={locale === 'zh' ? '移除二维码' : 'Remove QR code'}
            onClick={() => update({ qrCode: undefined })}
            className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-black/[0.08] bg-white/85 text-[#525252] transition-colors hover:border-black/20 hover:bg-white hover:text-[#111111]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}
      </div>

      <EditorField label={locale === 'zh' ? '微信号' : 'WeChat ID'}>
        <EditorInput
          type="text"
          value={data.wechatId ?? ''}
          placeholder={locale === 'zh' ? '输入微信号' : 'Enter WeChat ID'}
          onChange={(e) => update({ wechatId: e.target.value || undefined })}
        />
      </EditorField>

      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] bg-black/[0.03] px-3 py-2 text-[12.5px] font-medium text-[#27272A]">
        <span>{locale === 'zh' ? '正面显示微信号' : 'Show ID on card'}</span>
        <input
          type="checkbox"
          checked={Boolean(data.showId)}
          onChange={(e) => update({ showId: e.target.checked })}
          className="peer sr-only"
        />
        <span className="relative h-5 w-9 shrink-0 rounded-full bg-black/15 transition-colors peer-checked:bg-[#07C160] after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
      </label>

      <EditorField label={locale === 'zh' ? '昵称' : 'Name'}>
        <EditorInput
          type="text"
          value={data.name}
          placeholder={locale === 'zh' ? '输入微信昵称' : 'Display name'}
          onChange={(e) => update({ name: e.target.value })}
        />
      </EditorField>

      <EditorField label={locale === 'zh' ? '简介' : 'Bio'}>
        <EditorTextarea
          rows={2}
          value={data.bio ?? ''}
          placeholder={locale === 'zh' ? '一句话简介' : 'Short bio'}
          onChange={(e) => update({ bio: e.target.value || undefined })}
        />
      </EditorField>
    </div>
  );
}
