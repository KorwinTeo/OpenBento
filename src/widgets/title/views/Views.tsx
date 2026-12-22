import { useI18n } from '../../../i18n';
import type { WidgetViewProps } from '../../../sdk';
import type { TitleWidgetData } from '../types';

export function TitleView({ data }: WidgetViewProps<TitleWidgetData>) {
  const { locale, t } = useI18n();
  const displayText =
    data.text === 'New Section' && locale === 'zh'
      ? t.newSection
      : data.text || t.untitledSection;

  return (
    <div className="flex h-full w-full items-center px-4">
      <h2 className="truncate text-[22px] font-semibold tracking-[-0.025em] leading-none text-[#111111] sm:text-[24px]">
        {displayText}
      </h2>
    </div>
  );
}
