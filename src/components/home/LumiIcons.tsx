import React from 'react';

interface IconProps {
  className?: string;
}

/** Hand-drawn Kawaii Outlined Pastel Icon Set matching LumiBooth reference 1:1 */

export const LumiCameraIcon: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="camBody" x1="8" y1="16" x2="46" y2="44" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFD2EA" />
        <stop offset="1" stopColor="#F88CC2" />
      </linearGradient>
    </defs>
    {/* Top shutter button & viewfinder bump */}
    <rect x="12" y="13" width="7" height="5" rx="2.5" fill="#F9A6D0" stroke="#6B3468" strokeWidth="2.2" />
    <path
      d="M19 16L22 11.5C22.7 10.6 23.7 10 24.8 10H31.2C32.3 10 33.3 10.6 34 11.5L37 16"
      fill="#FFC5E3"
      stroke="#6B3468"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Camera body */}
    <rect x="7" y="16" width="42" height="29" rx="9" fill="url(#camBody)" stroke="#6B3468" strokeWidth="2.4" />
    {/* Glossy top highlight */}
    <path d="M13 20.5H20" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
    {/* Lens outer & inner */}
    <circle cx="28" cy="30.5" r="9.2" fill="#FFF7FB" stroke="#6B3468" strokeWidth="2.3" />
    <circle cx="28" cy="30.5" r="5.6" fill="#C49BFF" stroke="#6B3468" strokeWidth="2" />
    <circle cx="28" cy="30.5" r="2.6" fill="#6B3468" />
    <circle cx="29.8" cy="28.6" r="1.4" fill="#FFFFFF" />
    {/* Flash dot */}
    <circle cx="42" cy="22" r="2.2" fill="#FFF7FB" stroke="#6B3468" strokeWidth="1.6" />
  </svg>
);

export const LumiCameraFlashIcon: React.FC<IconProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 72 60" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="camFlashBody" x1="8" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFD2EA" />
        <stop offset="1" stopColor="#F684BD" />
      </linearGradient>
    </defs>
    {/* Coral-orange flash rays on the right */}
    <path d="M56 16L62 11" stroke="#F47A58" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M58 24H66" stroke="#F47A58" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M57 32L64 36" stroke="#F47A58" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M54 39L59 44" stroke="#F9A26C" strokeWidth="2.4" strokeLinecap="round" />
    {/* Camera */}
    <rect x="11" y="14" width="7" height="5" rx="2.5" fill="#F9A6D0" stroke="#6B3468" strokeWidth="2.2" />
    <path
      d="M18 17L21 12.2C21.7 11.3 22.7 10.7 23.8 10.7H31.2C32.3 10.7 33.3 11.3 34 12.2L37 17"
      fill="#FFC5E3"
      stroke="#6B3468"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <rect x="6" y="17" width="43" height="30" rx="9.5" fill="url(#camFlashBody)" stroke="#6B3468" strokeWidth="2.4" />
    <path d="M12 21.5H19" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
    <circle cx="27.5" cy="32" r="9.4" fill="#FFF7FB" stroke="#6B3468" strokeWidth="2.3" />
    <circle cx="27.5" cy="32" r="5.6" fill="#C49BFF" stroke="#6B3468" strokeWidth="2" />
    <circle cx="27.5" cy="32" r="2.6" fill="#6B3468" />
    <circle cx="29.4" cy="30" r="1.4" fill="#FFFFFF" />
    <circle cx="42" cy="23" r="2.2" fill="#FFF7FB" stroke="#6B3468" strokeWidth="1.6" />
  </svg>
);

export const LumiStarIcon: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="lumiStarGrad" x1="12" y1="8" x2="44" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF0A8" />
        <stop offset="1" stopColor="#FBB84B" />
      </linearGradient>
    </defs>
    <path
      d="M28 7.5C29.4 7.5 30.6 8.3 31.2 9.6L35.4 18.2L44.9 19.6C47.7 20 48.8 23.4 46.8 25.4L39.9 32.1L41.5 41.6C42 44.4 39.1 46.5 36.6 45.2L28 40.7L19.4 45.2C16.9 46.5 14 44.4 14.5 41.6L16.1 32.1L9.2 25.4C7.2 23.4 8.3 20 11.1 19.6L20.6 18.2L24.8 9.6C25.4 8.3 26.6 7.5 28 7.5Z"
      fill="url(#lumiStarGrad)"
      stroke="#C47D2B"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M23.5 18L27.5 12.2" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
  </svg>
);

export const LumiLightningIcon: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="lumiBoltGrad" x1="16" y1="8" x2="40" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFC2E2" />
        <stop offset="1" stopColor="#F168AD" />
      </linearGradient>
    </defs>
    <path
      d="M31.5 7.5L14 30.5H26.5L23.5 48.5L42 25.5H29.5L31.5 7.5Z"
      fill="url(#lumiBoltGrad)"
      stroke="#6B3468"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M28.2 14.5L20 26.2" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
  </svg>
);

