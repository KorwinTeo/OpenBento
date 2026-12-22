import { useI18n } from '../../i18n';
import {
  EditorField,
  EditorInput,
  EditorTextarea,
  type WidgetEditorProps,
} from '../../sdk';
import type { EmailWidgetData } from './types';

export function EmailEditor({
  data,
  onChange,
}: WidgetEditorProps<EmailWidgetData>) {
  const { locale } = useI18n();
  const update = (patch: Partial<EmailWidgetData>) =>
    onChange({ ...data, ...patch });

  return (
    <div className="space-y-3">
      <EditorField label={locale === 'zh' ? '邮箱地址' : 'Email address'}>
        <EditorInput
          type="email"
          value={data.email.replace(/^(?:mailto|email|mail|邮箱)\s*[:：]\s*/i, '')}
          placeholder="you@example.com"
          onChange={(e) =>
            update({
              email: e.target.value.replace(
                /^(?:mailto|email|mail|邮箱)\s*[:：]\s*/i,
                '',
              ),
            })
          }
        />
      </EditorField>

      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] bg-black/[0.03] px-3 py-2 text-[12.5px] font-medium text-[#27272A]">
        <span>{locale === 'zh' ? '正面显示邮箱' : 'Show email on card'}</span>
        <input
          type="checkbox"
          checked={Boolean(data.showEmail)}
          onChange={(e) => update({ showEmail: e.target.checked })}
          className="peer sr-only"
        />
        <span className="relative h-5 w-9 shrink-0 rounded-full bg-black/15 transition-colors peer-checked:bg-[#2563EB] after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
      </label>

      <EditorField label={locale === 'zh' ? '标题' : 'Title'}>
        <EditorInput
          type="text"
          value={data.label ?? ''}
          placeholder="Email"
          onChange={(e) => update({ label: e.target.value || undefined })}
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
