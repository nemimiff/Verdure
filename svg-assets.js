'use strict';

/********************************************************************
- STATIC SVG ASSETS (LUCIDE ICON PATHS & BOTANICAL ILLUSTRATIONS)
 ********************************************************************/
const BRAND_LOGO_SVG = `<svg viewBox="0 0 24 24" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 20.5h16" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M12 20.5v-8" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M12 14.5c-4.5 0-7.2-2.8-7.2-6.8 4.2 0 7.2 2.4 7.2 6.8Z" fill="#588157" fill-opacity="0.22" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 11.5c3.8 0 7.2-2.2 7.2-6.2-3.8 0-7.2 2-7.2 6.2Z" fill="#588157" fill-opacity="0.22" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const ICON_PATHS = {
  'sprout': '<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/>',
  'plant-plus': '<path d="M12 10V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M3 9a5 5 0 0 1 7.5 4A5 5 0 0 1 3 9Z" fill="currentColor" fill-opacity="0.18"/><path d="M18 15v6"/><path d="M15 18h6"/>',
  'layers': '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  'upload': '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  'droplets': '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
  'flask-conical': '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
  'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'droplet': '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  'arrow-up-down': '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  'leaf': '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20"/><path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>',
  'pencil': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'shovel': '<path d="M21.56 4.56a1.5 1.5 0 0 1 0 2.122l-.47.47a3 3 0 0 1-4.212-.03 3 3 0 0 1 0-4.243l.44-.44a1.5 1.5 0 0 1 2.121 0z"/><path d="M3 22a1 1 0 0 1-1-1v-3.586a1 1 0 0 1 .293-.707l3.355-3.355a1.205 1.205 0 0 1 1.704 0l3.296 3.296a1.205 1.205 0 0 1 0 1.704l-3.355 3.355a1 1 0 0 1-.707.293z"/><path d="m9 15 7.879-7.878"/>',
  'sliders-horizontal': '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
  'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  'timer': '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  'store': '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
  'japanese-yen': '<path d="M12 9.5V21"/><path d="m6 3 6 6.5L18 3"/><path d="M6 15h12"/><path d="M6 11h12"/>',
  'calendar': '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
  'sparkles': '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  'ai-sparkle': '<path d="M9.2 3.7a.85.85 0 0 1 1.6 0l.85 4a2 2 0 0 0 1.55 1.55l4 .85a.85.85 0 0 1 0 1.6l-4 .85a2 2 0 0 0-1.55 1.55l-.85 4a.85.85 0 0 1-1.6 0l-.85-4a2 2 0 0 0-1.55-1.55l-4-.85a.85.85 0 0 1 0-1.6l4-.85a2 2 0 0 0 1.55-1.55Z"/><path d="M18.5 16v5"/><path d="M16 18.5h5"/>',
  'camera': '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  'check': '<path d="M20 6 9 17l-5-5"/>',
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  'images': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
  'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  'square-pen': '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
  'file-check': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  'bar-chart-3': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'cloud-drizzle': '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 19v1"/><path d="M8 14v1"/><path d="M16 19v1"/><path d="M16 14v1"/><path d="M12 21v1"/><path d="M12 16v1"/>',
  'wind': '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
  'thermometer': '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>'
};

const BOTANICAL_SVGS = {
  agave: {
    label: 'アガベ・多肉',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 42C16.5 42 10.5 37.5 10 31C16.5 31 22.5 35 27 42Z" fill="#C5D5CA" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M38 42C47.5 42 53.5 37.5 54 31C47.5 31 41.5 35 37 42Z" fill="#C5D5CA" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M30 42C20.5 41 15 33 14.5 22C22 24.5 27.5 31.5 29 42Z" fill="#A3C4A8" fill-opacity="0.82" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 42C43.5 41 49 33 49.5 22C42 24.5 36.5 31.5 35 42Z" fill="#A3C4A8" fill-opacity="0.82" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 13C26.5 22 25 32.5 27 42H37C39 32.5 37.5 22 32 13Z" fill="#88AE8B" fill-opacity="0.85" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 42H44L41.4 53.6A1.8 1.8 0 0 1 39.65 55H24.35A1.8 1.8 0 0 1 22.6 53.6L20 42Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  monstera: {
    label: 'モンステラ・アロイド',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 43V19" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M32 10.5C22.5 10.5 15.5 16 14 23.5L22 25L14.5 28.5C14.8 32 16 34.5 17.5 36.2L24 33.5L19.5 38.8C23 40.8 28 41 32 40C36 41 41 40.8 44.5 38.8L40 33.5L46.5 36.2C48 34.5 49.2 32 49.5 28.5L42 25L50 23.5C48.5 16 41.5 10.5 32 10.5Z" fill="#A3C4A8" fill-opacity="0.65" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 24L25.5 20.5M32 30.5L38.5 27.5" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M21 43H43L40.4 53.6A1.8 1.8 0 0 1 38.65 55H25.35A1.8 1.8 0 0 1 23.6 53.6L21 43Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  caudex: {
    label: '塊根・コーデックス',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 43C18.5 38 19.5 28.5 26 25.5C27.5 21 31 19 34 21.5C40 23.5 45 30.5 42 43H22Z" fill="#EBC7B7" fill-opacity="0.7" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M29 21.5C27.5 17 24.5 15 21 15" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M34 21.5C35.5 16.5 39 14.5 43 15" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 20.5V15.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="17.5" cy="14.5" rx="4.2" ry="2.8" transform="rotate(-18 17.5 14.5)" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <ellipse cx="46.5" cy="14.5" rx="4.2" ry="2.8" transform="rotate(18 46.5 14.5)" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <ellipse cx="32" cy="12" rx="3.8" ry="2.6" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <path d="M20 43H44L41.4 53.6A1.8 1.8 0 0 1 39.65 55H24.35A1.8 1.8 0 0 1 22.6 53.6L20 43Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  hanging: {
    label: 'ハンギング・シダ',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 8L22.5 25M32 8L41.5 25" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M20 25H44L41.4 34.6A1.6 1.6 0 0 1 39.85 35.8H24.15A1.6 1.6 0 0 1 22.6 34.6L20 25Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M25 36C21 41.5 17.5 47.5 16.5 54.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 36V56" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M39 36C43 41.5 46.5 47.5 47.5 54.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="22.5" cy="39.5" r="2.7" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="19" cy="46" r="2.9" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="16.5" cy="53" r="2.5" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="41.5" r="2.8" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="49" r="3" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="55.5" r="2.3" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="41.5" cy="39.5" r="2.7" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="45" cy="46" r="2.9" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="47.5" cy="53" r="2.5" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
    </svg>`
  },
  tree: {
    label: 'フィカス・枝物',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 43V21.5C32 18 34 16 36.8 15" stroke="#2F3E46" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M32 22.5C31.5 20 30.5 18.5 29 17" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 32.5C29 29.5 27 28 24.5 26.5" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 33.5C34.5 31.5 36.5 30 38.5 29" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="19.5" cy="24.5" rx="6" ry="3.8" transform="rotate(-20 19.5 24.5)" fill="#A3C4A8" fill-opacity="0.75" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="42.5" cy="14" rx="6" ry="3.8" transform="rotate(15 42.5 14)" fill="#88AE8B" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="44.5" cy="27.5" rx="6" ry="3.8" transform="rotate(-15 44.5 27.5)" fill="#A3C4A8" fill-opacity="0.75" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="24.5" cy="14" rx="5.5" ry="3.6" transform="rotate(24 24.5 14)" fill="#88AE8B" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.5"/>
      <path d="M21 43H43L40.4 53.6A1.8 1.8 0 0 1 38.65 55H25.35A1.8 1.8 0 0 1 23.6 53.6L21 43Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  conophytum: {
    label: 'コノフィツム',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cono-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#C7DAC8" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#88AE8B" stop-opacity="0.9"/>
        </linearGradient>
      </defs>
      <path d="M23.5 37C21 27.5 22 20 27 20C30 20 32 23 32 25.5C32 23 34 20 37 20C42 20 43 27.5 40.5 37Z" fill="url(#cono-grad)" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 25.5V28" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M19 36H45L41.8 53.5A1.8 1.8 0 0 1 40 55H24A1.8 1.8 0 0 1 22.2 53.5L19 36Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  echeveria: {
    label: 'エケベリア系',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="eke-leaf-grad1" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#EAA1A7" stop-opacity="1"/><stop offset="18%" stop-color="#EAA1A7" stop-opacity="0.92"/><stop offset="23%" stop-color="#88AE8B" stop-opacity="1"/>
        </linearGradient>
        <linearGradient id="eke-leaf-grad2" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#EAA1A7" stop-opacity="1"/><stop offset="22%" stop-color="#EAA1A7" stop-opacity="0.92"/><stop offset="27%" stop-color="#9BB89D" stop-opacity="1"/>
        </linearGradient>
        <linearGradient id="eke-leaf-grad3" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#EAA1A7" stop-opacity="1"/><stop offset="28%" stop-color="#EAA1A7" stop-opacity="0.92"/><stop offset="33%" stop-color="#B5CEB6" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <g transform="translate(8.32, 8.32) scale(0.74)">
        <g fill="url(#eke-leaf-grad1)" stroke="#3A5A40" stroke-width="2.1" stroke-linejoin="round">
          <path d="M 32 38 C 12 34 16 6 32 2 C 48 6 52 34 32 38 Z" transform="rotate(0 32 32)"/>
          <path d="M 32 38 C 12 34 16 6 32 2 C 48 6 52 34 32 38 Z" transform="rotate(72 32 32)"/>
          <path d="M 32 38 C 12 34 16 6 32 2 C 48 6 52 34 32 38 Z" transform="rotate(144 32 32)"/>
          <path d="M 32 38 C 12 34 16 6 32 2 C 48 6 52 34 32 38 Z" transform="rotate(216 32 32)"/>
          <path d="M 32 38 C 12 34 16 6 32 2 C 48 6 52 34 32 38 Z" transform="rotate(288 32 32)"/>
        </g>
        <g fill="url(#eke-leaf-grad2)" stroke="#3A5A40" stroke-width="2.1" stroke-linejoin="round">
          <path d="M 32 36 C 16 32 19 11 32 7 C 45 11 48 32 32 36 Z" transform="rotate(36 32 32)"/>
          <path d="M 32 36 C 16 32 19 11 32 7 C 45 11 48 32 32 36 Z" transform="rotate(108 32 32)"/>
          <path d="M 32 36 C 16 32 19 11 32 7 C 45 11 48 32 32 36 Z" transform="rotate(180 32 32)"/>
          <path d="M 32 36 C 16 32 19 11 32 7 C 45 11 48 32 32 36 Z" transform="rotate(252 32 32)"/>
          <path d="M 32 36 C 16 32 19 11 32 7 C 45 11 48 32 32 36 Z" transform="rotate(324 32 32)"/>
        </g>
        <g fill="url(#eke-leaf-grad3)" stroke="#3A5A40" stroke-width="2.1" stroke-linejoin="round">
          <path d="M 32 34 C 21 31 23 16 32 12 C 41 16 43 31 32 34 Z" transform="rotate(15 32 32)"/>
          <path d="M 32 34 C 21 31 23 16 32 12 C 41 16 43 31 32 34 Z" transform="rotate(87 32 32)"/>
          <path d="M 32 34 C 21 31 23 16 32 12 C 41 16 43 31 32 34 Z" transform="rotate(159 32 32)"/>
          <path d="M 32 34 C 21 31 23 16 32 12 C 41 16 43 31 32 34 Z" transform="rotate(231 32 32)"/>
          <path d="M 32 34 C 21 31 23 16 32 12 C 41 16 43 31 32 34 Z" transform="rotate(303 32 32)"/>
        </g>
      </g>
    </svg>`
  },
  haworthia: {
    label: 'ハオルチア',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="haworthia-window" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ECF2ED" stop-opacity="0.98"/>
          <stop offset="32%" stop-color="#E3EAE5" stop-opacity="0.95"/>
          <stop offset="36%" stop-color="#88AE8B" stop-opacity="1"/>
          <stop offset="100%" stop-color="#6F9572" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <path d="M20.5 36.5C15 33.5 16 26.5 19.5 26.5C23 26.5 25 30.5 26 36.5Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M43.5 36.5C49 33.5 48 26.5 44.5 26.5C41 26.5 39 30.5 38 36.5Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M24 36.5C20 28.5 20.5 23 24.5 23C28.5 23 29 28.5 30 36.5Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M40 36.5C44 28.5 43.5 23 39.5 23C35.5 23 35 28.5 34 36.5Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M27.5 36.5C28.5 25.5 28 20 32 20C36 20 35.5 25.5 36.5 36.5Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M19 36H45L41.8 53.5A1.8 1.8 0 0 1 40 55H24A1.8 1.8 0 0 1 22.2 53.5L19 36Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  cactus: {
    label: 'サボテン・ユーフォルビア',
    svg: `<svg viewBox="0 0 64 64" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 33H20.5C16.5 33 14.5 30.5 14.5 26.5V22.5C14.5 20.5 16 19 18 19C20 19 21.5 20.5 21.5 22.5V26.5H26" fill="#A3C4A8" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M38 29H43.5C47.5 29 49.5 26.5 49.5 22.5V18.5C49.5 16.5 48 15 46 15C44 15 42.5 16.5 42.5 18.5V22.5H38" fill="#A3C4A8" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M26 43V19A6 6 0 0 1 38 19V43Z" fill="#88AE8B" fill-opacity="0.75" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 18V40" stroke="#3A5A40" stroke-width="1.3" stroke-opacity="0.45" stroke-linecap="round"/>
      <circle cx="32" cy="11.2" r="2.6" fill="#EAA1A7" stroke="#3A5A40" stroke-width="1.2"/>
      <path d="M21 43H43L40.4 53.6A1.8 1.8 0 0 1 38.65 55H25.35A1.8 1.8 0 0 1 23.6 53.6L21 43Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  }
};

