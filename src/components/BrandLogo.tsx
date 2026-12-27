import { useId } from 'react';

interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export function BrandLogo({ compact = false, onClick }: BrandLogoProps) {
  const gradId = useId();
  const content = (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={compact ? 28 : 30}
        height={compact ? 28 : 30}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FE2C55" />
            <stop offset="100%" stopColor="#FF6B5B" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
        <path d="M16 12.5L28 20L16 27.5V12.5Z" fill="#FFFFFF" />
      </svg>
      <span
        className={`font-display font-black tracking-tight text-white leading-none ${
          compact ? 'text-base' : 'text-lg'
        }`}
      >
        AIKADA
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center cursor-pointer focus-visible:outline-[#FE2C55]"
        aria-label="AIKADA Home"
      >
        {content}
      </button>
    );
  }

  return content;
}
