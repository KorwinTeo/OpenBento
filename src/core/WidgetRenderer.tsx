import { memo } from 'react';
import type { WidgetInstance } from '../sdk';
import { resolveWidgetView } from '../registry/widgetRegistry';
import { WidgetErrorBoundary } from './WidgetErrorBoundary';

interface WidgetRendererProps {
  instance: WidgetInstance;
  onNotify?: (message: string) => void;
}

export const WidgetRenderer = memo(
  function WidgetRenderer({ instance, onNotify }: WidgetRendererProps) {
    const resolved = resolveWidgetView(instance.widget, instance.size);

    if (!resolved) {
      return (
        <div className="widget-surface tone-white flex h-full w-full items-center justify-center p-4 text-center text-[12px] text-[#8A8A8A]">
          Unknown widget: {instance.widget}
        </div>
      );
    }

    const { View, resolvedSize } = resolved;

    return (
      <WidgetErrorBoundary widgetId={instance.widget}>
        <View
          size={resolvedSize}
          data={instance.data}
          tone={instance.tone}
          onNotify={onNotify}
        />
      </WidgetErrorBoundary>
    );
  },
  (prev, next) =>
    prev.onNotify === next.onNotify &&
    prev.instance.id === next.instance.id &&
    prev.instance.widget === next.instance.widget &&
    prev.instance.size === next.instance.size &&
    prev.instance.tone === next.instance.tone &&
    prev.instance.data === next.instance.data,
);
