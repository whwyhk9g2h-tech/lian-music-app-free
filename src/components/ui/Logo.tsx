interface LogoProps {
  size?: number;
  withText?: boolean;
}

export default function Logo({ size = 32, withText = true }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="tf-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff8a4c" />
            <stop offset="1" stopColor="#8b7cf6" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#tf-logo)" />
        <path
          d="M10 36c6 0 6-12 12-12s6 20 12 20 6-28 12-28 4 12 8 12"
          fill="none"
          stroke="#0e0b16"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withText && <span className="text-xl font-bold tracking-tight">Tonfluss</span>}
    </span>
  );
}
