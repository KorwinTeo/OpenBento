import { defineWidget } from '../../sdk';
import { linkManifest } from './manifest';
import { fetchLinkData } from './fetchLinkData';
import type { LinkWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { LinkEditor } from './Editor';

export default defineWidget<LinkWidgetData>({
  manifest: linkManifest,
  defaultData: {
    title: 'Web / App',
    domain: 'example.com',
    url: '',
    kind: 'web',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: LinkEditor,
  matchUrl(url) {
    return url.protocol === 'http:' || url.protocol === 'https:';
  },
  async fromUrl(url) {
    const raw = url.toString();
    const host = url.hostname.replace(/^www\./i, '');
    const resolved = await fetchLinkData(raw).catch(() => null);
    if (!resolved) {
      return {
        size: '1x1',
        data: {
          title: host,
          domain: host,
          url: raw,
          kind: 'web',
        },
      };
    }

    return {
      size: resolved.thumbnail ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
