import React from 'react';

export type VisualDimension = '3d' | '2d';

interface DieProps {
  value: number; // 1..6
  dimension?: VisualDimension;
  size?: 'sm' | 'md' | 'lg';
  rolling?: boolean;
}

// 3x3 grid indices (0..8) for standard dice pips
const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Cube rotation angles so face `value` faces directly toward viewer (+Z)
const FACE_ROTATIONS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(90deg) rotateY(0deg)',
  6: 'rotateX(180deg) rotateY(0deg)',
};

const DieFaceSurface: React.FC<{ face: number; px: number; is3d?: boolean }> = ({ face, px, is3d }) => {
  const pips = PIP_POSITIONS[face] ?? [4];
  const isRed = face === 1 || face === 4;
  const pipSize = face === 1 ? Math.round(px * 0.3) : Math.round(px * 0.19);

  return (
    <div
      className="w-full h-full grid grid-cols-3 grid-rows-3 place-items-center select-none relative overflow-hidden"
      style={{
        padding: `${Math.round(px * 0.14)}px`,
        borderRadius: `${Math.round(px * 0.21)}px`,
        background: 'linear-gradient(145deg, #fffefb 0%, #f6f1e6 58%, #e2d8c5 100%)',
        border: '1px solid rgba(161, 145, 118, 0.5)',
        boxShadow: is3d
          ? 'inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -3px 6px rgba(68,53,34,0.18)'
          : '0 3px 0 #bfb39c, 0 6px 12px rgba(0,0,0,0.28), inset 0 1.5px 2px #ffffff',
      }}
    >
      {/* Subtle ivory resin specular highlight */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 25% 18%, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0) 55%)',
        }}
      />
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = pips.includes(idx);
        return (
          <span
            key={idx}
            className="rounded-full relative z-10"
            style={
              active
                ? {
                    width: `${pipSize}px`,
                    height: `${pipSize}px`,
                    background: isRed
                      ? 'radial-gradient(circle at 62% 65%, #ef4444 0%, #b91c1c 58%, #7f1d1d 100%)'
                      : 'radial-gradient(circle at 62% 65%, #3f3f46 0%, #18181b 60%, #09090b 100%)',
                    boxShadow:
                      'inset 0 1.8px 2.5px rgba(0,0,0,0.65), 0 1px 0.8px rgba(255,255,255,0.85)',
                  }
                : { width: `${pipSize}px`, height: `${pipSize}px`, opacity: 0 }
            }
          />
        );
      })}
    </div>
  );
};

export const DieVisual: React.FC<DieProps> = ({
  value,
  dimension = '3d',
  size = 'md',
  rolling = false,
}) => {
  const clamped = Math.min(6, Math.max(1, Math.round(value || 1)));
  const px = size === 'sm' ? 38 : size === 'lg' ? 66 : 54;
  const half = px / 2;
  const boxPx = px + 12;

  // Explicit 2D mode (keeps identical outer bounding box as 3D so 2D/3D positions never shift)
  if (dimension === '2d') {
    return (
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{
          width: `${boxPx}px`,
          height: `${boxPx}px`,
        }}
      >
        <div
          className={`relative shrink-0 ${rolling ? 'animate-spin' : ''}`}
          style={{
            width: `${px}px`,
            height: `${px}px`,
          }}
        >
          <DieFaceSurface face={clamped} px={px} is3d={false} />
        </div>
      </div>
    );
  }

  // True 6-face 3D CSS Cube (for all sizes: sm / md / lg)
  const baseTilt = 'rotateX(-18deg) rotateY(20deg)';
  const targetTransform = rolling
    ? 'rotateX(395deg) rotateY(560deg) rotateZ(180deg)'
    : `${baseTilt} ${FACE_ROTATIONS[clamped]}`;

  const faceTransforms: { face: number; transform: string }[] = [
    { face: 1, transform: `rotateY(0deg) translateZ(${half}px)` },
    { face: 6, transform: `rotateY(180deg) translateZ(${half}px)` },
    { face: 3, transform: `rotateY(90deg) translateZ(${half}px)` },
    { face: 4, transform: `rotateY(-90deg) translateZ(${half}px)` },
    { face: 2, transform: `rotateX(90deg) translateZ(${half}px)` },
    { face: 5, transform: `rotateX(-90deg) translateZ(${half}px)` },
  ];

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{
        width: `${boxPx}px`,
        height: `${boxPx}px`,
        perspective: `${px * 10}px`,
      }}
    >
      {/* Grounded contact shadow on felt */}
      <div
        className="pointer-events-none absolute -bottom-1 rounded-full"
        style={{
          width: `${px * 0.92}px`,
          height: `${Math.round(px * 0.24)}px`,
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0) 75%)',
          filter: 'blur(2px)',
        }}
      />
      <div
        className="relative preserve-3d transition-transform duration-500 ease-out"
        style={{
          width: `${px}px`,
          height: `${px}px`,
          transform: targetTransform,
        }}
      >
        {faceTransforms.map((f) => (
          <div
            key={f.face}
            className="absolute inset-0 backface-hidden"
            style={{ transform: f.transform }}
          >
            <DieFaceSurface face={f.face} px={px} is3d={true} />
          </div>
        ))}
      </div>
    </div>
  );
};
