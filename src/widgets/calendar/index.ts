import { defineWidget } from '../../sdk';
import { calendarManifest } from './manifest';
import type { CalendarWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { CalendarEditor } from './Editor';

export default defineWidget<CalendarWidgetData>({
  manifest: calendarManifest,
  defaultData: {
    weekStartsOn: 1,
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: CalendarEditor,
  matchUrl(url) {
    if (url.protocol === 'calendar:') return true;
    const host = url.hostname.toLowerCase();
    return (
      host === 'cal.com' ||
      host.endsWith('.cal.com') ||
      host === 'calendly.com' ||
      host.endsWith('.calendly.com')
    );
  },
  async fromUrl(url) {
    if (url.protocol === 'calendar:') {
      return {
        size: '2x1',
        data: {
          weekStartsOn: 1,
        },
      };
    }

    return {
      size: '2x1',
      data: {
        weekStartsOn: 1,
        url: url.toString(),
        label: '预约日程',
      },
    };
  },
});
