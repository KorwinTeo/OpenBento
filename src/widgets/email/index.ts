import { defineWidget } from '../../sdk';
import { emailManifest } from './manifest';
import type { EmailWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { EmailEditor } from './Editor';

export default defineWidget<EmailWidgetData>({
  manifest: emailManifest,
  defaultData: {
    email: '',
    label: 'Email',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: EmailEditor,
  matchUrl(url) {
    return url.protocol === 'mailto:';
  },
  async fromUrl(url) {
    const raw = decodeURIComponent(url.pathname || '').trim();
    const email = raw.replace(/^(?:mailto|email|mail|邮箱)\s*[:：]\s*/i, '').trim();
    return {
      size: '1x1',
      data: {
        email,
        label: 'Email',
      },
    };
  },
});
