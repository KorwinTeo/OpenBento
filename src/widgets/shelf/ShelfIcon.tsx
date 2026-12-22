export function ShelfIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="7" fill="#1C1917" />
      <rect
        x="5"
        y="6.5"
        width="5.2"
        height="15"
        rx="1.6"
        fill="#F59E0B"
      />
      <rect
        x="11.4"
        y="5.5"
        width="5.2"
        height="16"
        rx="1.6"
        fill="#E7E5E4"
      />
      <rect
        x="17.8"
        y="8"
        width="5.2"
        height="13.5"
        rx="1.6"
        fill="#FB7185"
      />
      <rect x="4.5" y="21.5" width="19" height="1.6" rx="0.8" fill="#57534E" />
    </svg>
  );
}
