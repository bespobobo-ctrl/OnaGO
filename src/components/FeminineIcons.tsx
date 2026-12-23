"use client";

export function OnaAiLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="onaAiBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE1EC" />
          <stop offset="100%" stopColor="#E67DA3" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#onaAiBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#F6B8D0" strokeOpacity="0.45" />
      {/* Blooming 4-petal feminine aura star */}
      <path
        d="M20 8.5C21.3 15.2 24.8 18.7 31.5 20C24.8 21.3 21.3 24.8 20 31.5C18.7 24.8 15.2 21.3 8.5 20C15.2 18.7 18.7 15.2 20 8.5Z"
        fill="url(#onaAiBg)"
      />
      <circle cx="28.5" cy="11.5" r="2" fill="#FFE8F1" />
      <circle cx="12" cy="28" r="1.4" fill="#F9BBD3" />
    </svg>
  );
}

export function MotherChildLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="momBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD9CC" />
          <stop offset="100%" stopColor="#E87A90" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#momBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#F8C1B8" strokeOpacity="0.45" />
      {/* Tender heart cradling mother & child dots */}
      <path
        d="M20 30.5C20 30.5 10.5 24.4 10.5 16.8C10.5 13.4 13.1 11 16.1 11C17.9 11 19.3 12 20 13.3C20.7 12 22.1 11 23.9 11C26.9 11 29.5 13.4 29.5 16.8C29.5 24.4 20 30.5 20 30.5Z"
        fill="url(#momBg)"
        fillOpacity="0.32"
        stroke="url(#momBg)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="17.2" cy="17.5" r="2.6" fill="#FFE6E0" />
      <circle cx="23.2" cy="19.5" r="1.9" fill="#FFCBD6" />
      <path
        d="M14.5 23.8C15.8 21.7 19.2 21.6 21.2 23.2C22.4 22.3 24.4 22.5 25.4 24"
        stroke="#FFF0EC"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TrendsLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="trendBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAD6FF" />
          <stop offset="100%" stopColor="#C48BE8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#trendBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#DEC2FA" strokeOpacity="0.45" />
      {/* Chic editorial card + sparkle */}
      <rect
        x="11"
        y="10.5"
        width="18"
        height="19"
        rx="5"
        fill="url(#trendBg)"
        fillOpacity="0.26"
        stroke="url(#trendBg)"
        strokeWidth="1.7"
      />
      <path d="M15 16.5H25" stroke="#F7ECFF" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15 20.5H22" stroke="#E8CEFF" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15 24.5H19.5" stroke="#D9B3FA" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="25.5" cy="24.2" r="2.2" fill="#F8EBFF" />
    </svg>
  );
}

export function DietologLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="dietBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C9F5E3" />
          <stop offset="100%" stopColor="#5EC49E" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#dietBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#A6EBD0" strokeOpacity="0.45" />
      {/* Botanical twin leaves + dew drop */}
      <path
        d="M28.5 11.5C20.5 11.5 13.5 16.2 12.2 24.8C12 26.1 13 27.2 14.3 27C22.8 25.8 28.5 19.5 28.5 11.5Z"
        fill="url(#dietBg)"
        fillOpacity="0.34"
        stroke="url(#dietBg)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 28.5C14.8 24.5 19.2 20.4 24.5 16.2"
        stroke="#E6FFF4"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="15" cy="14" r="2" fill="#D4FAEA" />
    </svg>
  );
}

export function PsixologLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="psiBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBD5F5" />
          <stop offset="100%" stopColor="#D672C9" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#psiBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#F4B6EB" strokeOpacity="0.45" />
      {/* Serene blooming lotus flower (emotional balance) */}
      <path
        d="M20 10.5C22.8 14.5 23.6 19.2 20 26.5C16.4 19.2 17.2 14.5 20 10.5Z"
        fill="url(#psiBg)"
      />
      <path
        d="M12.5 16.5C16 17.5 18.2 21 19.5 26.5C14.2 25.2 11.8 21.4 12.5 16.5Z"
        fill="url(#psiBg)"
        fillOpacity="0.65"
      />
      <path
        d="M27.5 16.5C24 17.5 21.8 21 20.5 26.5C25.8 25.2 28.2 21.4 27.5 16.5Z"
        fill="url(#psiBg)"
        fillOpacity="0.65"
      />
      <path
        d="M14.5 28.5H25.5"
        stroke="#FDE6FA"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

export function MuolajaLogo() {
  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="muoBg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D4F0FF" />
          <stop offset="100%" stopColor="#77B8E8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="14" fill="url(#muoBg)" fillOpacity="0.22" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="13.5" stroke="#B5E1FC" strokeOpacity="0.45" />
      {/* Gentle caring shield-heart with soft wellness plus */}
      <path
        d="M20 30C20 30 11.2 24.5 11.2 17.2C11.2 13.8 13.7 11.5 16.6 11.5C18.2 11.5 19.4 12.3 20 13.4C20.6 12.3 21.8 11.5 23.4 11.5C26.3 11.5 28.8 13.8 28.8 17.2C28.8 24.5 20 30 20 30Z"
        fill="url(#muoBg)"
        fillOpacity="0.3"
        stroke="url(#muoBg)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M20 16.5V23.5M16.5 20H23.5" stroke="#EFF9FF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
