import { useId } from 'react';

export function InstagramIcon({ size = 24 }: { size?: number }) {
  const uid = useId();
  const bg1 = `${uid}-ig-bg1`;
  const bg2 = `${uid}-ig-bg2`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <defs>
        <radialGradient
          id={bg1}
          cx="28%"
          cy="104%"
          r="125%"
        >
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="8%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="62%" stopColor="#D6249F" />
          <stop offset="92%" stopColor="#285AEB" />
        </radialGradient>
        <radialGradient id={bg2} cx="0%" cy="0%" r="85%">
          <stop offset="0%" stopColor="#4168C9" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#4168C9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill={`url(#${bg1})`} />
      <rect width="40" height="40" rx="10" fill={`url(#${bg2})`} />
      <rect
        x="9.5"
        y="9.5"
        width="21"
        height="21"
        rx="6"
        stroke="#FFFFFF"
        strokeWidth="2.4"
      />
      <circle
        cx="20"
        cy="20"
        r="5.1"
        stroke="#FFFFFF"
        strokeWidth="2.4"
      />
      <circle cx="26.1" cy="13.9" r="1.45" fill="#FFFFFF" />
    </svg>
  );
}
