import React from 'react';

export function BrandLogo({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#4F46E5" />
      <path
        d="M11 18C11 14.134 14.134 11 18 11C20.415 11 22.544 12.223 23.802 14.084"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M25 18C25 21.866 21.866 25 18 25C15.585 25 13.456 23.777 12.198 21.916"
        stroke="#C7D2FE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="3" fill="white" />
    </svg>
  );
}

/**
 * Generates clean inline SVG data URIs for realistic item preview cards
 * so seed data renders crisp thumbnails offline without broken external URLs.
 */
export function makeItemIllustration(label, accent = '#4F46E5', bg = '#EEF2FF') {
  const safe = String(label || 'Item').replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 22);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
    <rect width="480" height="320" fill="${bg}"/>
    <rect x="28" y="28" width="424" height="264" rx="18" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <circle cx="240" cy="132" r="44" fill="${bg}" stroke="${accent}" stroke-width="2.5"/>
    <path d="M225 132h30M240 117v30" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
    <text x="240" y="214" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="18" font-weight="600" fill="#0F172A">${safe}</text>
    <text x="240" y="240" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="12" fill="#64748B">CampusConnect Verification Photo</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
