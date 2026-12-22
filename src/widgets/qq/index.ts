import { defineWidget } from '../../sdk';
import { qqManifest } from './manifest';
import type { QQWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { QQEditor } from './Editor';

export default defineWidget<QQWidgetData>({
  manifest: qqManifest,
  defaultData: {
    name: 'QQ',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: QQEditor,
  matchUrl(url) {
    if (url.protocol === 'qq:') return true;
    const host = url.hostname.toLowerCase();
    return (
      host === 'qm.qq.com' ||
      host === 'ti.qq.com' ||
      host === 'wpa.qq.com' ||
      host === 'qzone.qq.com' ||
      host.endsWith('.qzone.qq.com')
    );
  },
  async fromUrl(url) {
    if (url.protocol === 'qq:') {
      const qqNumber = url.searchParams.get('id')?.trim() || undefined;
      return {
        size: '1x1',
        data: {
          name: 'QQ',
          qqNumber,
        },
      };
    }

    const qzoneMatch = url.pathname.match(/^\/(\d{5,12})(?:\/|$)/);
    const qqNumber = qzoneMatch?.[1] || undefined;

    return {
      size: '1x1',
      data: {
        name: 'QQ',
        qqNumber,
        url: url.toString(),
      },
    };
  },
});
