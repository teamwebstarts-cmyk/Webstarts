// scripts/audit-reference-usage.mjs
//
// READ-ONLY audit. Deletes nothing, renames nothing, writes nothing.
// Reports which static assets under downloaded_images/ and
// downloaded_assets/ are referenced by name from the site's HTML, CSS and
// JS, and which are not.
//
// Reports two things:
//   1. Files whose filename appears nowhere in the scanned sources.
//   2. Files sharing an identical byte size (possible duplicates).
//
// Limits (read before trusting the output):
//   - Matching is by filename substring. "style.css" also matches inside
//     "custom-style.css", so a file can look referenced when it is not.
//     That error is on the safe side (it hides deletions, never causes one).
//   - A path built at runtime in JS (e.g. 'img-' + n + '.jpg') will not be
//     seen, so a file can look unreferenced when it is used. Confirm each
//     candidate by hand before deleting anything.
//   - Missing-file checks for HTML are done by scripts/audit-assets.mjs.

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

const ASSET_DIRS = [
  'downloaded_images',
  'downloaded_assets/css',
  'downloaded_assets/js',
  'downloaded_assets/fonts',
  'css',
];

// Everything that could reference an asset. JS is included on purpose.
const SOURCE_TARGETS = [
  'index.html',
  'pages',
  'downloaded_assets/css',
  'downloaded_assets/js',
  'css',
  'style.css',
  'site.webmanifest',
  'sitemap.xml',
  'robots.txt',
];

const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.webmanifest', '.xml', '.txt']);

function walk(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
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
    walk(full).forEach((f) => assets.push(path.relative(ROOT, f)));
  }
  return assets;
}

function collectSources() {
  const sources = [];
  for (const target of SOURCE_TARGETS) {
    const full = path.join(ROOT, target);
    if (!fs.existsSync(full)) continue;
    const files = fs.statSync(full).isDirectory() ? walk(full) : [full];
    for (const f of files) {
      if (TEXT_EXTENSIONS.has(path.extname(f).toLowerCase())) {
        sources.push({ file: path.relative(ROOT, f), text: fs.readFileSync(f, 'utf8') });
      }
    }
  }
  return sources;
}

function countReferences(assetRelPath, sources) {
  const base = path.basename(assetRelPath);
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped, 'g');
  let count = 0;
  for (const s of sources) {
    // A file mentioning its own name does not count as a reference.
    if (s.file === assetRelPath) continue;
    const matches = s.text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function main() {
  const asJson = process.argv.includes('--json');
  const assetFiles = collectAssetFiles();
  const sources = collectSources();

  const rows = assetFiles.map((relPath) => ({
    path: relPath,
    bytes: fs.statSync(path.join(ROOT, relPath)).size,
    referenceCount: countReferences(relPath, sources),
  }));

  const unreferenced = rows.filter((r) => r.referenceCount === 0).sort((a, b) => b.bytes - a.bytes);

  const bySize = new Map();
  for (const r of rows) {
    if (r.bytes === 0) continue;
    if (!bySize.has(r.bytes)) bySize.set(r.bytes, []);
    bySize.get(r.bytes).push(r.path);
  }
  const duplicateSizeCandidates = [...bySize.values()].filter((g) => g.length > 1);

  const report = {
    scannedAssetCount: rows.length,
    scannedSourceFiles: sources.length,
    totalAssetBytes: rows.reduce((s, r) => s + r.bytes, 0),
    unreferencedCount: unreferenced.length,
    unreferencedBytes: unreferenced.reduce((s, r) => s + r.bytes, 0),
    unreferenced,
    duplicateSizeCandidates,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('=== Reference Usage Audit (read-only, nothing was changed) ===\n');
  console.log(`Assets scanned: ${report.scannedAssetCount}`);
  console.log(`Source files searched: ${report.scannedSourceFiles}`);
  console.log(`Total asset size: ${formatBytes(report.totalAssetBytes)}\n`);

  console.log(`--- No reference found (${report.unreferencedCount} files, ${formatBytes(report.unreferencedBytes)}) ---`);
  console.log('Confirm each one by hand before deleting. See the limits at the top of this script.\n');
  for (const r of unreferenced) {
    console.log(`  ${formatBytes(r.bytes).padStart(9)}  ${r.path}`);
  }

  console.log('\n--- Same byte size (possible duplicates) ---\n');
  for (const group of duplicateSizeCandidates) {
    console.log(`  ${group.join('  ==  ')}`);
  }

  console.log('\nDone. No files were modified.');
}

main();
