import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'public', 'icons');

const spark = (x, y, s, color = '#ffe2a8', opacity = 1) =>
  `<path d="M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28} Z" fill="${color}" opacity="${opacity}"/>`;

/** Подарок в координатах 512×512 (без фона). */
function artwork(k = 1) {
  const c = 256;
  return `<g transform="translate(${c} ${c}) scale(${k}) translate(${-c} ${-c})">
    <g filter="url(#giftShadow)">
      <rect x="138" y="262" width="236" height="164" rx="32" fill="url(#box)"/>
      <rect x="122" y="214" width="268" height="62" rx="24" fill="url(#lid)"/>
    </g>
    <rect x="138" y="262" width="236" height="164" rx="32" fill="url(#box)"/>
    <rect x="122" y="214" width="268" height="62" rx="24" fill="url(#lid)"/>
    <rect x="122" y="214" width="268" height="18" rx="9" fill="#fff" opacity="0.28"/>

    <rect x="238" y="214" width="36" height="212" fill="url(#ribbon)"/>
    <rect x="138" y="326" width="236" height="26" fill="url(#ribbon)" opacity="0.9"/>

    <path d="M256 218 C 222 162, 152 150, 146 190 C 142 224, 208 228, 256 218 Z" fill="url(#lid)"/>
    <path d="M256 218 C 290 162, 360 150, 366 190 C 370 224, 304 228, 256 218 Z" fill="url(#lid)"/>
    <path d="M256 218 C 234 178, 178 168, 170 192 C 166 212, 212 218, 256 218 Z" fill="#fff" opacity="0.18"/>
    <path d="M256 218 C 278 178, 334 168, 342 192 C 346 212, 300 218, 256 218 Z" fill="#fff" opacity="0.18"/>
    <circle cx="256" cy="218" r="22" fill="#fff3cf"/>
    <circle cx="256" cy="218" r="22" fill="none" stroke="#ffcf6e" stroke-width="5" opacity="0.8"/>

    <path d="M166 284 L166 320" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.28"/>
  </g>`;
}

function stars(k = 1) {
  const c = 256;
  return `<g transform="translate(${c} ${c}) scale(${k}) translate(${-c} ${-c})">
    ${spark(102, 138, 15, '#ffe9c2', 0.95)}
    ${spark(414, 118, 12, '#9be9ff', 0.9)}
    ${spark(428, 366, 9, '#ffd166', 0.9)}
    ${spark(86, 366, 8, '#ffb3d1', 0.85)}
    <circle cx="372" cy="80" r="5" fill="#ffffff" opacity="0.8"/>
    <circle cx="140" cy="72" r="4" fill="#c4a5ff" opacity="0.8"/>
    <circle cx="452" cy="246" r="4" fill="#ffe9c2" opacity="0.7"/>
    <circle cx="62" cy="246" r="4.5" fill="#9be9ff" opacity="0.7"/>
  </g>`;
}

