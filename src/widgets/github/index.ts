import { defineWidget } from '../../sdk';
import { githubManifest } from './manifest';
import { fetchGithubProfile, parseGithubTarget } from './fetchGithubData';
import type { GithubWidgetData } from './types';
import { View1x1, View1x2, View2x1, View2x2 } from './views/Views';
import { GithubEditor } from './Editor';

export default defineWidget<GithubWidgetData>({
  manifest: githubManifest,
  defaultData: {
    url: 'https://github.com/vercel',
    username: 'vercel',
    kind: 'user',
  },
  views: {
    '1x1': View1x1,
    '2x1': View2x1,
    '1x2': View1x2,
    '2x2': View2x2,
  },
  Editor: GithubEditor,
  matchUrl(url) {
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    return host === 'github.com';
  },
  async fromUrl(url) {
    const raw = url.toString();
    const target = parseGithubTarget(raw);
    const live = await fetchGithubProfile(raw).catch(() => null);
    const kind = live?.kind ?? target?.kind ?? 'user';
    const username = live?.username || target?.username || '';
    const repoName = live?.repoName ?? target?.repoName;

    const shouldBeWide =
      (kind === 'repo' &&
        Boolean(live?.mediaUrl || live?.description || live?.stars)) ||
      Boolean(live?.contributions?.length);

    return {
      size: shouldBeWide ? '2x1' : '1x1',
      data: {
        kind,
        url: live?.url || target?.url || raw,
        username,
        repoName,
        name: live?.name || repoName || username || 'GitHub',
        description: live?.description,
        followers: live?.followers,
        stars: live?.stars,
        forks: live?.forks,
        language: live?.language,
        mediaUrl: live?.mediaUrl,
        mediaType: live?.mediaType,
        mediaPoster: live?.mediaPoster,
        contributions: live?.contributions,
        repos: live?.repos,
      },
    };
  },
});
