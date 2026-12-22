import { useI18n } from '../../i18n';
import { EditorField, EditorTextarea, type WidgetEditorProps } from '../../sdk';
import type { NoteFont, NoteWidgetData } from './types';

export function NoteEditor({
  data,
  onChange,
}: WidgetEditorProps<NoteWidgetData>) {
  const { locale } = useI18n();
  const font: NoteFont = data.font ?? 'sans';

  const options: Array<{ value: NoteFont; label: string; sampleClass: string }> = [
    { value: 'sans', label: locale === 'zh' ? '无衬线' : 'Sans', sampleClass: 'font-sans' },
    {
      value: 'serif',
      label: locale === 'zh' ? '衬线' : 'Serif',
      sampleClass: 'font-[Georgia,"Songti_SC","Noto_Serif_SC",serif]',
    },
    { value: 'mono', label: locale === 'zh' ? '等宽' : 'Mono', sampleClass: 'font-mono' },
  ];

  return (
    <div className="space-y-3">
      <EditorField label={locale === 'zh' ? '字体' : 'Font'}>
        <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.045] p-1">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ ...data, font: opt.value })}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-1 py-1.5 text-[11px] font-medium transition-colors ${opt.sampleClass} ${
                font === opt.value
                  ? 'bg-white text-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                  : 'text-[#6B7280] hover:text-[#111111]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </EditorField>

      <EditorField label={locale === 'zh' ? '文本内容' : 'Text'}>
        <EditorTextarea
          rows={4}
          value={data.content}
          placeholder={locale === 'zh' ? '写下你的想法或一句话...' : 'Write something...'}
          onChange={(e) => onChange({ ...data, content: e.target.value })}
        />
      </EditorField>
    </div>
  );
}
