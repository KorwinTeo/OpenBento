import { defineWidget } from '../../sdk';
import { wechatManifest } from './manifest';
import type { WeChatWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { WeChatEditor } from './Editor';

export default defineWidget<WeChatWidgetData>({
  manifest: wechatManifest,
  defaultData: {
    name: '微信',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: WeChatEditor,
  matchUrl(url) {
    if (url.protocol === 'wechat:' || url.protocol === 'weixin:') return true;
    const host = url.hostname.toLowerCase();
    return (
      host === 'wechat.com' ||
      host.endsWith('.wechat.com') ||
      host === 'weixin.qq.com' ||
      host.endsWith('.weixin.qq.com')
    );
  },
  async fromUrl(url) {
    if (url.protocol === 'wechat:' || url.protocol === 'weixin:') {
      const wechatId = url.searchParams.get('id')?.trim() || undefined;
      return {
        size: '1x1',
        data: {
          name: '微信',
          wechatId,
        },
      };
    }

    return {
      size: '1x1',
      data: {
        name: '微信',
        url: url.toString(),
      },
    };
  },
});
