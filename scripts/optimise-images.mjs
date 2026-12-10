// scripts/optimise-images.mjs
//
// NON-DESTRUCTIVE image conversion. Reads from downloaded_images/, writes
// new files into downloaded_images/optimised/. Never overwrites or
// deletes an original source file.
//
// This script only produces files. It does NOT edit index.html or any
// page to use them. That is a separate reviewed step so old and new
// output can be compared visually before switching markup.

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const SOURCE_DIR = path.join(ROOT, 'downloaded_images');
const OUTPUT_DIR = path.join(SOURCE_DIR, 'optimised');

const WIDTH_TIERS = {
  hero: [480, 960, 1600],
  card: [360, 720],
  portrait: [240, 480],
};

// Anything not listed falls back to "card". SVGs, videos, icons and tiny
// files are skipped because conversion has little benefit and can harm
// flat-colour graphics.
const TIER_MAP = {
  'webstart_mockup_image.png': 'hero',
  'mockup-laptop-1786615204673.png': 'hero',
  'h1-img.png': 'hero',
  'fyngo.webp': 'hero',
  'Founder_aartiJethaniya.png': 'portrait',
  'Founder_anuragMourya.png': 'portrait',
  'Developer_neha.png': 'portrait',
  'Intern_surendraManjhi.png': 'portrait',
  'MarketingHead_nainsi.jpeg': 'portrait',
  'TechnicalHead_nirbhay.jpeg': 'portrait',
  'TechnicalLead_labham.jpeg': 'portrait',
};

const SKIP_EXTENSIONS = new Set(['.svg', '.mp4', '.ico']);
const MIN_SIZE_TO_CONVERT = 20 * 1024;

function parseArgs() {
  const args = process.argv.slice(2);
  const only = args.find((arg) => arg.startsWith('--only='));
  return {
    dryRun: args.includes('--dry-run'),
    only: only ? only.split('=')[1] : null,
  };
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function loadSharp() {
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch {
    console.error('\nThe "sharp" package is not installed yet.');
    console.error('Run `npm install --save-dev sharp`, then run this script again.\n');
    process.exit(1);
  }
}

async function main() {
  const { dryRun, only } = parseArgs();

  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`Source directory not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  const entries = fs
    .readdirSync(SOURCE_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => !SKIP_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .filter((name) => (only ? name === only : true));

  if (entries.length === 0) {
    console.log('No eligible source images found to convert.');
    return;
  }

  if (!dryRun) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const sharp = dryRun ? null : await loadSharp();

  let plannedCount = 0;
  let totalOriginalBytes = 0;
  let totalNewBytes = 0;

  for (const name of entries) {
    const fullPath = path.join(SOURCE_DIR, name);
    const sourceSize = fs.statSync(fullPath).size;
    if (sourceSize < MIN_SIZE_TO_CONVERT) continue;

    const tierName = TIER_MAP[name] || 'card';
    const widths = WIDTH_TIERS[tierName];
    const base = path.basename(name, path.extname(name));
    let nativeWidth = null;

    if (!dryRun) {
      const metadata = await sharp(fullPath).metadata();
      nativeWidth = metadata.width;
    }

    for (const width of widths) {
      if (nativeWidth && width > nativeWidth) continue; // never upscale

      const avifOut = path.join(OUTPUT_DIR, `${base}-${width}.avif`);
      const webpOut = path.join(OUTPUT_DIR, `${base}-${width}.webp`);
      plannedCount += 2;
      totalOriginalBytes += sourceSize;

      if (dryRun) {
        console.log(`[dry-run] ${name} (${tierName}) -> ${base}-${width}.avif, ${base}-${width}.webp`);
        continue;
      }

      const pipeline = sharp(fullPath).resize({ width, withoutEnlargement: true });
      await pipeline.clone().avif({ quality: 55, effort: 4 }).toFile(avifOut);
      await pipeline.clone().webp({ quality: 70 }).toFile(webpOut);

      const avifSize = fs.statSync(avifOut).size;
      const webpSize = fs.statSync(webpOut).size;
      totalNewBytes += avifSize + webpSize;

      console.log(
        `  ${name} (${formatBytes(sourceSize)}) -> ` +
          `${path.basename(avifOut)} (${formatBytes(avifSize)}), ` +
          `${path.basename(webpOut)} (${formatBytes(webpSize)})`
      );
    }
  }

  console.log(`\n${dryRun ? 'Planned' : 'Generated'} ${plannedCount} output files from ${entries.length} source images.`);
  if (!dryRun && totalNewBytes > 0) {
    console.log(`Original bytes processed: ${formatBytes(totalOriginalBytes)}`);
    console.log(`New AVIF+WebP bytes: ${formatBytes(totalNewBytes)}`);
  }
  console.log(`Output folder: ${path.relative(ROOT, OUTPUT_DIR)}`);
  console.log('Original files were not modified or deleted.');
}

main();
