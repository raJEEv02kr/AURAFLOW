import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-8 h-8' }) => {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="af-mark-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="55%" stopColor="#4338ca" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#af-mark-bg)" />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="8.5"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      <rect x="9" y="10.5" width="22" height="3.8" rx="1.9" fill="#eef2ff" />
      <rect x="9" y="18.1" width="16.5" height="3.8" rx="1.9" fill="#e0e7ff" fillOpacity="0.84" />
      <rect x="9" y="25.7" width="11" height="3.8" rx="1.9" fill="#c7d2fe" fillOpacity="0.72" />
      <circle cx="29.5" cy="20" r="2.2" fill="#a5b4fc" />
      <circle cx="24.5" cy="27.6" r="2.2" fill="#e0e7ff" />
    </svg>
  );
};
