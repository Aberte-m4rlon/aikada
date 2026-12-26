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
          className="absolute inset-0 rounded-xl bg-gradient-to-tr from-[#8B5CF6] to-[#EC4899] blur-md opacity-50"
        />
        <svg
          className={compact ? 'relative w-8 h-8' : 'relative w-9 h-9'}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#C026D3" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          <path
            d="M11 7.8c0-2.45 2.68-3.95 4.78-2.68l18.3 11.1c2 1.22 2 4.14 0 5.36l-18.3 11.1C13.68 33.95 11 32.45 11 30V7.8Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M16.2 14.5c0-.95 1.04-1.52 1.85-1.02l8.5 5.18c.78.48.78 1.62 0 2.1l-8.5 5.18c-.81.5-1.85-.07-1.85-1.02V14.5Z"
            fill="#FFFFFF"
            fillOpacity="0.28"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none text-left">
        <span
          className={`font-display font-extrabold tracking-tight ${compact ? 'text-xl' : 'text-2xl'}`}
        >
          <span className="text-white">AI</span>
          <span className="brand-gradient-text">KADA</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-medium tracking-wider uppercase text-slate-400">
            AI Stories. Endless Entertainment.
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