const LOG_TAG_SVGS = {
  growth: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.5 25h15l-2 9a1.5 1.5 0 0 1-1.46 1.2h-8.08A1.5 1.5 0 0 1 14.5 34l-2-9Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M20 25V12.5" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20 19c-6 0-9.2-3.4-9.2-8.2 5.2 0 9.2 3 9.2 8.2Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M20 16c5.2 0 8.5-3 8.5-7.6-4.8 0-8.5 2.6-8.5 7.6Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M32 5l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1L32 5Z" fill="#D97757"/>
  </svg>`,
  repot: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 22h16l-2 11.5a1.5 1.5 0 0 1-1.48 1.25h-9.04A1.5 1.5 0 0 1 11 33.5L9 22Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="7.5" y="19" width="19" height="3" rx="1.2" fill="#D97757" fill-opacity="0.2" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M12 19c1-3 3-4.5 5-4.5s4 1.5 5 4.5" fill="#D97757" fill-opacity="0.28" stroke="#2F3E46" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M29.5 12.5l4-4a1.8 1.8 0 0 0-2.55-2.55l-4 4" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M24 10l5.8 5.8-3.8 3.8a3.2 3.2 0 0 1-4.53 0l-1.27-1.27a3.2 3.2 0 0 1 0-4.53L24 10Z" fill="#588157" fill-opacity="0.24" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
  </svg>`,
  cut: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.5 34V10.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M12.5 16c-4.6 0-7-2.6-7-6.5 4.2 0 7 2.4 7 6.5Z" fill="#588157" fill-opacity="0.24" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M8 23h9" stroke="#D97757" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.5 2.5"/>
    <circle cx="30.5" cy="13" r="3.6" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.35"/>
    <circle cx="30.5" cy="27" r="3.6" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.35"/>
    <path d="M27.4 15L17.5 22.8M27.4 25L17.5 17.2" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,
  rooting: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M14.5 15h11l1.8 4.8V33a2.5 2.5 0 0 1-2.5 2.5h-9.6a2.5 2.5 0 0 1-2.5-2.5V19.8L14.5 15Z" fill="#E0F2FE" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M13.8 24h12.4V33a1.6 1.6 0 0 1-1.6 1.6h-9.2a1.6 1.6 0 0 1-1.6-1.6V24Z" fill="#BAE6FD" fill-opacity="0.75"/>
    <path d="M20 25V9.5" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20 13c-4.8 0-7.2-2.6-7.2-6.4 4 0 7.2 2.2 7.2 6.4Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20 12c4.4 0 6.8-2.4 6.8-5.8-3.8 0-6.8 2-6.8 5.8Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20 25c-1.8 2.2-3.2 4-3.6 6.2M20 25c.2 2.5 0 4.8-.4 6.8M20 25c1.8 2 3.2 3.8 3.6 6" stroke="#3A5A40" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`,
  check: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <circle cx="17.5" cy="17.5" r="10.5" fill="#F2F5F3" stroke="#2F3E46" stroke-width="1.45"/>
    <path d="M25.2 25.2L34 34" stroke="#2F3E46" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M17.5 11.5v5M17.5 16.5c-2.5 1.4-4 3.4-4.4 6M17.5 16.5c.2 2.2 0 4.4-.4 6.4M17.5 16.5c2.4 1.4 3.8 3.2 4.2 5.8" stroke="#3A5A40" stroke-width="1.25" stroke-linecap="round"/>
    <circle cx="30" cy="10" r="4.8" fill="#E3EAE5" stroke="#3A5A40" stroke-width="1.3"/>
    <path d="M27.8 10l1.5 1.5 3-3" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  move: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 5.5a9.2 9.2 0 0 1 9.2 9.2c0 6.6-9.2 16.3-9.2 16.3S10.8 21.3 10.8 14.7A9.2 9.2 0 0 1 20 5.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M20 19.5v-6" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M20 15.8c-3 0-4.6-1.7-4.6-4.2 2.6 0 4.6 1.5 4.6 4.2Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M20 14.6c2.8 0 4.4-1.5 4.4-3.8-2.4 0-4.4 1.4-4.4 3.8Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.5 34.5h21" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 3"/>
  </svg>`,
  status: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 33.5S7.5 25.4 7.5 15.8a7 7 0 0 1 12.5-4.3A7 7 0 0 1 32.5 15.8C32.5 25.4 20 33.5 20 33.5Z" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12.5 19.5h3.5l2-4.5 3.2 8 2-3.5h4.3" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  material: `<svg viewBox="0 0 40 40" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M15.5 7.5h9v5.2l5.8 13.5A4.8 4.8 0 0 1 25.9 33H14.1a4.8 4.8 0 0 1-4.4-6.8l5.8-13.5V7.5Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M13.5 7.5h13" stroke="#2F3E46" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M12.2 22.5h15.6l2.1 4.8a3.2 3.2 0 0 1-2.95 4.5H13.05a3.2 3.2 0 0 1-2.95-4.5l2.1-4.8Z" fill="#588157" fill-opacity="0.28"/>
    <circle cx="17.8" cy="27" r="1.4" fill="#3A5A40"/>
    <circle cx="22.8" cy="28.5" r="1.1" fill="#3A5A40"/>
    <circle cx="21.2" cy="24.5" r="1" fill="#3A5A40"/>
  </svg>`
};
