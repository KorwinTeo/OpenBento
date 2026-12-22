export function TelegramIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="1024" height="1024" fill="url(#tgIconGrad)" />
      <path
        d="M238.5 498.6c149.3-65.1 248.9-108 298.8-128.7 142.3-59.2 171.9-69.5 191.1-69.8 4.2-.1 13.7 1 19.9 6 5.2 4.2 6.6 9.9 7.3 13.9.7 4 1.5 13.1.8 20.3-7.7 80.7-41 276.6-57.9 367-7.2 38.3-21.3 51.1-35 52.3-29.7 2.7-52.3-19.6-81.1-38.5-45.1-29.5-70.5-47.9-114.3-76.7-50.6-33.3-17.8-51.6 11-81.6 7.5-7.8 138.6-127 141.1-137.8.3-1.4.6-6.4-2.4-9.1-3-2.7-7.4-1.8-10.6-1-4.5 1-76.4 48.5-215.6 142.5-20.4 14-38.9 20.8-55.4 20.5-18.3-.4-53.4-10.3-79.5-18.8-32-10.4-57.5-15.9-55.3-33.6 1.2-9.2 13.8-18.6 38-28.3z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient
          id="tgIconGrad"
          x1="512"
          y1="0"
          x2="512"
          y2="1024"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#37AEE2" />
          <stop offset="1" stopColor="#1E96C8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
