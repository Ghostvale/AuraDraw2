import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  LENORMAND_CARD_BACK_URL,
  getLenormandCardImageUrl,
  getLenormandCardMeta,
} from '../../data/lenormandDeckMeta';

export interface LenormandCardFaceProps {
  cardId: number;
  priority?: boolean;
  className?: string;
}

export interface LenormandCardBackProps {
  priority?: boolean;
  className?: string;
}

const SUIT_COLOR: Record<'hearts' | 'diamonds' | 'spades' | 'clubs', string> = {
  hearts: '#b42318',
  diamonds: '#b42318',
  spades: '#1e293b',
  clubs: '#1e293b',
};

export const LenormandCardFace: React.FC<LenormandCardFaceProps> = ({
  cardId,
  priority = false,
  className = '',
}) => {
  const meta = getLenormandCardMeta(cardId);
  const src = getLenormandCardImageUrl(cardId);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-[inherit] select-none ${className}`}
      style={{
        background: '#f0e7d5',
        boxShadow: 'inset 0 0 0 1px rgba(45, 36, 27, 0.22)',
      }}
      role="img"
      aria-label={`雷诺曼 ${String(meta.id).padStart(2, '0')} ${meta.nameZh} ${meta.playingCard.label}`}
    >
      {failed ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center"
          style={{ color: '#24344d' }}
        >
          <span className="text-[10px] font-mono-num opacity-75">
            {String(meta.id).padStart(2, '0')}
          </span>
          <span
            className="text-[11px] font-mono-num font-bold leading-none mt-0.5"
            style={{ color: SUIT_COLOR[meta.playingCard.suit] }}
          >
            {meta.playingCard.label}
          </span>
          <span className="text-xs sm:text-sm font-bold leading-tight mt-1">{meta.nameZh}</span>
          <span className="text-[9px] opacity-65 leading-tight mt-0.5">{meta.nameEn}</span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={`${String(meta.id).padStart(2, '0')} ${meta.nameZh} ${meta.nameEn}`}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`divination-card-img block w-full h-full object-contain transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};

export const LenormandCardBack: React.FC<LenormandCardBackProps> = ({
  priority = true,
  className = '',
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    setFailed(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, []);

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-[inherit] select-none ${className}`}
      style={{
        background: '#24344d',
        boxShadow: 'inset 0 0 0 1px rgba(235, 222, 194, 0.28)',
      }}
      role="img"
      aria-label="老式雷诺曼牌背"
    >
      {failed ? (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background:
              'repeating-linear-gradient(45deg, rgba(235,222,194,0.12) 0 4px, transparent 4px 10px), #24344d',
          }}
        >
          <span
            className="w-6 h-6 rotate-45 border"
            style={{ borderColor: 'rgba(235,222,194,0.55)' }}
          />
        </div>
      ) : (
        <img
          ref={imgRef}
          src={LENORMAND_CARD_BACK_URL}
          alt="雷诺曼牌背"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`divination-card-img block w-full h-full object-cover transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
