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
  const pipSize = face === 1 ? Math.round(px * 0.28) : Math.round(px * 0.185);

  return (
    <div
      className="w-full h-full grid grid-cols-3 grid-rows-3 place-items-center select-none"
      style={{
        padding: `${Math.round(px * 0.14)}px`,
        borderRadius: `${Math.round(px * 0.2)}px`,
        background: 'linear-gradient(145deg, #ffffff 0%, #eef1f5 65%, #dce2ea 100%)',
        border: '1px solid rgba(148, 163, 184, 0.55)',
        boxShadow: is3d
          ? 'inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -2px 4px rgba(15,23,42,0.12)'
          : '0 3px 0 #b8c2cf, 0 5px 10px rgba(15,23,42,0.16), inset 0 1px 1px #ffffff',
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const active = pips.includes(idx);
        return (
          <span
            key={idx}
            className="rounded-full"
            style={
              active
                ? {
                    width: `${pipSize}px`,
                    height: `${pipSize}px`,
                    background: isRed
                      ? 'radial-gradient(circle at 35% 35%, #ef4444, #b91c1c)'
                      : 'radial-gradient(circle at 35% 35%, #334155, #0f172a)',
                    boxShadow: 'inset 0 1.5px 2px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.75)',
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

  // Compact top-view or explicit 2D mode
  if (dimension === '2d' || size === 'sm') {
    return (
      <div
        className={`relative inline-block shrink-0 ${rolling ? 'animate-spin' : ''}`}
        style={{
          width: `${px}px`,
          height: `${px}px`,
          transform: dimension === '3d' && size === 'sm' ? 'perspective(220px) rotateX(10deg)' : undefined,
        }}
      >
        <DieFaceSurface face={clamped} px={px} is3d={false} />
      </div>
    );
  }

  // True 6-face 3D CSS Cube
  const baseTilt = 'rotateX(-16deg) rotateY(18deg)';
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
      className="inline-flex items-center justify-center shrink-0"
      style={{
        width: `${px + 10}px`,
        height: `${px + 10}px`,
        perspective: '520px',
      }}
    >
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
