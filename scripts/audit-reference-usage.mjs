// scripts/audit-reference-usage.mjs
//
// READ-ONLY audit. Deletes nothing, renames nothing, writes nothing to
// the working tree. Prints a report of which static assets (images, CSS,
// JS under downloaded_images/ and downloaded_assets/) are referenced from
// the site's HTML/CSS/JS source, and which are not.
//
// Why this exists: before removing any "looks unused" file from the perf
// plan, we need a verified list, not a guess. Run this, review the
// "UNREFERENCED" section with a human, then delete only what is confirmed
// safe.

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

// Directories whose files we want usage-checked.
const ASSET_DIRS = [
  'downloaded_images',
  'downloaded_assets/css',
  'downloaded_assets/js',
  'downloaded_assets/fonts',
  'css',
];

// Source files that might reference those assets. Add more paths here if
// the project gains new pages.
const SOURCE_GLOBS = [
  'index.html',
  'pages',
  'downloaded_assets/css',
  'css',
  'style.css',
];

const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.webmanifest', '.xml', '.txt']);

function walk(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      walk(full, fileList);
    } else {
      fileList.push(full);
    }
  }
  return fileList;
}

function collectAssetFiles() {
  const assets = [];
  for (const dir of ASSET_DIRS) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walk(full).forEach((f) => assets.push(path.relative(ROOT, f)));
    } else {
      assets.push(dir);
    }
  }
  return assets;
}

function collectSourceText() {
  const texts = [];
  for (const target of SOURCE_GLOBS) {
    const full = path.join(ROOT, target);
    if (!fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      for (const f of walk(full)) {
        const ext = path.extname(f).toLowerCase();
        if (TEXT_EXTENSIONS.has(ext)) {
          texts.push(fs.readFileSync(f, 'utf8'));
        }
      }
    } else {
      const ext = path.extname(full).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext)) {
        texts.push(fs.readFileSync(full, 'utf8'));
      }
    }
  }
  // Also always read the root HTML entry files explicitly, even if not
  // captured above (defensive, in case SOURCE_GLOBS changes).
  for (const extra of ['index.html', 'style.css', 'robots.txt', 'sitemap.xml', 'site.webmanifest']) {
    const full = path.join(ROOT, extra);
    if (fs.existsSync(full)) {
      texts.push(fs.readFileSync(full, 'utf8'));
    }
  }
  return texts.join('\n---FILE-BOUNDARY---\n');
}

function countReferences(assetRelPath, sourceText) {
  const base = path.basename(assetRelPath);
  // Escape regex special characters in filename.
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped, 'g');
  const matches = sourceText.match(re);
  return matches ? matches.length : 0;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function main() {
  const asJson = process.argv.includes('--json');
  const assetFiles = collectAssetFiles();
  const sourceText = collectSourceText();

  const rows = assetFiles.map((relPath) => {
    const full = path.join(ROOT, relPath);
    const size = fs.existsSync(full) ? fs.statSync(full).size : 0;
    const refCount = countReferences(relPath, sourceText);
    return { path: relPath, bytes: size, referenceCount: refCount };
  });

  const unreferenced = rows.filter((r) => r.referenceCount === 0).sort((a, b) => b.bytes - a.bytes);
  const duplicateCandidates = [];
  const byBasename = new Map();
  for (const r of rows) {
    const base = path.basename(r.path);
    if (!byBasename.has(base)) byBasename.set(base, []);
    byBasename.get(base).push(r);
  }
  // Also flag files that share the same byte size and a near-identical
  // name (common pattern for accidental duplicates like "foo .png" vs
  // "foo.png").
  const bySize = new Map();
  for (const r of rows) {
    if (!bySize.has(r.bytes)) bySize.set(r.bytes, []);
    bySize.get(r.bytes).push(r);
  }
  for (const [, group] of bySize) {
    if (group.length > 1) {
      duplicateCandidates.push(group.map((g) => g.path));
    }
  }

  const totalBytes = rows.reduce((sum, r) => sum + r.bytes, 0);
  const unreferencedBytes = unreferenced.reduce((sum, r) => sum + r.bytes, 0);

  const report = {
    scannedAssetCount: rows.length,
    totalAssetBytes: totalBytes,
    unreferencedCount: unreferenced.length,
    unreferencedBytes,
    unreferenced,
    duplicateSizeCandidates: duplicateCandidates,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('=== Reference Usage Audit (read-only, nothing was changed) ===\n');
  console.log(`Assets scanned: ${report.scannedAssetCount}`);
  console.log(`Total size on disk: ${formatBytes(report.totalAssetBytes)}\n`);

  console.log(`--- Files with ZERO text references found (${report.unreferencedCount} files, ${formatBytes(report.unreferencedBytes)}) ---`);
  console.log('Review each one manually before deleting. A zero count can also mean the');
  console.log('file is referenced through a dynamically built path, or from a page this');
  console.log('script did not scan — confirm before removing.\n');
  for (const r of report.unreferenced) {
    console.log(`  ${formatBytes(r.bytes).padStart(9)}  ${r.path}`);
  }

  console.log('\n--- Files sharing an identical byte size (possible duplicates) ---');
  console.log('Same size is a strong hint of a duplicate, but confirm filenames make');
  console.log('sense as duplicates before deleting either one.\n');
  for (const group of report.duplicateSizeCandidates) {
    console.log(`  ${group.join('  ==  ')}`);
  }

  console.log('\nDone. No files were modified.');
}

main();
