import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 34, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="12"
        fill="var(--accent)"
        stroke="var(--border-strong)"
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="14" stroke="var(--accent-fg)" strokeOpacity="0.28" strokeWidth="1.75" strokeDasharray="3 3" />
      <path
        d="M24 11L34.5 34H29.4L27.2 28.8H20.8L18.6 34H13.5L24 11ZM25.5 24.6L24 20.6L22.5 24.6H25.5Z"
        fill="var(--accent-fg)"
      />
      <circle cx="35.5" cy="13.5" r="2.6" fill="var(--accent-fg)" />
    </svg>
  );
};
