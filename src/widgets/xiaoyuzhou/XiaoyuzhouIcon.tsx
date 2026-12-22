export function XiaoyuzhouIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="48" height="48" fill="#FFFFFF" />
      <g transform="translate(24 24) scale(0.84) translate(-24 -24)">
        <ellipse
          cx="24"
          cy="24"
          rx="23"
          ry="5"
          transform="rotate(-38 24 24)"
          stroke="#000"
          strokeWidth="1.6"
        />
        <circle cx="24" cy="24" r="16" fill="url(#xyzIconGrad)" />
        <path
          d="M42.124 9.84c1.7 2.176-5.036 10.28-15.046 18.1S7.576 40.336 5.876 38.16"
          stroke="#000"
          strokeWidth="1.6"
        />
      </g>
      <defs>
        <linearGradient
          id="xyzIconGrad"
          x1="24"
          y1="8"
          x2="24"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2da9cf" />
          <stop offset="1" stopColor="#9dd5e4" />
        </linearGradient>
      </defs>
    </svg>
  );
}
