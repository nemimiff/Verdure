'use strict';

/********************************************************************
- STATIC SVG ASSETS (LUCIDE ICON PATHS & BOTANICAL ILLUSTRATIONS)
 ********************************************************************/
const BRAND_LOGO_SVG = `<svg viewBox="0 0 112 25" fill="none" class="h-full w-auto block" xmlns="http://www.w3.org/2000/svg">
  <path d="M2.5 9.5 L7 22.5 L11.5 9.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M26.5 9.5 H18.5 V22.5 H26.5 M18.5 16 H25" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M33.5 22.5 V9.5 H38.8 C41.4 9.5 42.8 10.8 42.8 12.9 C42.8 15 41.4 16.3 38.8 16.3 H33.5 M38.2 16.3 L42.8 22.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M50 9.5 H54.4 C58.2 9.5 60.2 12 60.2 16 C60.2 20 58.2 22.5 54.4 22.5 H50 Z" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M72.6 12.2 V6.2" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M72.6 8.6 C68.9 8.4 66.7 6.3 66.9 3.4 C70.0 3.6 72.6 5.6 72.6 8.6 Z" fill="#588157" fill-opacity="0.26" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M72.6 7.0 C76.0 6.8 78.4 4.8 78.2 2.0 C75.1 2.2 72.6 4.2 72.6 7.0 Z" fill="#588157" fill-opacity="0.26" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M67.4 11.4 V17.4 C67.4 20.5 69.5 22.5 72.6 22.5 C75.7 22.5 77.8 20.5 77.8 17.4 V11.4" stroke="#D97757" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M85.2 22.5 V9.5 H90.5 C93.1 9.5 94.5 10.8 94.5 12.9 C94.5 15 93.1 16.3 90.5 16.3 H85.2 M89.9 16.3 L94.5 22.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M109.5 9.5 H101.5 V22.5 H109.5 M101.5 16 H108" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const FAVICON_SVG = `<svg viewBox="9 9 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M32 42V18.5" stroke="#3A5A40" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M32 10C22.5 10 15.5 15.5 14 23L22 24.5L14.5 28C14.8 31.5 16 34 17.5 35.7L24 33L19.5 38.3C23 40.3 28 40.5 32 39.5C36 40.5 41 40.3 44.5 38.3L40 33L46.5 35.7C48 34 49.2 31.5 49.5 28L42 24.5L50 23C48.5 15.5 41.5 10 32 10Z" fill="#A3C4A8" fill-opacity="0.65" stroke="#3A5A40" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 23.5L25.5 20M32 30L38.5 27" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M21 42H43L40.4 52.6A1.8 1.8 0 0 1 38.65 54H25.35A1.8 1.8 0 0 1 23.6 52.6L21 42Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.8" stroke-linejoin="round"/>
