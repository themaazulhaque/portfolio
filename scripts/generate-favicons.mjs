/**
 * Generates the favicon/icon set from the approved "MH" monogram brand mark.
 * Run with:  node scripts/generate-favicons.mjs
 *
 * The source mark matches public/favicon.svg (gold #c9a96e on near-black
 * #0a0a0a), reusing the portfolio's existing brand identity.
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BRAND = {
  bg: '#0a0a0a',
  gold: '#c9a96e',
  radius: 12 / 64, // rounded-square corner ratio, same as favicon.svg
};

/**
 * Render the monogram as an SVG string at a given pixel size, so every output
 * format comes from the same geometry.
 */
function monogramSvg(size) {
  const r = Math.round(size * BRAND.radius);
  const fontSize = Math.round(size * 0.4375);
  const baseline = Math.round(size * 0.66);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${BRAND.bg}"/>
  <text x="50%" y="${baseline}" text-anchor="middle" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" font-size="${fontSize}" font-weight="600" letter-spacing="${size * 0.01}" fill="${BRAND.gold}">MH</text>
</svg>`;
}

/**
 * Apple touch icons must be square-filled (no transparency) and are not
 * rounded by the OS, so they use a plain filled square.
 */
function appleSvg(size) {
  const fontSize = Math.round(size * 0.4375);
  const baseline = Math.round(size * 0.66);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${BRAND.bg}"/>
  <text x="50%" y="${baseline}" text-anchor="middle" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" font-size="${fontSize}" font-weight="600" letter-spacing="${size * 0.01}" fill="${BRAND.gold}">MH</text>
</svg>`;
}

/**
 * Small monochrome badge for push notifications — transparent background so
 * Android tints it, with just the monogram.
 */
function badgeSvg(size) {
  const fontSize = Math.round(size * 0.6);
  const baseline = Math.round(size * 0.72);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <text x="50%" y="${baseline}" text-anchor="middle" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" font-size="${fontSize}" font-weight="700" fill="${BRAND.gold}">MH</text>
</svg>`;
}

/** Wrap raw PNG buffers in a multi-resolution ICO container. */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + 16 * entries.length;
  entries.forEach((entry, i) => {
    const size = entry.size === 256 ? 0 : entry.size;
    dir.writeUInt8(size, i * 16 + 0); // width (0 = 256)
    dir.writeUInt8(size, i * 16 + 1); // height
    dir.writeUInt8(0, i * 16 + 2); // palette count
    dir.writeUInt8(0, i * 16 + 3); // reserved
    dir.writeUInt16LE(1, i * 16 + 4); // color planes
    dir.writeUInt16LE(32, i * 16 + 6); // bits per pixel
    dir.writeUInt32LE(entry.png.length, i * 16 + 8);
    dir.writeUInt32LE(offset, i * 16 + 12);
    offset += entry.png.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

async function renderPng(svg, size, opts = {}) {
  let pipeline = sharp(Buffer.from(svg), { density: 96 }).resize(size, size, { fit: 'contain' });
  if (opts.flatten) {
    pipeline = pipeline.flatten({ background: BRAND.bg });
  }
  return pipeline.png().toBuffer();
}

async function main() {
  const jobs = [];

  // favicon.ico — multi-resolution (16 / 32 / 48) is what legacy browsers and
  // search-engine favicon crawlers request at /favicon.ico.
  const icoEntries = [];
  for (const size of [16, 32, 48]) {
    icoEntries.push({ size, png: await renderPng(monogramSvg(size), size, { flatten: true }) });
  }
  jobs.push({ file: 'public/favicon.ico', data: buildIco(icoEntries) });

  // PNG rungs at the sizes browsers and the manifest actually ask for.
  jobs.push({ file: 'public/icon-16.png', data: await renderPng(monogramSvg(16), 16, { flatten: true }) });
  jobs.push({ file: 'public/icon-32.png', data: await renderPng(monogramSvg(32), 32, { flatten: true }) });
  jobs.push({ file: 'public/icon-192.png', data: await renderPng(monogramSvg(192), 192, { flatten: true }) });
  jobs.push({ file: 'public/icon-512.png', data: await renderPng(monogramSvg(512), 512, { flatten: true }) });

  // Apple touch icon (opaque, non-rounded) + notification icons used by sw.js.
  jobs.push({ file: 'public/apple-touch-icon.png', data: await renderPng(appleSvg(180), 180, { flatten: true }) });
  jobs.push({ file: 'public/icons/icon-192.png', data: await renderPng(monogramSvg(192), 192, { flatten: true }) });
  jobs.push({ file: 'public/icons/badge-72.png', data: await renderPng(badgeSvg(72), 72) });

  for (const job of jobs) {
    await mkdir(path.join(ROOT, path.dirname(job.file)), { recursive: true });
    await writeFile(path.join(ROOT, job.file), job.data);
    console.log(`wrote ${job.file} (${job.data.length} bytes)`);
  }
}

main().catch((err) => {
  console.error('favicon generation failed', err);
  process.exit(1);
});