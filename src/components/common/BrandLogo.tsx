import React, { useId, useState } from 'react';
import { useSettingsStore } from '../../stores/useSettingsStore';

interface BrandLogoProps {
  className?: string;
  alt?: string;
  ignoreCustomUrl?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = 'w-10 h-10',
  alt = 'Pharmacy Brand Logo',
  ignoreCustomUrl = false
}) => {
  const uid = useId().replace(/:/g, '');
  const leftClipId = `brand-left-${uid}`;
  const rightClipId = `brand-right-${uid}`;
  const customLogoUrl = useSettingsStore((state) => state.settings?.PHARMACY_LOGO_URL);
  const [imgError, setImgError] = useState(false);

  if (!ignoreCustomUrl && customLogoUrl && customLogoUrl.trim() && !imgError) {
    return (
      <img
        src={customLogoUrl.trim()}
        alt={alt}
        onError={() => setImgError(true)}
        className={`object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label={alt}
      className={className}
    >
      <defs>
        <clipPath id={leftClipId}>
          <rect x="0" y="0" width="48.2" height="100" />
        </clipPath>
        <clipPath id={rightClipId}>
          <rect x="51.8" y="0" width="48.2" height="100" />
        </clipPath>
      </defs>

      <path
        d="M31 11 A8 8 0 0 1 39 3 L61 3 A8 8 0 0 1 69 11 L69 31 L89 31 A8 8 0 0 1 97 39 L97 61 A8 8 0 0 1 89 69 L69 69 L69 89 A8 8 0 0 1 61 97 L39 97 A8 8 0 0 1 31 89 L31 69 L11 69 A8 8 0 0 1 3 61 L3 39 A8 8 0 0 1 11 31 L31 31 Z"
        fill="#0038A8"
        clipPath={`url(#${leftClipId})`}
      />

      <path
        d="M31 11 A8 8 0 0 1 39 3 L61 3 A8 8 0 0 1 69 11 L69 31 L89 31 A8 8 0 0 1 97 39 L97 61 A8 8 0 0 1 89 69 L69 69 L69 89 A8 8 0 0 1 61 97 L39 97 A8 8 0 0 1 31 89 L31 69 L11 69 A8 8 0 0 1 3 61 L3 39 A8 8 0 0 1 11 31 L31 31 Z"
        fill="#00B127"
        clipPath={`url(#${rightClipId})`}
      />

      <rect
        x="19"
        y="36"
        width="62"
        height="28"
        rx="14"
        ry="14"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4.2"
      />

      <rect x="48.2" y="3" width="3.6" height="94" fill="#FFFFFF" />
    </svg>
  );
};

export default BrandLogo;