export const LumiHeadsetIcon: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 56 56" fill="none" className={className} aria-hidden="true">
    {/* Headband */}
    <path d="M13 28V24C13 15.7 19.7 9 28 9C36.3 9 43 15.7 43 24V28" stroke="#EC65A9" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M13 28V24C13 15.7 19.7 9 28 9C36.3 9 43 15.7 43 24V28" stroke="#6B3468" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    {/* Ear cups */}
    <rect x="8" y="24" width="8.5" height="14" rx="4.2" fill="#FFA8D4" stroke="#6B3468" strokeWidth="2.2" />
    <rect x="39.5" y="24" width="8.5" height="14" rx="4.2" fill="#FFA8D4" stroke="#6B3468" strokeWidth="2.2" />
    {/* Cute smiling face */}
    <circle cx="28" cy="29.5" r="10.5" fill="#FFF7FB" stroke="#F49AC2" strokeWidth="2" />
    <circle cx="24" cy="28.5" r="1.7" fill="#431C5D" />
    <circle cx="32" cy="28.5" r="1.7" fill="#431C5D" />
    <circle cx="21.2" cy="31.2" r="2.2" fill="#FFAED5" opacity="0.8" />
    <circle cx="34.8" cy="31.2" r="2.2" fill="#FFAED5" opacity="0.8" />
    <path d="M25.2 32.5C26.4 33.8 29.6 33.8 30.8 32.5" stroke="#EC65A9" strokeWidth="2" strokeLinecap="round" />
    {/* Mic boom */}
    <path d="M43.5 36.5C43.5 41.5 39 44.5 32.5 44.5H29.5" stroke="#6B3468" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="28.5" cy="44.5" r="2.6" fill="#F46CB0" stroke="#6B3468" strokeWidth="1.8" />
  </svg>
);

export const LumiCalendarIcon: React.FC<IconProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 64 60" fill="none" className={className} aria-hidden="true">
    {/* Calendar body */}
    <rect x="8" y="13" width="38" height="35" rx="8" fill="#FFF7FB" stroke="#6B3468" strokeWidth="2.4" />
    <path
      d="M8 21C8 16.6 11.6 13 16 13H38C42.4 13 46 16.6 46 21V24H8V21Z"
      fill="#FFA8D4"
      stroke="#6B3468"
      strokeWidth="2.3"
    />
    {/* Binding rings */}
    <rect x="16" y="7" width="4.5" height="10" rx="2.2" fill="#FFF7FB" stroke="#6B3468" strokeWidth="2.1" />
    <rect x="33.5" y="7" width="4.5" height="10" rx="2.2" fill="#FFF7FB" stroke="#6B3468" strokeWidth="2.1" />
    {/* Calendar grid cells */}
    <rect x="14" y="29" width="6" height="5" rx="1.6" fill="#FAD4E8" />
    <rect x="23" y="29" width="6" height="5" rx="1.6" fill="#F8A3CE" />
    <rect x="32" y="29" width="6" height="5" rx="1.6" fill="#E3D4FF" />
    <rect x="14" y="37" width="6" height="5" rx="1.6" fill="#E3D4FF" />
    <rect x="23" y="37" width="6" height="5" rx="1.6" fill="#FAD4E8" />
    {/* Overlapping cute clock badge at bottom-right */}
    <circle cx="46" cy="41" r="11.5" fill="#F4ECFF" stroke="#6B3468" strokeWidth="2.4" />
    <circle cx="46" cy="41" r="8.2" fill="#FFFFFF" />
    <path d="M46 36.2V41L49.5 43" stroke="#6B3468" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const LumiImagesIcon: React.FC<IconProps> = ({ className = 'w-16 h-16' }) => (
  <svg viewBox="0 0 68 58" fill="none" className={className} aria-hidden="true">
    {/* Back-left tilted photo */}
    <g transform="rotate(-10 18 30)">
      <rect x="6" y="13" width="28" height="28" rx="5" fill="#FFFFFF" stroke="#8C6AB8" strokeWidth="2.2" />
      <rect x="9.5" y="16.5" width="21" height="18" rx="3" fill="#DCCBFA" />
    </g>
    {/* Back-right tilted photo */}
    <g transform="rotate(10 48 30)">
      <rect x="34" y="14" width="28" height="28" rx="5" fill="#FFFFFF" stroke="#EC65A9" strokeWidth="2.2" />
      <rect x="37.5" y="17.5" width="21" height="18" rx="3" fill="#FFD4EA" />
    </g>
    {/* Front center photo */}
    <rect x="18" y="12" width="32" height="32" rx="6" fill="#FFFFFF" stroke="#6B3468" strokeWidth="2.4" />
    <rect x="21.5" y="15.5" width="25" height="21" rx="3.5" fill="#B9A6F8" />
    <circle cx="38.5" cy="21.5" r="3.2" fill="#FFE699" />
    <path
      d="M21.5 34.5L29 25.5L35 31L39.5 27L46.5 34.5V36.5H21.5V34.5Z"
      fill="#F47CB5"
    />
  </svg>
);

export const LumiUsersIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <circle cx="16.5" cy="14.5" r="5.5" fill="#F9B8D6" stroke="#EC65A9" strokeWidth="2" />
    <path d="M7.5 30.5C7.5 25.8 11.5 22.5 16.5 22.5C21.5 22.5 25.5 25.8 25.5 30.5" fill="#FCE0EE" stroke="#EC65A9" strokeWidth="2" strokeLinecap="round" />
    <circle cx="27" cy="16.5" r="4" fill="#DCCBFA" stroke="#A682E8" strokeWidth="1.8" />
    <path d="M25.5 23.5C29.2 23.8 32.5 26.2 32.5 30" stroke="#A682E8" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const LumiHeartIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="lumiHeartGrad" x1="8" y1="10" x2="32" y2="33" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FBBCD9" />
        <stop offset="1" stopColor="#EC65A9" />
      </linearGradient>
    </defs>
    <path
      d="M20 33C20 33 7.5 25.2 7.5 15.8C7.5 11.6 10.7 8.5 14.7 8.5C17.2 8.5 19.1 9.8 20 11.6C20.9 9.8 22.8 8.5 25.3 8.5C29.3 8.5 32.5 11.6 32.5 15.8C32.5 25.2 20 33 20 33Z"
      fill="url(#lumiHeartGrad)"
      stroke="#D94D93"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);
