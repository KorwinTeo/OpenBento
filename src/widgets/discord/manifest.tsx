import type { WidgetManifest } from '../../sdk';
import { DiscordIcon } from './DiscordIcon';

export const discordManifest: WidgetManifest = {
  id: 'discord',
  name: 'Discord',
  description: '展示 Discord 服务器邀请卡片、在线人数、成员数与简介。',
  icon: DiscordIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'social',
  supportedSizes: ['1x1', '2x1', '1x2', '2x2'],
  defaultSize: '1x1',
  tone: 'violet',
  permissions: {
    network: ['https://discord.com', 'https://cdn.discordapp.com'],
  },
};