function iconSvg({ size = 512, maskable = false } = {}) {
  const k = maskable ? 0.78 : 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="26%" cy="14%" r="100%">
      <stop offset="0%" stop-color="#4a1c78"/>
      <stop offset="42%" stop-color="#2a1050"/>
      <stop offset="100%" stop-color="#0a0616"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="48%" r="50%">
      <stop offset="0%" stop-color="#ff4d8d" stop-opacity="0.42"/>
      <stop offset="55%" stop-color="#ffb347" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#ff4d8d" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="box" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff8fb3"/>
      <stop offset="55%" stop-color="#ff4d8d"/>
      <stop offset="100%" stop-color="#b23bff"/>
    </linearGradient>
    <linearGradient id="lid" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff0c2"/>
      <stop offset="55%" stop-color="#ffcf6e"/>
      <stop offset="100%" stop-color="#ff9a5c"/>
    </linearGradient>
    <linearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff7dd"/>
      <stop offset="100%" stop-color="#ffcf6e"/>
    </linearGradient>
    <filter id="giftShadow" x="-30%" y="-30%" width="160%" height="180%">
      <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#05020c" flood-opacity="0.5"/>
    </filter>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="8"/>
    </filter>
  </defs>

  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="228" fill="url(#glow)"/>
  ${stars(k)}
  ${artwork(k)}
  <circle cx="352" cy="330" r="10" fill="#7ef0d0" opacity="0.85" filter="url(#soft)"/>
</svg>`;
}

const targets = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180, maskable: false },
  { name: 'favicon-32.png', size: 32, maskable: false },
];

await mkdir(outDir, { recursive: true });

for (const t of targets) {
  const svg = Buffer.from(iconSvg({ size: t.size, maskable: t.maskable }));
  await sharp(svg).png({ compressionLevel: 9 }).toFile(join(outDir, t.name));
  console.log('✓', t.name);
}

// favicon.svg — компактная версия
await sharp(Buffer.from(iconSvg({ size: 64 })))
  .resize(64, 64)
  .png()
  .toFile(join(root, 'public', 'favicon-64.png'));
console.log('✓ favicon-64.png');

// ---------- iOS splash screens ----------

const SPLASHES = [
  { file: 'splash-1290x2796.png', w: 1290, h: 2796 },
  { file: 'splash-1179x2556.png', w: 1179, h: 2556 },
  { file: 'splash-1170x2532.png', w: 1170, h: 2532 },
  { file: 'splash-1242x2688.png', w: 1242, h: 2688 },
  { file: 'splash-1125x2436.png', w: 1125, h: 2436 },
  { file: 'splash-828x1792.png', w: 828, h: 1792 },
  { file: 'splash-750x1334.png', w: 750, h: 1334 },
];

function splashSvg(w, h) {
  const logo = Math.round(Math.min(w, h) * 0.34);
  const x = (w - logo) / 2;
  const y = h / 2 - logo * 0.72;
  const scale = logo / 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="32%" r="86%">
      <stop offset="0%" stop-color="#2c1054"/>
      <stop offset="55%" stop-color="#150b2c"/>
      <stop offset="100%" stop-color="#0a0616"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff4d8d" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#ff4d8d" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="box" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff8fb3"/>
      <stop offset="55%" stop-color="#ff4d8d"/>
      <stop offset="100%" stop-color="#b23bff"/>
    </linearGradient>
    <linearGradient id="lid" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff0c2"/>
      <stop offset="55%" stop-color="#ffcf6e"/>
      <stop offset="100%" stop-color="#ff9a5c"/>
    </linearGradient>
    <linearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff7dd"/>
      <stop offset="100%" stop-color="#ffcf6e"/>
    </linearGradient>
    <filter id="giftShadow" x="-30%" y="-30%" width="160%" height="180%">
      <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#05020c" flood-opacity="0.5"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <circle cx="${w / 2}" cy="${h * 0.4}" r="${logo * 1.3}" fill="url(#glow)"/>
  <g transform="translate(${x} ${y}) scale(${scale})">
    ${stars(1)}
    ${artwork(1)}
  </g>
  <text x="${w / 2}" y="${y + logo + logo * 0.22}" text-anchor="middle"
    font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="700"
    font-size="${Math.round(logo * 0.2)}" fill="#ffffff" opacity="0.94">Хотелка</text>
  <text x="${w / 2}" y="${y + logo + logo * 0.22 + logo * 0.15}" text-anchor="middle"
    font-family="'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="500"
    font-size="${Math.round(logo * 0.095)}" fill="#b9a8d8" opacity="0.92">список желаний</text>
</svg>`;
}

const splashDir = join(root, 'public', 'splash');
await mkdir(splashDir, { recursive: true });
for (const s of SPLASHES) {
  await sharp(Buffer.from(splashSvg(s.w, s.h)))
    .png({ compressionLevel: 9 })
    .toFile(join(splashDir, s.file));
  console.log('✓', s.file);
}