</svg>`;

const ICON_PATHS = {
  'sprout': '<path class="ui-icon-fill" stroke="none" d="M14 9V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4Z"/><path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path class="ui-icon-fill" d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/>',
  'plant-plus': '<path class="ui-icon-fill" stroke="none" d="M12 9V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4Z"/><path d="M12 10V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path class="ui-icon-fill" d="M3 9a5 5 0 0 1 7.5 4A5 5 0 0 1 3 9Z"/><path d="M18 15v6"/><path d="M15 18h6"/>',
  'settings': '<path class="ui-icon-fill" stroke="none" fill-rule="evenodd" d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  'droplet-check': '<path class="ui-icon-fill" d="M12 21.5a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 10.6 5 12.5 5 14.5a7 7 0 0 0 7 7z"/><path d="m9.3 14.7 1.8 1.8 3.6-3.8"/>',
  'list-checks': '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  'upload': '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  'droplets': '<path class="ui-icon-fill" stroke="none" d="M12.56 6.1A10.97 10.97 0 0 0 14 2.52c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97Q11.8 12.8 12.56 6.1Z"/><path class="ui-icon-fill" d="M7 15.8c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.25 7 4.8c-.29 1.45-1.14 2.84-2.29 3.76S3 10.6 3 11.75c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.1A10.97 10.97 0 0 0 14 2.52c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
  'flask-conical': '<path class="ui-icon-fill" stroke="none" d="M6.453 15h11.094l2.208 4.04A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96Z"/><path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
  'search': '<circle class="ui-icon-fill" cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'droplet': '<path class="ui-icon-fill" d="M12 21.5a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 10.6 5 12.5 5 14.5a7 7 0 0 0 7 7z"/>',
  'arrow-up-down': '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  'leaf': '<path class="ui-icon-fill" d="M11.5 20.5a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C16.333 6 13.5 6 10.3 6.6A7 7 0 0 0 11.5 20.5"/><path d="M2.5 21.5a5 5 0 0 1 2.911-4.544C8.113 15.712 8.851 15.74 11.5 13.5"/>',
  'pencil': '<path class="ui-icon-fill" d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  'trash-2': '<path class="ui-icon-fill" stroke="none" d="M5 6h14v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'sliders-horizontal': '<path d="M3 5h9"/><circle class="ui-icon-fill" cx="14" cy="5" r="2"/><path d="M16 5h5"/><path d="M3 12h3"/><circle class="ui-icon-fill" cx="8" cy="12" r="2"/><path d="M10 12h11"/><path d="M3 19h11"/><circle class="ui-icon-fill" cx="16" cy="19" r="2"/><path d="M18 19h3"/>',
  'calendar': '<path class="ui-icon-fill" stroke="none" d="M5 3.5h14a2 2 0 0 1 2 2v4H3V5.5a2 2 0 0 1 2-2Z"/><path d="M8 2.5v3"/><path d="M16 2.5v3"/><rect x="3" y="3.5" width="18" height="18" rx="2"/><path d="M3 9.5h18"/><path d="M8 13.5h.01"/><path d="M12 13.5h.01"/><path d="M16 13.5h.01"/><path d="M8 17.5h.01"/><path d="M12 17.5h.01"/><path d="M16 17.5h.01"/>',
  'sparkles': '<path class="ui-icon-fill" d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle class="ui-icon-fill" cx="4" cy="20" r="2"/>',
  'ai-sparkle': '<path class="ui-icon-fill" d="M9.6 3.65a.85.85 0 0 1 1.6 0l.85 4a2 2 0 0 0 1.55 1.55l4 .85a.85.85 0 0 1 0 1.6l-4 .85a2 2 0 0 0-1.55 1.55l-.85 4a.85.85 0 0 1-1.6 0l-.85-4a2 2 0 0 0-1.55-1.55l-4-.85a.85.85 0 0 1 0-1.6l4-.85a2 2 0 0 0 1.55-1.55Z"/><path d="M18.9 15.95v5"/><path d="M16.4 18.45h5"/>',
  'camera': '<path class="ui-icon-fill" stroke="none" fill-rule="evenodd" d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4zM15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/><path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  'check': '<path d="M20 6.5 9 17.5l-5-5"/>',
  'map-pin': '<path class="ui-icon-fill" stroke="none" fill-rule="evenodd" d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  'images': '<path class="ui-icon-fill" stroke="none" d="M6 21l9.086-9.086a2 2 0 0 1 2.828 0L21 15v4a2 2 0 0 1-2 2Z"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle class="ui-icon-fill" cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  'layout-grid': '<rect class="ui-icon-fill" width="7" height="7" x="3" y="3" rx="1.5"/><rect class="ui-icon-fill" width="7" height="7" x="14" y="3" rx="1.5"/><rect class="ui-icon-fill" width="7" height="7" x="14" y="14" rx="1.5"/><rect class="ui-icon-fill" width="7" height="7" x="3" y="14" rx="1.5"/>',
  'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  'square-pen': '<path d="M11.5 3.5H4.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path class="ui-icon-fill" d="M17.875 3.125a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
  'file-check': '<path class="ui-icon-fill" d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'copy': '<rect class="ui-icon-fill" width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  'bar-chart-3': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><rect class="ui-icon-fill" x="6.5" y="13" width="3" height="5" rx="0.8"/><rect class="ui-icon-fill" x="11.5" y="6" width="3" height="12" rx="0.8"/><rect class="ui-icon-fill" x="16.5" y="10" width="3" height="8" rx="0.8"/>',
  'clock': '<circle class="ui-icon-fill" cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'archive': '<rect class="ui-icon-fill" width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  'shopping-bag': '<path class="ui-icon-fill" stroke="none" d="M3 6h18v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  'heart-pulse': '<path class="ui-icon-fill" d="M12 20.6S2.5 14.5 2.5 8.35a5 5 0 0 1 9.5-2.15 5 5 0 0 1 9.5 2.15C21.5 14.5 12 20.6 12 20.6Z"/><path d="M6.2 11.8h2.6l1.5-3 2.4 5.6 1.5-2.6h3.6"/>',
  'share-2': '<circle class="ui-icon-fill" cx="18" cy="5" r="3"/><circle class="ui-icon-fill" cx="6" cy="12" r="3"/><circle class="ui-icon-fill" cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  'git-branch': '<line x1="6" y1="3" x2="6" y2="15"/><circle class="ui-icon-fill" cx="18" cy="6" r="3"/><circle class="ui-icon-fill" cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>'
};

const BOTANICAL_SVGS = {
  monstera: {
    label: '観葉植物',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 42V18.5" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M32 10C22.5 10 15.5 15.5 14 23L22 24.5L14.5 28C14.8 31.5 16 34 17.5 35.7L24 33L19.5 38.3C23 40.3 28 40.5 32 39.5C36 40.5 41 40.3 44.5 38.3L40 33L46.5 35.7C48 34 49.2 31.5 49.5 28L42 24.5L50 23C48.5 15.5 41.5 10 32 10Z" fill="#A3C4A8" fill-opacity="0.65" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 23.5L25.5 20M32 30L38.5 27" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M21 42H43L40.4 52.6A1.8 1.8 0 0 1 38.65 54H25.35A1.8 1.8 0 0 1 23.6 52.6L21 42Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  tree: {
    label: '観葉樹木',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 42V21C32 17.5 34 15.5 36.8 14.5" stroke="#2F3E46" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M32 22C31.5 19.5 30.5 18 29 16.5" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 32C29 29 27 27.5 24.5 26" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 33C34.5 31 36.5 29.5 38.5 28.5" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="19.5" cy="24" rx="6" ry="3.8" transform="rotate(-20 19.5 24)" fill="#A3C4A8" fill-opacity="0.75" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="42.5" cy="14" rx="6" ry="3.8" transform="rotate(15 42.5 14)" fill="#88AE8B" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="44.4" cy="27" rx="6" ry="3.8" transform="rotate(-15 44.4 27)" fill="#A3C4A8" fill-opacity="0.75" stroke="#3A5A40" stroke-width="1.5"/>
      <ellipse cx="24.5" cy="14" rx="5.5" ry="3.6" transform="rotate(24 24.5 14)" fill="#88AE8B" fill-opacity="0.7" stroke="#3A5A40" stroke-width="1.5"/>
      <path d="M21 42H43L40.4 52.6A1.8 1.8 0 0 1 38.65 54H25.35A1.8 1.8 0 0 1 23.6 52.6L21 42Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  hanging: {
    label: 'つる植物',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 9.5L23 24.5M32 9.5L41 24.5" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M20.5 24.5H43.5L41 33.4A1.6 1.6 0 0 1 39.45 34.5H24.55A1.6 1.6 0 0 1 23 33.4L20.5 24.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M25.5 34.5C21.5 39.5 18 45 17 51.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 34.5V52.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M38.5 34.5C42.5 39.5 46 45 47 51.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="22.8" cy="38" r="2.6" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="19.5" cy="44" r="2.8" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="17" cy="50.5" r="2.4" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="39.8" r="2.7" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="46.5" r="2.9" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="32" cy="52.3" r="2.2" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="41.2" cy="38" r="2.6" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="44.5" cy="44" r="2.8" fill="#9BB89D" stroke="#3A5A40" stroke-width="1.2"/>
      <circle cx="47" cy="50.5" r="2.4" fill="#789977" stroke="#3A5A40" stroke-width="1.2"/>
    </svg>`
  },
  echeveria: {
    label: '多肉植物',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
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
      <g fill="url(#eke-leaf-grad1)" stroke="#3A5A40" stroke-width="1.55" stroke-linejoin="round">
        <path d="M32 37.2C17.5 34.4 20.4 14.3 32 11.5C43.6 14.3 46.5 34.4 32 37.2Z" transform="rotate(0 32 33)"/>
        <path d="M32 37.2C17.5 34.4 20.4 14.3 32 11.5C43.6 14.3 46.5 34.4 32 37.2Z" transform="rotate(72 32 33)"/>
        <path d="M32 37.2C17.5 34.4 20.4 14.3 32 11.5C43.6 14.3 46.5 34.4 32 37.2Z" transform="rotate(144 32 33)"/>
        <path d="M32 37.2C17.5 34.4 20.4 14.3 32 11.5C43.6 14.3 46.5 34.4 32 37.2Z" transform="rotate(216 32 33)"/>
        <path d="M32 37.2C17.5 34.4 20.4 14.3 32 11.5C43.6 14.3 46.5 34.4 32 37.2Z" transform="rotate(288 32 33)"/>
      </g>
      <g fill="url(#eke-leaf-grad2)" stroke="#3A5A40" stroke-width="1.55" stroke-linejoin="round">
        <path d="M32 35.8C20.4 33 22.6 16.3 32 13.5C41.4 16.3 43.6 33 32 35.8Z" transform="rotate(36 32 33)"/>
        <path d="M32 35.8C20.4 33 22.6 16.3 32 13.5C41.4 16.3 43.6 33 32 35.8Z" transform="rotate(108 32 33)"/>
        <path d="M32 35.8C20.4 33 22.6 16.3 32 13.5C41.4 16.3 43.6 33 32 35.8Z" transform="rotate(180 32 33)"/>
        <path d="M32 35.8C20.4 33 22.6 16.3 32 13.5C41.4 16.3 43.6 33 32 35.8Z" transform="rotate(252 32 33)"/>
        <path d="M32 35.8C20.4 33 22.6 16.3 32 13.5C41.4 16.3 43.6 33 32 35.8Z" transform="rotate(324 32 33)"/>
      </g>
      <g fill="url(#eke-leaf-grad3)" stroke="#3A5A40" stroke-width="1.55" stroke-linejoin="round">
        <path d="M32 34.5C24.2 32.3 25.8 21.3 32 18.5C38.2 21.3 39.8 32.3 32 34.5Z" transform="rotate(0 32 33)"/>
        <path d="M32 34.5C24.2 32.3 25.8 21.3 32 18.5C38.2 21.3 39.8 32.3 32 34.5Z" transform="rotate(72 32 33)"/>
        <path d="M32 34.5C24.2 32.3 25.8 21.3 32 18.5C38.2 21.3 39.8 32.3 32 34.5Z" transform="rotate(144 32 33)"/>
        <path d="M32 34.5C24.2 32.3 25.8 21.3 32 18.5C38.2 21.3 39.8 32.3 32 34.5Z" transform="rotate(216 32 33)"/>
        <path d="M32 34.5C24.2 32.3 25.8 21.3 32 18.5C38.2 21.3 39.8 32.3 32 34.5Z" transform="rotate(288 32 33)"/>
      </g>
    </svg>`
  },
  haworthia: {
    label: 'ハオルチア',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="haworthia-window" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ECF2ED" stop-opacity="0.98"/>
          <stop offset="32%" stop-color="#E3EAE5" stop-opacity="0.95"/>
          <stop offset="36%" stop-color="#88AE8B" stop-opacity="1"/>
          <stop offset="100%" stop-color="#6F9572" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <path d="M18.6 31C13.4 27.7 14 19 18.4 19C22.2 19 24.2 23.7 25 31Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M45.4 31C50.6 27.7 50 19 45.6 19C41.8 19 39.8 23.7 39 31Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M21.8 31C18.5 23.3 19.3 14 23.8 14C28.2 14 29 22.7 29.6 31Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M42.2 31C45.5 23.3 44.7 14 40.2 14C35.8 14 35 22.7 34.4 31Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M26.8 31C26.4 21 27.4 10.5 32 10.5C36.6 10.5 37.6 21 37.2 31Z" fill="url(#haworthia-window)" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M18 30.5H46L42.5 51.8A2 2 0 0 1 40.55 53.5H23.45A2 2 0 0 1 21.5 51.8L18 30.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  conophytum: {
    label: 'メセン',
    svg: `<svg viewBox="10 10 44 44" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cono-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#C7DAC8" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#88AE8B" stop-opacity="0.9"/>
        </linearGradient>
      </defs>
      <path d="M22.5 27.5C20.5 20 22 13 27.2 13C30 13 31.4 15.2 32 17.5C32.6 15.2 34 13 36.8 13C42 13 43.5 20 41.5 27.5Z" fill="url(#cono-grad)" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 17.5V20" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M18 26.5H46L42.5 49.3A2 2 0 0 1 40.55 51H23.45A2 2 0 0 1 21.5 49.3L18 26.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  agave: {
    label: '硬葉多肉',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M26 40C16.5 40 10.5 35.5 10 29C16.5 29 22.5 33 27 40Z" fill="#C5D5CA" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M38 40C47.5 40 53.5 35.5 54 29C47.5 29 41.5 33 37 40Z" fill="#C5D5CA" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M30 40C20.5 39 15 31 14.5 20C22 22.5 27.5 29.5 29 40Z" fill="#A3C4A8" fill-opacity="0.82" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M34 40C43.5 39 49 31 49.5 20C42 22.5 36.5 29.5 35 40Z" fill="#A3C4A8" fill-opacity="0.82" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 11C26.5 20 25 30.5 27 40H37C39 30.5 37.5 20 32 11Z" fill="#88AE8B" fill-opacity="0.85" stroke="#3A5A40" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M20 40H44L41.4 51.6A1.8 1.8 0 0 1 39.65 53H24.35A1.8 1.8 0 0 1 22.6 51.6L20 40Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  cactus: {
    label: '球体多肉',
    svg: `<svg viewBox="10 10 44 44" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M22.5 28.5C20.8 24 21.8 17.2 26 14.4C27.8 13.3 29.9 13 32 13C34.1 13 36.2 13.3 38 14.4C42.2 17.2 43.2 24 41.5 28.5Z" fill="#88AE8B" fill-opacity="0.78" stroke="#3A5A40" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M32 13.2V28" stroke="#3A5A40" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round"/>
      <path d="M26.8 28C25.5 23 26.5 16.8 30.2 13.4" stroke="#3A5A40" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round"/>
      <path d="M37.2 28C38.5 23 37.5 16.8 33.8 13.4" stroke="#3A5A40" stroke-width="1.2" stroke-opacity="0.55" stroke-linecap="round"/>
      <path d="M22.8 20.5C26 21.8 38 21.8 41.2 20.5" stroke="#3A5A40" stroke-width="1.1" stroke-opacity="0.32" stroke-linecap="round"/>
      <path d="M22.5 24.5C26 25.6 38 25.6 41.5 24.5" stroke="#3A5A40" stroke-width="1.1" stroke-opacity="0.32" stroke-linecap="round"/>
      <path d="M18 28H46L42.5 49.3A2 2 0 0 1 40.55 51H23.45A2 2 0 0 1 21.5 49.3L18 28Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  },
  caudex: {
    label: '塊根植物',
    svg: `<svg viewBox="8 8 48 48" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 42.5C18.5 37.5 19.5 28 26 25C27.5 20.5 31 18.5 34 21C40 23 45 30 42 42.5H22Z" fill="#EBC7B7" fill-opacity="0.7" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M29 21C27.5 16.5 24.5 14.5 21 14.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M34 21C35.5 16 39 14 43 14.5" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32 20V15" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="17.5" cy="14" rx="4.2" ry="2.8" transform="rotate(-18 17.5 14)" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <ellipse cx="46.5" cy="14" rx="4.2" ry="2.8" transform="rotate(18 46.5 14)" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <ellipse cx="32" cy="11.8" rx="3.8" ry="2.3" fill="#A3C4A8" fill-opacity="0.8" stroke="#3A5A40" stroke-width="1.4"/>
      <path d="M20 42.5H44L41.4 53.1A1.8 1.8 0 0 1 39.65 54.5H24.35A1.8 1.8 0 0 1 22.6 53.1L20 42.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`
  }
};

