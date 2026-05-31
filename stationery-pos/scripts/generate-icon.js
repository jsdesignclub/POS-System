import sharp from 'sharp';
import { writeFileSync } from 'fs';

const SIZE = 1024;
const S = SIZE;

const svg = `
<svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f766e"/>
      <stop offset="100%" stop-color="#1e1b4b"/>
    </linearGradient>
    <linearGradient id="bookGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fcd34d"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>

  <!-- Circle background -->
  <circle cx="${S * 0.5}" cy="${S * 0.5}" r="${S * 0.46}" fill="url(#bg)"/>
  <circle cx="${S * 0.5}" cy="${S * 0.5}" r="${S * 0.44}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${S * 0.004}"/>

  <!-- Open book icon -->
  <g transform="translate(${S * 0.5}, ${S * 0.34})">
    <!-- Book shadow -->
    <ellipse cx="0" cy="${S * 0.18}" rx="${S * 0.26}" ry="${S * 0.025}" fill="rgba(0,0,0,0.2)"/>
    <!-- Left cover -->
    <path d="M ${-S * 0.26} ${-S * 0.2}
             L ${-S * 0.24} ${S * 0.16}
             Q ${-S * 0.08} ${S * 0.12} ${S * 0} ${S * 0.16}
             L ${S * 0} ${-S * 0.16}
             Q ${-S * 0.06} ${-S * 0.18} ${-S * 0.26} ${-S * 0.2} Z"
          fill="#fbbf24"/>
    <!-- Left page lines -->
    <line x1="${-S * 0.18}" y1="${-S * 0.08}" x2="${-S * 0.04}" y2="${-S * 0.08}" stroke="#d97706" stroke-width="${S * 0.004}" stroke-linecap="round"/>
    <line x1="${-S * 0.18}" y1="${-S * 0.02}" x2="${-S * 0.04}" y2="${-S * 0.02}" stroke="#d97706" stroke-width="${S * 0.004}" stroke-linecap="round"/>
    <line x1="${-S * 0.18}" y1="${S * 0.04}" x2="${-S * 0.04}" y2="${S * 0.04}" stroke="#d97706" stroke-width="${S * 0.004}" stroke-linecap="round"/>
    <!-- Right cover -->
    <path d="M ${S * 0} ${-S * 0.16}
             Q ${S * 0.06} ${-S * 0.18} ${S * 0.26} ${-S * 0.2}
             L ${S * 0.24} ${S * 0.16}
             Q ${S * 0.08} ${S * 0.12} ${S * 0} ${S * 0.16} Z"
          fill="#f59e0b"/>
    <!-- Right page lines -->
    <line x1="${S * 0.04}" y1="${-S * 0.08}" x2="${S * 0.18}" y2="${-S * 0.08}" stroke="#92400e" stroke-width="${S * 0.004}" stroke-linecap="round"/>
    <line x1="${S * 0.04}" y1="${-S * 0.02}" x2="${S * 0.18}" y2="${-S * 0.02}" stroke="#92400e" stroke-width="${S * 0.004}" stroke-linecap="round"/>
    <line x1="${S * 0.04}" y1="${S * 0.04}" x2="${S * 0.18}" y2="${S * 0.04}" stroke="#92400e" stroke-width="${S * 0.004}" stroke-linecap="round"/>
  </g>

  <!-- Text: Dewmiros -->
  <text x="${S * 0.5}" y="${S * 0.62}"
        text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"
        font-size="${S * 0.1}" font-weight="800" fill="#ffffff"
        letter-spacing="${S * 0.02}">
    Dewmiros
  </text>

  <!-- Text: Book Shop -->
  <text x="${S * 0.5}" y="${S * 0.70}"
        text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"
        font-size="${S * 0.055}" font-weight="600" fill="#5eead4"
        letter-spacing="${S * 0.035}">
    BOOK SHOP
  </text>

  <!-- Separator dot -->
  <circle cx="${S * 0.5}" cy="${S * 0.745}" r="${S * 0.006}" fill="#a78bfa"/>

  <!-- Text: POS -->
  <text x="${S * 0.5}" y="${S * 0.79}"
        text-anchor="middle" font-family="Segoe UI, Arial, sans-serif"
        font-size="${S * 0.04}" font-weight="500" fill="#a78bfa"
        letter-spacing="${S * 0.05}">
    POINT OF SALE
  </text>
</svg>`;

async function main() {
  await sharp(Buffer.from(svg))
    .resize(SIZE, SIZE)
    .png()
    .toFile('icon.png');
  console.log('icon.png generated');
}

main().catch(console.error);
