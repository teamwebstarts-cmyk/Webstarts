import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const ROOT = process.cwd();
const ASSET_DIRS = ['downloaded_assets', 'downloaded_images', 'css', 'fonts'];
const hashCache = new Map();

function fileHash(abs) {
  if (hashCache.has(abs)) return hashCache.get(abs);
  const h = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex').slice(0, 10);
  hashCache.set(abs, h);
  return h;
}

function versionUrl(raw, baseDir) {
  if (!raw) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  if (/^(https?:|data:|mailto:|tel:|javascript:|\/\/|#)/i.test(trimmed)) return raw;
  const hashIdx = trimmed.indexOf('#');
  const hashPart = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';
  const beforeHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
  const cleanPath = beforeHash.split('?')[0];
  if (!cleanPath || /\.html?$/i.test(cleanPath)) return raw;
  const isRootAbs = cleanPath.startsWith('/');
  const abs = isRootAbs ? path.resolve(ROOT, cleanPath.slice(1)) : path.resolve(baseDir, cleanPath);
  const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
  if (rel.startsWith('..') || !ASSET_DIRS.some((d) => rel.startsWith(d + '/'))) return raw;
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return raw;
  const v = fileHash(abs);
  return `${cleanPath}?v=${v}${hashPart}`;
}

// 1. Version url() references inside built CSS bundles
const cssBundles = [
  'downloaded_assets/css/bundle-index.min.css',
  'downloaded_assets/css/bundle-subpage.min.css',
];
let cssRefs = 0;
for (const rel of cssBundles) {
  const abs = path.resolve(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const dir = path.dirname(abs);
  let css = fs.readFileSync(abs, 'utf8');
  const before = css;
  css = css.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (m, q, target) => {
    const v = versionUrl(target, dir);
    if (v !== target) cssRefs++;
    return `url(${q}${v}${q})`;
  });
  if (css !== before) fs.writeFileSync(abs, css, 'utf8');
}
console.log(`CSS url() references versioned: ${cssRefs}`);

// 2. Version asset references in all HTML files
const htmlFiles = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.') || e.name.startsWith('_t-')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) htmlFiles.push(p);
  }
}
walk(ROOT);

let htmlRefs = 0;
const quotedAssetRe = /(["'])((?:\.\.\/)*(?:downloaded_assets|downloaded_images|css|fonts)\/[^"'\s?#]+)(\?[^"'\s#]*)?(#[^"'\s]*)?\1/g;
for (const file of htmlFiles) {
  const dir = path.dirname(file);
  let html = fs.readFileSync(file, 'utf8');
  const before = html;

  // srcset / data-srcset (comma separated url + descriptor)
  html = html.replace(/(\b(?:srcset|data-srcset)\s*=\s*)(["'])([^"']*)\2/g, (m, pre, q, val) => {
    const out = val.split(',').map((entry) => {
      const t = entry.trim();
      if (!t) return t;
      const parts = t.split(/\s+/);
      const v = versionUrl(parts[0], dir);
      if (v !== parts[0]) htmlRefs++;
      parts[0] = v;
      return parts.join(' ');
    }).join(', ');
    return `${pre}${q}${out}${q}`;
  });

  // quoted asset paths: attributes (src/href/data-src/poster/data-background) + inline script strings
  html = html.replace(quotedAssetRe, (m, q, p, qs, hs) => {
    const v = versionUrl(p, dir);
    const orig = `${p}${qs || ''}${hs || ''}`;
    const next = `${v}${hs || ''}`;
    if (next !== orig) htmlRefs++;
    return `${q}${next}${q}`;
  });

  // unquoted url(...) inside inline <style> blocks
  html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, body, close) => {
    const nextBody = body.replace(/url\(\s*([^"')][^)]*)\s*\)/g, (um, target) => {
      const v = versionUrl(target.trim(), dir);
      if (v !== target.trim()) htmlRefs++;
      return `url(${v})`;
    });
    return `${open}${nextBody}${close}`;
  });

  if (html !== before) fs.writeFileSync(file, html, 'utf8');
}
console.log(`HTML asset references versioned: ${htmlRefs} across ${htmlFiles.length} files`);

// 3. Version manifest icon URLs
const manifestPath = path.resolve(ROOT, 'site.webmanifest');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  let mRefs = 0;
  for (const icon of manifest.icons || []) {
    if (!icon.src) continue;
    const v = versionUrl(icon.src, ROOT);
    if (v !== icon.src) { icon.src = v; mRefs++; }
  }
  if (mRefs > 0) {
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  }
  console.log(`Manifest icon references versioned: ${mRefs}`);
}

console.log('VERSION_ASSETS_DONE');
