export function CalendarIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <rect width="1024" height="1024" fill="#FFFFFF" />
      <rect width="1024" height="296" fill="#FF3B30" />
      <circle cx="312" cy="148" r="36" fill="#FFFFFF" fillOpacity="0.92" />
      <circle cx="712" cy="148" r="36" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="208" y="424" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="448" y="424" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="688" y="424" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="208" y="616" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="448" y="616" width="128" height="112" rx="28" fill="#FF3B30" />
      <rect x="688" y="616" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="208" y="808" width="128" height="112" rx="28" fill="#E5E5EA" />
      <rect x="448" y="808" width="128" height="112" rx="28" fill="#E5E5EA" />
    </svg>
  );
}
