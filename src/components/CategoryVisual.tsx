import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface CategoryVisualProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

function StudioSvgArtwork({ kind }: { kind: string }) {
  if (kind === 'svg:tablet-stand') {
    return (
      <svg viewBox="0 0 240 180" className="w-full h-full p-5" fill="none" aria-hidden="true">
        <rect x="20" y="138" width="200" height="10" rx="5" fill="#D4D4D8" />
        <path d="M90 138L112 78H128L150 138H90Z" fill="#52525B" />
        <rect x="64" y="24" width="112" height="78" rx="10" fill="#171717" stroke="#3F3F46" strokeWidth="3" />
        <rect x="72" y="32" width="96" height="62" rx="4" fill="#F4F4F5" />
        <rect x="108" y="88" width="24" height="3" rx="1.5" fill="#C81020" />
      </svg>
    );
  }
  if (kind === 'svg:wall-holder') {
    return (
      <svg viewBox="0 0 240 180" className="w-full h-full p-5" fill="none" aria-hidden="true">
        <rect x="44" y="26" width="152" height="128" rx="12" fill="#F4F4F5" stroke="#E4E4E7" strokeWidth="2" />
        <rect x="80" y="54" width="80" height="84" rx="10" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />
        <rect x="92" y="34" width="56" height="86" rx="8" fill="#171717" />
        <rect x="98" y="42" width="44" height="70" rx="4" fill="#E4E4E7" />
        <rect x="110" y="128" width="20" height="10" rx="2" fill="#C81020" />
        <path d="M120 138V154" stroke="#71717A" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 180" className="w-full h-full p-5" fill="none" aria-hidden="true">
      <circle cx="90" cy="88" r="42" fill="#171717" />
      <circle cx="90" cy="88" r="24" fill="#F5F5F5" stroke="#C81020" strokeWidth="3" />
      <rect x="136" y="44" width="60" height="88" rx="14" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />
      <circle cx="154" cy="66" r="9" fill="#171717" />
      <circle cx="178" cy="66" r="9" fill="#171717" />
      <circle cx="154" cy="92" r="9" fill="#C81020" />
    </svg>
  );
}

export const ProductMedia: React.FC<CategoryVisualProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && src.startsWith('svg:')) {
    return (
      <div className="w-full h-full bg-[#F5F5F5] flex items-center justify-center">
        <StudioSvgArtwork kind={src} />
      </div>
    );
  }

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#F5F5F5] to-[#EAEAEA] flex flex-col items-center justify-center p-4 text-center">
        <Package className="w-8 h-8 text-[#777777] mb-2" />
        {fallbackLabel && (
          <span className="text-xs font-medium text-[#777777] line-clamp-2">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
