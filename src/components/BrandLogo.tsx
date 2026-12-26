import { useId } from 'react';

interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  onClick?: () => void;
}

export function BrandLogo({ compact = false, showTagline = false, onClick }: BrandLogoProps) {
  const gradId = useId();
  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative inline-flex items-center justify-center shrink-0">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-gradient-to-tr from-[#E50914] to-[#F97316] blur-md opacity-45"
        />
        <svg
          className={compact ? 'relative w-8 h-8' : 'relative w-9 h-9'}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E50914" />
              <stop offset="55%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="36" height="36" rx="11" fill={`url(#${gradId})`} />
          <path
            d="M16 12.2c0-1.15 1.25-1.86 2.24-1.26l11.2 6.8c.95.58.95 1.94 0 2.52l-11.2 6.8c-.99.6-2.24-.11-2.24-1.26V12.2Z"
            fill="#FFFFFF"
          />
          <rect x="11" y="12" width="2.4" height="16" rx="1.2" fill="#FFFFFF" fillOpacity="0.65" />
        </svg>
      </span>
      <span className="flex flex-col leading-none text-left">
        <span
          className={`font-display font-extrabold tracking-tight ${compact ? 'text-xl' : 'text-[22px]'}`}
        >
          <span className="text-white">AI</span>
          <span className="brand-gradient-text">KADA</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[9.5px] font-semibold tracking-[0.14em] uppercase text-zinc-400">
            AI Drama Streaming
          </span>
        )}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center rounded-xl transition-opacity hover:opacity-90 cursor-pointer"
        aria-label="AIKADA Home"
      >
        {content}
      </button>
    );
  }

  return content;
}
