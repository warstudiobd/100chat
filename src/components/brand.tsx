export function Logo({ size = 34 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 36 36" width={size} height={size} fill="none">
        <defs>
          <linearGradient id="huddle-mark" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#D8FF6B" />
            <stop offset="0.55" stopColor="#C8FF4D" />
            <stop offset="1" stopColor="#7CFFB2" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="34" height="34" rx="11" fill="url(#huddle-mark)" />
        <rect x="10" y="15" width="3" height="10" rx="1.5" fill="#0A0B07" />
        <rect x="16.5" y="9" width="3" height="18" rx="1.5" fill="#0A0B07" />
        <rect x="23" y="13" width="3" height="12" rx="1.5" fill="#0A0B07" />
      </svg>
    </span>
  );
}
