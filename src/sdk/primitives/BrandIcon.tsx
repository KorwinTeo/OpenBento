import { BrandIconSvg } from '../icons/BrandIcons';
import type { WidgetIcon } from '../types';

interface BrandIconProps {
  icon?: WidgetIcon;
  iconUrl?: string;
  alt?: string;
  size?: number;
}

export function BrandIcon({
  icon = 'globe',
  iconUrl,
  alt = '',
  size = 40,
}: BrandIconProps) {
  if (iconUrl) {
    return (
      <img
        src={iconUrl}
        alt={alt}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="block shrink-0 self-start rounded-[11px] object-cover shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06]"
      />
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 self-start overflow-hidden rounded-[11px] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06]"
    >
      {typeof icon === 'function' ? (
        (() => {
          const CustomIcon = icon;
          return <CustomIcon size={size} />;
        })()
      ) : (
        <BrandIconSvg name={icon} size={size} />
      )}
    </span>
  );
}
