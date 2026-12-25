import React from 'react';

interface RawLoopLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  showWordmark?: boolean;
  showTagline?: boolean;
}

export const RawLoopLogoMark: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="30" fill="#174C32" />
    <path
      d="M49.5 23.5A20 20 0 1 0 51.5 36"
      stroke="#FAF9F3"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M44.5 18.5L51.5 24.5L43 26.5"
      stroke="#FAF9F3"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32 16C23.8 16 17.5 22.8 17.5 31.4C17.5 36.8 20.1 41.6 24.3 44.3C25.3 37.1 30.2 30.5 38.2 26.8C41.5 25.3 44.3 24.5 45.8 24.5C44.5 19.6 38.8 16 32 16Z"
      fill="#35A853"
    />
    <path
      d="M26 45.4C28.3 46.8 31.1 47.6 34 47.6C41.8 47.6 47.2 41.5 47.2 33.4C47.2 30.5 46.5 27.8 45.3 25.5C37.6 28.1 30.2 35.3 26 45.4Z"
      fill="#C6A45B"
    />
    <path
      d="M24 44.6C27.2 37 34 30 43.5 25.8"
      stroke="#FAF9F3"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

export const RawLoopLogo: React.FC<RawLoopLogoProps> = ({
  size = 'md',
  inverted = false,
  showWordmark = true,
  showTagline = false,
}) => {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  const wordSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <RawLoopLogoMark className={iconSize} />
      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={`font-display font-bold tracking-tight ${wordSize} ${
              inverted ? 'text-[#FAF9F3]' : 'text-[#174C32]'
            }`}
          >
            Raw<span className={inverted ? 'text-[#C6A45B]' : 'text-[#35A853]'}>Loop</span>
          </span>
          {showTagline && (
            <span
              className={`mt-0.5 text-[11px] font-medium tracking-wide ${
                inverted ? 'text-[#E9F0E5]/80' : 'text-[#20372A]/70'
              }`}
            >
              Waste to Worth.
            </span>
          )}
        </span>
      )}
    </span>
  );
};