const LOG_TAG_SVGS = {
  growth: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 22.8V14.3" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20 16.9c-4.4.2-7.2-2-7.4-5.8 4-.6 5.8 2 7.4 5.8Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M20 14.3c4.2.2 6.8-2 7-5.6-3.8-.5-5.5 1.9-7 5.6Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M12.5 22.8h15l-2 9a1.5 1.5 0 0 1-1.46 1.2h-8.08A1.5 1.5 0 0 1 14.5 31.8l-2-9Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9 8.4l.75 1.75 1.75.75-1.75.75-.75 1.75-.75-1.75-1.75-.75 1.75-.75.75-1.75Z" fill="#D97757"/>
    <path d="M31 7l.75 1.75 1.75.75-1.75.75-.75 1.75-.75-1.75-1.75-.75 1.75-.75.75-1.75Z" fill="#D97757"/>
  </svg>`,
  repot: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <g transform="rotate(-45 20 20)">
      <path d="M20 15.6Q20 14.6 18.6 14.6H13.4C9.2 14.6 5.6 17.2 3.4 20C5.6 22.8 9.2 25.4 13.4 25.4H18.6Q20 25.4 20 24.4Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M10.2 20H18" stroke="#2F3E46" stroke-opacity="0.35" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M20 20H24.6" stroke="#2F3E46" stroke-width="1.7" stroke-linecap="round"/>
      <rect x="24.6" y="17.6" width="11" height="4.8" rx="2.4" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.4"/>
    </g>
  </svg>`,
  cut: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.7 32.2V8.8" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M12.7 14.3c-4.6 0-7-2.6-7-6.5 4.2 0 7 2.4 7 6.5Z" fill="#588157" fill-opacity="0.24" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M8.2 21.3h9" stroke="#D97757" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.5 2.5"/>
    <circle cx="30.7" cy="14.3" r="3.6" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.35"/>
    <circle cx="30.7" cy="28.3" r="3.6" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.35"/>
    <path d="M27.6 16.3L17.7 24.1M27.6 26.3L17.7 18.5" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,
  water: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.7 17.4v-3.8a4.5 4.5 0 0 1 9-1c2.8 0 5 2.2 5 5.1 0 2.7-1.6 4.7-3.4 5.5" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M16.2 17.4h11.5a2.5 2.5 0 0 1 2.4 3.2l-1.9 8.8A2.5 2.5 0 0 1 25.8 31.4H16.2a2.5 2.5 0 0 1-2.5-2.5v-9a2.5 2.5 0 0 1 2.5-2.5Z" fill="#E0F2FE" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M14.4 23.9h14.4l-1.2 5.4a1.4 1.4 0 0 1-1.4 1.1h-9.8a1.4 1.4 0 0 1-1.4-1.1L14.4 23.9Z" fill="#BAE6FD" fill-opacity="0.8"/>
    <path d="M13.7 25.4L8.6 15.3l2.5-1.3L13.7 20.4" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M7.3 15.1l4.4-2.6" stroke="#3A5A40" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  fertilizer: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.5 10.25V7.95A1.2 1.2 0 0 1 13.7 6.75h12.6a1.2 1.2 0 0 1 1.2 1.2v2.3" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
    <rect x="9.8" y="10.25" width="20.4" height="23" rx="3" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9.8 14.55h20.4" stroke="#2F3E46" stroke-width="1.3"/>
    <circle cx="20" cy="23.95" r="5.8" fill="#FFFFFF" stroke="#3A5A40" stroke-width="1.25"/>
    <path d="M20 27.15v-4.2" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M20 24.75c-2.5 0-3.7-1.4-3.7-3.4 2.1 0 3.7 1.2 3.7 3.4Z" fill="#588157" fill-opacity="0.35" stroke="#3A5A40" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M20 24.15c2.4 0 3.5-1.3 3.5-3.1-2 0-3.5 1.1-3.5 3.1Z" fill="#588157" fill-opacity="0.24" stroke="#3A5A40" stroke-width="1.15" stroke-linejoin="round"/>
  </svg>`,
  chemical: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M11.5 16.2H22l2.4 5.2v9.1a2.4 2.4 0 0 1-2.4 2.4H11.5a2.4 2.4 0 0 1-2.4-2.4v-9.1l2.4-5.2Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10.3 24.2h12.9v6.1a1.4 1.4 0 0 1-1.4 1.4H11.7a1.4 1.4 0 0 1-1.4-1.4v-6.1Z" fill="#D97757" fill-opacity="0.24"/>
    <path d="M13.5 16.2v-3.6H20v3.6" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M12.5 8.2h10l2.4 4.2H12.5V8.2Z" fill="#D97757" fill-opacity="0.24" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M12.5 12.4l-2.6 2.8" stroke="#2F3E46" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="27.9" cy="8.3" r="1.2" fill="#D97757"/>
    <circle cx="29.7" cy="10.7" r="1.2" fill="#D97757"/>
    <circle cx="27.9" cy="13.1" r="1.2" fill="#D97757"/>
  </svg>`,
  rooting: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M14.5 14.2h11l1.8 4.8V32.2a2.5 2.5 0 0 1-2.5 2.5h-9.6a2.5 2.5 0 0 1-2.5-2.5V19l1.8-4.8Z" fill="#E0F2FE" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M13.8 23.2h12.4v9a1.6 1.6 0 0 1-1.6 1.6h-9.2a1.6 1.6 0 0 1-1.6-1.6v-9Z" fill="#BAE6FD" fill-opacity="0.75"/>
    <path d="M20 24.2V8.7" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20 12.2c-4.8 0-7.2-2.6-7.2-6.4 4 0 7.2 2.2 7.2 6.4Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20 11.2c4.4 0 6.8-2.4 6.8-5.8-3.8 0-6.8 2-6.8 5.8Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20 24.2c-1.8 2.2-3.2 4-3.6 6.2M20 24.2c.2 2.5 0 4.8-.4 6.8M20 24.2c1.8 2 3.2 3.8 3.6 6" stroke="#3A5A40" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`,
  check: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16.65" cy="17.8" r="10.3" fill="#F2F5F3" stroke="#2F3E46" stroke-width="1.45"/>
    <path d="M24.25 25.4L33.05 34.2" stroke="#2F3E46" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M16.65 11.8v5M16.65 16.8c-2.5 1.4-4 3.4-4.4 6M16.65 16.8c.2 2.2 0 4.4-.4 6.4M16.65 16.8c2.4 1.4 3.8 3.2 4.2 5.8" stroke="#3A5A40" stroke-width="1.25" stroke-linecap="round"/>
    <circle cx="29.05" cy="10.4" r="4.6" fill="#E3EAE5" stroke="#3A5A40" stroke-width="1.3"/>
    <path d="M26.95 10.4l1.4 1.4 2.9-2.9" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  move: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 5.5a9.2 9.2 0 0 1 9.2 9.2c0 6.6-9.2 16.3-9.2 16.3S10.8 21.3 10.8 14.7A9.2 9.2 0 0 1 20 5.5Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M20 19.5v-6" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M20 15.8c-3 0-4.6-1.7-4.6-4.2 2.6 0 4.6 1.5 4.6 4.2Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M20 14.6c2.8 0 4.4-1.5 4.4-3.8-2.4 0-4.4 1.4-4.4 3.8Z" fill="#588157" fill-opacity="0.18" stroke="#3A5A40" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.5 34.5h21" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 3"/>
  </svg>`,
  status: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 32.4S7.5 24.3 7.5 14.7a7 7 0 0 1 12.5-4.3A7 7 0 0 1 32.5 14.7C32.5 24.3 20 32.4 20 32.4Z" fill="#D97757" fill-opacity="0.16" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12.5 18.4h3.5l2-4.5 3.2 8 2-3.5h4.3" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  material: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M15.5 7.25h9v5.2l5.8 13.5A4.8 4.8 0 0 1 25.9 32.75H14.1a4.8 4.8 0 0 1-4.4-6.8l5.8-13.5V7.25Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M13.5 7.25h13" stroke="#2F3E46" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M12.2 22.25h15.6l2.1 4.8a3.2 3.2 0 0 1-2.95 4.5H13.05a3.2 3.2 0 0 1-2.95-4.5l2.1-4.8Z" fill="#588157" fill-opacity="0.28"/>
    <circle cx="17.8" cy="26.75" r="1.4" fill="#3A5A40"/>
    <circle cx="22.8" cy="28.25" r="1.1" fill="#3A5A40"/>
    <circle cx="21.2" cy="24.25" r="1" fill="#3A5A40"/>
  </svg>`,
  dormant: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M26.15 24.85A10.5 10.5 0 0 1 15.15 10.35a10.5 10.5 0 1 0 14.5 14.5 10.4 10.4 0 0 1-3.5 0Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M24.65 11.85h5l-4.5 5h4.5" stroke="#3A5A40" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
};

