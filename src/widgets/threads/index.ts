import { defineWidget } from '../../sdk';
import { threadsManifest } from './manifest';
import {
  detectThreadsUrl,
  extractThreadsUsername,
  fetchThreadsProfile,
  normalizeThreadsUrl,
} from './fetchThreadsData';
import type { ThreadsWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { ThreadsEditor } from './Editor';

export default defineWidget<ThreadsWidgetData>({
  manifest: threadsManifest,
  defaultData: {
    url: '',
    username: '',
    name: 'Threads',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: ThreadsEditor,
  matchUrl(url) {
    return detectThreadsUrl(url);
  },
  async fromUrl(url) {
    const raw = url.toString();
    const resolved = await fetchThreadsProfile(raw).catch(() => null);
    if (!resolved) {
      const username = extractThreadsUsername(raw) ?? '';
      return {
        size: '1x1',
        data: {
          url: normalizeThreadsUrl(raw),
          username,
          name: username || 'Threads',
        },
      };
    }

    return {
      size: resolved.avatar || resolved.bio ? '2x1' : '1x1',
      data: resolved,
    };
  },
});
