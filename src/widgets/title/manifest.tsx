import type { WidgetManifest } from '../../sdk';

function TitleIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#18181B" />
      <path d="M6.8 7.5h10.4M12 7.5v9.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export const titleManifest: WidgetManifest = {
  id: 'title',
  name: '标题',
  description: '可拖拽的全宽分栏标题，点击直接编辑。',
  icon: TitleIcon,
  version: '1.0.0',
  author: 'korwin',
  category: 'content',
  supportedSizes: ['4x1'],
  defaultSize: '4x1',
};
