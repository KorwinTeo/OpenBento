import type { WidgetManifest } from '../../sdk';
import { CalendarIcon } from './CalendarIcon';

export const calendarManifest: WidgetManifest = {
  id: 'calendar',
  name: '日历',
  description: '实时展示当前日期与月历视图，支持绑定预约日程链接。',
  icon: CalendarIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'special',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'white',
};
