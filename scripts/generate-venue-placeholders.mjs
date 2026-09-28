#!/usr/bin/env node
/**
 * Generates the placeholder venue photos used by the seed script and as the
 * fallback artwork shipped with the app.
 *
 *   npm run assets:venues
 *
 * The images are plain PNGs (so they can also be embedded into the booking pass
 * PDF, which cannot consume SVG).
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "venues");

const PALETTE = {
  emerald: ["#0f5132", "#198754"],
  indigo: ["#1e3a8a", "#3b82f6"],
  slate: ["#0f172a", "#334155"],
  amber: ["#7c2d12", "#d97706"],
  teal: ["#134e4a", "#0d9488"],
  rose: ["#831843", "#e11d48"],
  violet: ["#3b0764", "#7c3aed"],
};

/** Decorative geometric scene so no venue ever renders as a broken image. */
function svg({ title, subtitle, from, to, seed }) {
  const bars = Array.from({ length: 9 }, (_, i) => {
    const h = 26 + ((seed * (i + 3) * 37) % 92);
    const x = 780 + i * 46;
    return `<rect x="${x}" y="${640 - h}" width="26" height="${h}" rx="6" fill="#ffffff" opacity="${0.08 + (i % 4) * 0.04}"/>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="800" fill="url(#bg)"/>
  <circle cx="180" cy="700" r="360" fill="#ffffff" opacity="0.05"/>
  <circle cx="1100" cy="120" r="260" fill="#ffffff" opacity="0.06"/>
  <rect x="0" y="0" width="1200" height="420" fill="url(#glow)"/>
  ${bars}
  <g fill="#ffffff" font-family="Helvetica, Arial, sans-serif">
    <text x="90" y="352" font-size="30" opacity="0.75" letter-spacing="8">CAMPUS VENUE</text>
    <text x="90" y="452" font-size="76" font-weight="bold">${title}</text>
    <text x="90" y="518" font-size="32" opacity="0.8">${subtitle}</text>
  </g>
  <rect x="90" y="580" width="220" height="6" rx="3" fill="#ffffff" opacity="0.5"/>
</svg>`;
}

const ASSETS = [
  {
    file: "auditorium.png",
    title: "Auditorium",
    subtitle: "Main Block · Ground Floor",
    colors: PALETTE.emerald,
    seed: 3,
  },
  {
    file: "seminar-hall.png",
    title: "Seminar Hall",
    subtitle: "Academic Block A · 2nd Floor",
    colors: PALETTE.indigo,
    seed: 5,
  },
  {
    file: "conference-room.png",
    title: "Conference Room",
    subtitle: "Administrative Block · 1st Floor",
    colors: PALETTE.slate,
    seed: 7,
  },
  {
    file: "computer-lab.png",
    title: "Computer Lab",
    subtitle: "BCA Block · 2nd Floor",
    colors: PALETTE.teal,
    seed: 11,
  },
  {
    file: "open-ground.png",
    title: "Main Open Ground",
    subtitle: "Campus Grounds · North Wing",
    colors: PALETTE.amber,
    seed: 13,
  },
  {
    file: "meeting-room.png",
    title: "Meeting Room",
    subtitle: "Library Block · 1st Floor",
    colors: PALETTE.violet,
    seed: 17,
  },
  {
    file: "classroom.png",
    title: "Classroom B-204",
    subtitle: "Academic Block B · 2nd Floor",
    colors: PALETTE.rose,
    seed: 19,
  },
];

await mkdir(outDir, { recursive: true });

for (const asset of ASSETS) {
  const markup = svg({
    title: asset.title,
    subtitle: asset.subtitle,
    from: asset.colors[0],
    to: asset.colors[1],
    seed: asset.seed,
  });
  const png = await sharp(Buffer.from(markup)).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(outDir, asset.file), png);
  console.log(`âœ” public/venues/${asset.file}`);
}
