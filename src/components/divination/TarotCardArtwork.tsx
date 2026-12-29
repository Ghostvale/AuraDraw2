import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  TAROT_CARD_BACK_URL,
  getTarotCardImageUrl,
  getTarotCardMeta,
} from '../../data/tarotDeckMeta';

export interface TarotCardFaceProps {
  cardId: number;
  reversed?: boolean;
  priority?: boolean;
  className?: string;
}

export interface TarotCardBackProps {
  priority?: boolean;
  className?: string;
}

export const TarotCardFace: React.FC<TarotCardFaceProps> = ({
  cardId,
  reversed = false,
  priority = false,
  className = '',
}) => {
  const meta = getTarotCardMeta(cardId);
  const src = getTarotCardImageUrl(cardId);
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
        background: '#efe6d2',
        boxShadow: 'inset 0 0 0 1px rgba(35, 29, 22, 0.22)',
      }}
      role="img"
      aria-label={`塔罗牌 ${meta.roman} ${meta.nameZh}（${meta.nameEn}）${reversed ? ' 逆位' : ' 正位'}`}
    >
      {failed ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center"
          style={{
            color: '#2d241b',
            transform: reversed ? 'rotate(180deg)' : undefined,
            transformOrigin: 'center center',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        >
          <span className="text-[10px] font-mono-num opacity-70">{meta.roman}</span>
          <span className="text-xs sm:text-sm font-bold leading-tight mt-0.5">{meta.nameZh}</span>
          <span className="text-[9px] opacity-65 leading-tight mt-0.5 break-words max-w-full">
            {meta.nameEn}
          </span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={`${meta.nameZh} ${meta.nameEn}`}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`divination-card-img block w-full h-full object-contain transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            transform: reversed ? 'rotate(180deg)' : undefined,
            transformOrigin: 'center center',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        />
      )}
    </div>
  );
};

export const TarotCardBack: React.FC<TarotCardBackProps> = ({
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
        background: '#162542',
        boxShadow: 'inset 0 0 0 1px rgba(245, 215, 142, 0.28)',
      }}
      role="img"
      aria-label="1909 韦特塔罗牌背"
    >
      {failed ? (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background:
              'repeating-linear-gradient(45deg, rgba(245,215,142,0.1) 0 4px, transparent 4px 10px), #162542',
          }}
        >
          <span
            className="w-6 h-6 rounded-full border"
            style={{ borderColor: 'rgba(245,215,142,0.55)' }}
          />
        </div>
      ) : (
        <img
          ref={imgRef}
          src={TAROT_CARD_BACK_URL}
          alt="塔罗牌背"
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
