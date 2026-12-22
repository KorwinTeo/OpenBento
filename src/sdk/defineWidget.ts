import type { WidgetDefinition } from './types';

/**
 * Standard helper for authoring built-in or marketplace widgets.
 * Ensures every widget declares a manifest and per-size views.
 */
export function defineWidget<TData>(
  definition: WidgetDefinition<TData>,
): WidgetDefinition<TData> {
  return definition;
}