const SPEC_ICON_SVGS = {
  purchaseDate: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <rect x="7" y="9.25" width="26" height="24" rx="3.5" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4"/>
    <path d="M7 12.75A3.5 3.5 0 0 1 10.5 9.25h19A3.5 3.5 0 0 1 33 12.75v3.5H7v-3.5Z" fill="#D97757" fill-opacity="0.28" stroke="#2F3E46" stroke-width="1.4"/>
    <path d="M14 6.75v4.5M26 6.75v4.5" stroke="#2F3E46" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="14" cy="21.25" r="1.4" fill="#2F3E46" fill-opacity="0.45"/>
    <circle cx="20" cy="21.25" r="1.4" fill="#2F3E46" fill-opacity="0.45"/>
    <circle cx="26" cy="21.25" r="1.4" fill="#2F3E46" fill-opacity="0.45"/>
    <circle cx="14" cy="27.25" r="1.4" fill="#2F3E46" fill-opacity="0.45"/>
    <circle cx="20" cy="27.25" r="2.6" fill="#588157" fill-opacity="0.3" stroke="#3A5A40" stroke-width="1.2"/>
  </svg>`,
  shop: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M8.5 16.5h23V31a2 2 0 0 1-2 2h-19a2 2 0 0 1-2-2V16.5Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16.5 33v-8.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5V33" fill="#E3EAE5" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M6.5 15.5l2.6-7A2 2 0 0 1 11 7h18a2 2 0 0 1 1.9 1.5l2.6 7a3 3 0 0 1-5.6 1.2 3 3 0 0 1-5.2 0 3 3 0 0 1-5.4 0 3 3 0 0 1-5.2 0 3 3 0 0 1-5.6-1.2Z" fill="#588157" fill-opacity="0.24" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
  </svg>`,
  price: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="12.5" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.45"/>
    <circle cx="20" cy="20" r="9.8" stroke="#3A5A40" stroke-opacity="0.28" stroke-width="1"/>
    <path d="M15.2 13.2L20 19.2l4.8-6M20 19.2v8.3M15.8 21.2h8.4M15.8 24.4h8.4" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  growthType: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.6 29.2C7.9 24.5 9.5 14 20.6 10c4.2-1.5 8.5-1.8 10.7-1.6.2 2.2-.1 6.5-1.6 10.7C25.7 30.2 15.9 32 12.6 29.2Z" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M8.6 31.7c4.5-4.5 11.2-11.2 17.5-17.5M16.1 24.2h5.5M19.6 20.7v-5.5" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  lightLevel: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <circle cx="20" cy="20" r="6" fill="#D97757" fill-opacity="0.22" stroke="#2F3E46" stroke-width="1.45"/>
    <path d="M20 7.5v3M20 29.5v3M7.5 20h3M29.5 20h3M11.2 11.2l2.1 2.1M26.7 26.7l2.1 2.1M28.8 11.2l-2.1 2.1M13.3 26.7l-2.1 2.1" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
  waterGuide: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M17 7.5h6M20 7.5v3M27.8 13.2l2.2-2.2" stroke="#2F3E46" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="20" cy="22" r="10.5" fill="#E0F2FE" fill-opacity="0.45" stroke="#2F3E46" stroke-width="1.45"/>
    <path d="M20 22v-5.5M20 22l3.8 2.4" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="20" cy="22" r="1.2" fill="#3A5A40"/>
  </svg>`,
  humidity: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M11.8 22.85h15.5a4.5 4.5 0 0 0 1-8.9A6.5 6.5 0 0 0 15.8 12.35a5.2 5.2 0 0 0-4 10.5Z" fill="#E0F2FE" fill-opacity="0.45" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12.8 26.55c-.8 1.2-1.2 2-1.2 2.7a1.5 1.5 0 0 0 3 0c0-.7-.4-1.5-1.2-2.7l-.3-.4-.3.4ZM19.3 27.55c-.8 1.2-1.2 2-1.2 2.7a1.5 1.5 0 0 0 3 0c0-.7-.4-1.5-1.2-2.7l-.3-.4-.3.4ZM25.8 26.55c-.8 1.2-1.2 2-1.2 2.7a1.5 1.5 0 0 0 3 0c0-.7-.4-1.5-1.2-2.7l-.3-.4-.3.4Z" fill="#BAE6FD" fill-opacity="0.5" stroke="#2F3E46" stroke-width="1.15" stroke-linejoin="round"/>
  </svg>`,
  airflow: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <circle cx="25.9" cy="14.2" r="5" fill="#E0F2FE" fill-opacity="0.85"/>
    <circle cx="13.9" cy="25.2" r="4" fill="#E0F2FE" fill-opacity="0.7"/>
    <path d="M7.9 16.2h16.2a3.3 3.3 0 1 0-3.3-3.3M7.9 20.7h21a3.2 3.2 0 1 1-3.2 3.2M7.9 25.2h12.5a2.8 2.8 0 1 1-2.8 2.8" stroke="#2F3E46" stroke-width="1.45" stroke-linecap="round"/>
  </svg>`,
  temperature: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 9.25a2.5 2.5 0 0 1 5 0v13.6a5.5 5.5 0 1 1-5 0V9.25Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="18.5" cy="27.25" r="2.8" fill="#D97757"/>
    <path d="M18.5 27.25V15.25" stroke="#D97757" stroke-width="2" stroke-linecap="round"/>
    <path d="M24 12.75h3M24 16.75h2.2M24 20.75h3" stroke="#2F3E46" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`,
  soil: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 20.05v-7.5" stroke="#3A5A40" stroke-width="1.45" stroke-linecap="round"/>
    <path d="M20 14.85c-4 .2-6.5-1.8-6.6-5.2 3.6-.5 5.2 1.8 6.6 5.2Z" fill="#588157" fill-opacity="0.32" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20 12.85c3.8.2 6.2-1.6 6.4-4.8-3.4-.5-5 1.6-6.4 4.8Z" fill="#588157" fill-opacity="0.2" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M13 21.55c1.5-2.6 4-3.8 7-3.8s5.5 1.2 7 3.8" fill="#D97757" fill-opacity="0.3" stroke="#2F3E46" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M11.5 21.55h17l-2 9.2a1.6 1.6 0 0 1-1.55 1.3h-9.9a1.6 1.6 0 0 1-1.55-1.3l-2-9.2Z" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="10" y="20.25" width="20" height="2.6" rx="1" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.35"/>
  </svg>`,
  notes: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <rect x="6.8" y="7.8" width="16.4" height="24.4" rx="2.4" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10.4 13.8h9.2M10.4 18.8h9.2M10.4 23.8h6.4" stroke="#3A5A40" stroke-width="1.35" stroke-linecap="round"/>
    <g transform="rotate(18 28.8 21.4)">
      <path d="M27 13a1.8 1.8 0 0 1 3.6 0v13.4l-1.8 4.4-1.8-4.4V13Z" fill="#D97757" fill-opacity="0.28" stroke="#2F3E46" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M27 15.6h3.6" stroke="#2F3E46" stroke-width="1.25"/>
    </g>
  </svg>`,
  plantName: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.8 7.5H10a2.5 2.5 0 0 0-2.5 2.5v8.8a2.5 2.5 0 0 0 .73 1.77l11.2 11.2a2.5 2.5 0 0 0 3.54 0l8.8-8.8a2.5 2.5 0 0 0 0-3.54l-11.2-11.2a2.5 2.5 0 0 0-1.77-.73Z" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="13" cy="13" r="1.8" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.2"/>
    <path d="M18 22.5c0-3.2 2.4-5.4 5.8-5.6.2 3.4-2 5.8-5.8 5.6Z" fill="#588157" fill-opacity="0.32" stroke="#3A5A40" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M16.8 23.7l4.2-4.2" stroke="#3A5A40" stroke-width="1.25" stroke-linecap="round"/>
  </svg>`,
  plantType: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <rect x="7.5" y="7.5" width="10.5" height="10.5" rx="2.5" fill="#588157" fill-opacity="0.26" stroke="#3A5A40" stroke-width="1.4"/>
    <rect x="22" y="7.5" width="10.5" height="10.5" rx="2.5" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4"/>
    <rect x="7.5" y="22" width="10.5" height="10.5" rx="2.5" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.4"/>
    <rect x="22" y="22" width="10.5" height="10.5" rx="2.5" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4"/>
  </svg>`,
  photo: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <rect x="7.5" y="8.5" width="25" height="23" rx="3" fill="#FFFFFF" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="14" cy="15" r="2.5" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.25"/>
    <path d="M8.5 29.5l7.2-8.2a1.5 1.5 0 0 1 2.2-.1l3.6 3.5 3.4-4.2a1.5 1.5 0 0 1 2.4.1l4.2 8.9H8.5Z" fill="#588157" fill-opacity="0.26" stroke="#3A5A40" stroke-width="1.35" stroke-linejoin="round"/>
  </svg>`,
  location: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 33.25s-10-8.8-10-16.5a10 10 0 1 1 20 0c0 7.7-10 16.5-10 16.5Z" fill="#E3EAE5" stroke="#3A5A40" stroke-width="1.45" stroke-linejoin="round"/>
    <circle cx="20" cy="16.75" r="4" fill="#FFFFFF" stroke="#3A5A40" stroke-width="1.4"/>
  </svg>`,
  status: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 32.4S7.5 24.3 7.5 14.7a7 7 0 0 1 12.5-4.3A7 7 0 0 1 32.5 14.7C32.5 24.3 20 32.4 20 32.4Z" fill="#D97757" fill-opacity="0.22" stroke="#2F3E46" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12.5 18.4h3.5l2-4.5 3.2 8 2-3.5h4.3" stroke="#3A5A40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  lineage: `<svg viewBox="4 4 32 32" fill="none" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 15.7v4.5M20 20.2c0 2.5-7 1.5-7 5.3M20 20.2c0 2.5 7 1.5 7 5.3" stroke="#3A5A40" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="20" cy="11.5" r="4.2" fill="#588157" fill-opacity="0.28" stroke="#3A5A40" stroke-width="1.4"/>
    <circle cx="13" cy="28.2" r="3.2" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.35"/>
    <circle cx="27" cy="28.2" r="3.2" fill="#E3EAE5" stroke="#2F3E46" stroke-width="1.35"/>
  </svg>`
};
