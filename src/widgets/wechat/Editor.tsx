import { useRef, useState, type ChangeEvent } from 'react';
import { useI18n } from '../../i18n';
import {
  EditorAssetInput,
  EditorField,
  EditorInput,
  EditorTextarea,
  uploadImageFile,
  type WidgetEditorProps,
} from '../../sdk';
import type { WeChatWidgetData } from './types';

export function WeChatEditor({
  data,
  onChange,
}: WidgetEditorProps<WeChatWidgetData>) {
  const { locale, t } = useI18n();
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
      const uploadedUrl = await uploadImageFile(file);
      if (uploadedUrl) {
        update({ qrCode: uploadedUrl });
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
      <EditorField label={locale === 'zh' ? '微信二维码' : 'WeChat QR code'}>
        <EditorAssetInput
          value={data.qrCode ?? ''}
          placeholder={locale === 'zh' ? 'https://... 或点击右侧上传' : 'https://... or upload'}
          uploading={uploading}
          uploadAriaLabel={locale === 'zh' ? '上传微信二维码' : 'Upload WeChat QR code'}
          clearAriaLabel={locale === 'zh' ? '移除二维码' : 'Remove QR code'}
          onValueChange={(next) => update({ qrCode: next.trim() || undefined })}
          onUploadClick={() => fileRef.current?.click()}
          onClear={() => update({ qrCode: undefined })}
        />
      </EditorField>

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

      <EditorField label={t.editorName}>
        <EditorInput
          type="text"
          value={data.name}
          placeholder={locale === 'zh' ? '输入微信昵称' : 'Display name'}
          onChange={(e) => update({ name: e.target.value })}
        />
      </EditorField>

      <EditorField label={t.editorBio}>
        <EditorTextarea
          rows={2}
          value={data.bio ?? ''}
          placeholder={t.editorBioPlaceholder}
          onChange={(e) => update({ bio: e.target.value || undefined })}
        />
      </EditorField>
    </div>
  );
}
