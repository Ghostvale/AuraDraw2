import React from 'react';

export interface DivinationFlipCardProps {
  flipped: boolean;
  front: React.ReactNode;
  back: React.ReactNode;
  aspectRatio?: string;
  className?: string;
  durationMs?: number;
  onClick?: () => void;
  ariaLabel?: string;
}

const faceBaseStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
  overflow: 'hidden',
  borderRadius: 'inherit',
};

export const DivinationFlipCard: React.FC<DivinationFlipCardProps> = ({
  flipped,
  front,
  back,
  aspectRatio = '5 / 8',
  className = '',
  durationMs = 560,
  onClick,
  ariaLabel,
}) => {
  const outerStyle: React.CSSProperties = {
    aspectRatio,
    perspective: '1100px',
    WebkitPerspective: '1100px',
  };

  const innerStyle: React.CSSProperties = {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: '100%',
    borderRadius: 'inherit',
    transformStyle: 'preserve-3d',
    WebkitTransformStyle: 'preserve-3d',
    transition: `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
    transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
    willChange: 'transform',
  };

  const faces = (
    <span style={innerStyle} className="motion-reduce:transition-none">
      {/* Back face (shown when flipped=false) */}
      <span
        aria-hidden={flipped}
        style={{
          ...faceBaseStyle,
          transform: 'rotateY(0deg) translateZ(0.5px)',
          WebkitTransform: 'rotateY(0deg) translateZ(0.5px)',
        }}
      >
        {back}
      </span>
      {/* Front face (shown when flipped=true) */}
      <span
        aria-hidden={!flipped}
        style={{
          ...faceBaseStyle,
          transform: 'rotateY(180deg) translateZ(0.5px)',
          WebkitTransform: 'rotateY(180deg) translateZ(0.5px)',
        }}
      >
        {front}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        aria-pressed={flipped}
        style={outerStyle}
        className={`relative block w-full p-0 border-0 bg-transparent text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current rounded-[10px] select-none ${className}`}
      >
        {faces}
      </button>
    );
  }

  return (
    <div
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      style={outerStyle}
      className={`relative block w-full rounded-[10px] select-none ${className}`}
    >
      {faces}
    </div>
  );
};
