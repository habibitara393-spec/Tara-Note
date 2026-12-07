import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-10 h-10' }) => {
  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="41"
        height="41"
        rx="10"
        className="fill-slate-900 dark:fill-blue-600 stroke-slate-800 dark:stroke-blue-500"
        strokeWidth="1.5"
      />
      {/* Subtle 5-line musical staff accent */}
      <g className="stroke-white/15" strokeWidth="1">
        <line x1="6" y1="13" x2="38" y2="13" />
        <line x1="6" y1="17.5" x2="38" y2="17.5" />
        <line x1="6" y1="22" x2="38" y2="22" />
        <line x1="6" y1="26.5" x2="38" y2="26.5" />
        <line x1="6" y1="31" x2="38" y2="31" />
      </g>
      {/* TN Monogram */}
      <path
        d="M9.5 14.5H20.5M15 14.5V30"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 30V14.5L33.5 30V14.5"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Small musical eighth-note stem accent on top-right of T */}
      <circle cx="15" cy="30" r="1.8" className="fill-blue-400 dark:fill-amber-300" />
    </svg>
  );
};
