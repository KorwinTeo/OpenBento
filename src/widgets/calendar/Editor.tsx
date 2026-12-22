import { useI18n } from '../../i18n';
import { EditorField, EditorInput, type WidgetEditorProps } from '../../sdk';
import type { CalendarWidgetData } from './types';

export function CalendarEditor({
  data,
  onChange,
}: WidgetEditorProps<CalendarWidgetData>) {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh';
  const weekStartsOn = data.weekStartsOn ?? 1;
  const update = (patch: Partial<CalendarWidgetData>) =>
    onChange({ ...data, ...patch });

  return (
    <div className="space-y-3">
      <EditorField label={t.weekStartsOn}>
        <div className="grid grid-cols-2 gap-1.5 rounded-[11px] bg-black/[0.04] p-1">
          {(
            [
              { value: 1, label: t.monday },
              { value: 0, label: t.sunday },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => update({ weekStartsOn: opt.value })}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-1 py-1.5 text-[11.5px] font-medium transition-colors ${
                weekStartsOn === opt.value
                  ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                  : 'text-[#6B7280] hover:text-[#111111]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </EditorField>

      <EditorField label={isZh ? '标题 / 备注' : 'Title / Note'}>
        <EditorInput
          type="text"
          value={data.label ?? ''}
          placeholder={isZh ? '例如：Coffee Chat' : 'e.g. Coffee Chat'}
          onChange={(e) => update({ label: e.target.value || undefined })}
        />
      </EditorField>

      <EditorField label={isZh ? '预约链接' : 'Booking link'}>
        <EditorInput
          type="url"
          value={data.url ?? ''}
          placeholder="https://cal.com/..."
          onChange={(e) => update({ url: e.target.value || undefined })}
        />
      </EditorField>
    </div>
  );
}
