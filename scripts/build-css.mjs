import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import esbuild from 'esbuild';
import { PurgeCSS } from 'purgecss';
import postcss from 'postcss';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const write = (rel, c) => fs.writeFileSync(path.join(ROOT, rel), c, 'utf8');

const fontsCss = read('downloaded_assets/fonts/webfonts/fonts.css').replace(/url\(\.\//g, 'url(../fonts/webfonts/');
const strip = (s) => s.replace(/@charset\s+["'][^"']+["'];?/gi, '');

const indexFiles = [
  'downloaded_assets/css/bootstrap.min.css',
  'downloaded_assets/css/animate-mini.css',
  'downloaded_assets/css/main.css',
  'downloaded_assets/css/custom-style.css',
  'downloaded_assets/css/frontend.min.css',
  'downloaded_assets/css/post-8.css',
  'downloaded_assets/css/post-5.css',
  'style.css',
];
const subFiles = [
  'downloaded_assets/css/bootstrap.min.css',
  'downloaded_assets/css/main.css',
  'downloaded_assets/css/custom-style.css',
  'css/project.css',
  'style.css',
];

const jsFiles = [];
const htmlFiles = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.') || e.name.startsWith('_t-')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) jsFiles.push(p);
    else if (e.name.endsWith('.html')) htmlFiles.push(p);
  }
};
walk(ROOT);
const indexHtmlPath = path.join(ROOT, 'index.html');
const indexContent = [indexHtmlPath, ...jsFiles.filter((f) => !f.endsWith(`${path.sep}sw.js`))];
const subContent = [...htmlFiles.filter((f) => f !== indexHtmlPath), ...jsFiles.filter((f) => !f.endsWith(`${path.sep}sw.js`))];

const SAFELIST = [
  'show', 'showing', 'shown', 'collapsing', 'collapse', 'collapsed', 'fade',
  'active', 'disabled', 'open', 'close', 'in', 'd-none', 'd-block',
  'modal', 'modal-backdrop', 'tooltip', 'popover',
  'animated', 'wow', 'in-view', 'is-animated', 'loaded', 'pin-spacer',
  'lenis', 'lenis-smooth', 'lenis-stopped', 'lenis-scrolling',
  'js-marquee', 'js-marquee-wrapper', 'wa_sticky', 'wa_sticky_show',
  'has-sticky', 'active-on-any', 'is-active', 'current-menu-item',
  'menu-opened', 'sticky', 'scrolled',
  'error', 'success', 'wpcf7-not-valid', 'wpcf7-spinner', 'wpcf7-not-valid-tip',
  'was-validated', 'is-invalid', 'is-valid', 'invalid-feedback', 'valid-feedback',
];
const SAFELIST_RE = [
  /^(is-|has-|wa_|ws-theme-|animate__|lenis)/,
  /^(fadeInUp|fadeInDown|slideInUp|slideInDown|zoomIn|pulse)/,
];

const UNUSED_KEYFRAMES = new Set([
  'progress-bar-stripes',
  'spinner-border',
  'spinner-grow',
  'placeholder-glow',
  'placeholder-wave',
  'eicon-spin',
]);

async function purge(cssText, content) {
  const results = await new PurgeCSS().purge({
    content,
    css: [{ raw: cssText }],
    safelist: [...SAFELIST, ...SAFELIST_RE],
    fontFace: false,
    keyframes: false,
  });
  return results.map((r) => r.css).join('\n');
}

function stripUnusedKeyframes(cssText) {
  const root = postcss.parse(cssText);
  // Collect animation names referenced in non-keyframe declarations
  const used = new Set();
  root.walkDecls(/^(animation|animation-name)$/, (decl) => {
    for (const token of decl.value.split(/[\s,]+/)) {
      if (token) used.add(token);
    }
  });
  root.walkAtRules('keyframes', (rule) => {
    if (UNUSED_KEYFRAMES.has(rule.params) && !used.has(rule.params)) {
      rule.remove();
    }
  });
  return root.toString();
}

async function buildPhosphorChunk() {
  const chunkFiles = [
    'downloaded_assets/fonts/phosphor/regular/style.css',
    'downloaded_assets/fonts/phosphor/fill/style.css',
  ];
  let chunk = '';
  for (const f of chunkFiles) {
    let css = read(f);
    css = css.replace(/url\("\.\/(Phosphor[^")]*\.woff2)"\)/g, (_, name) => {
      const sub = name.startsWith('Phosphor-Fill') ? 'fill' : 'regular';
      return `url("../fonts/phosphor/${sub}/${name}")`;
    });
    chunk += '\n' + css;
  }
  const res = await esbuild.transform(chunk, { loader: 'css', minify: true });
  return res.code;
}

async function buildBundle(files, outRel, content, phosphorCss) {
  const combined = [fontsCss, ...files.map((f) => strip(read(f)))].join('\n');
  const purged = stripUnusedKeyframes(await purge(combined, content));
  const res = await esbuild.transform(purged, { loader: 'css', minify: true });
  const finalCss = res.code + phosphorCss;
  write(outRel, finalCss);
  const urls = [...finalCss.matchAll(/url\(([^)]+)\)/g)]
    .map((m) => m[1].replace(/['"]/g, '').trim().split('?')[0])
    .filter((u) => !u.startsWith('data:') && !u.startsWith('http'));
  const dir = path.dirname(path.join(ROOT, outRel));
  const missing = [...new Set(urls)].filter((u) => !fs.existsSync(path.resolve(dir, u)));
  const br = zlib.brotliCompressSync(Buffer.from(finalCss)).length;
  console.log(`${outRel}: ${(finalCss.length / 1024).toFixed(1)} KB raw / ${(br / 1024).toFixed(1)} KB br, missing urls=${missing.length}${missing.length ? ' ' + missing.join(',') : ''}`);
  return finalCss;
}

function collectAboveFoldTokens(indexHtml) {
  // Collect tokens from <header> and <section id="home"> plus body/wrapper shells
  const headerMatch = indexHtml.match(/<header\b[\s\S]*?<\/header>/);
  const heroMatch = indexHtml.match(/<section\b[^>]*id="home"[\s\S]*?<\/section>/);
  const bodyTagMatch = indexHtml.match(/<body\b[^>]*>/);
  const mainTagMatch = indexHtml.match(/<main\b[^>]*>/);
  const sample = [
    bodyTagMatch?.[0] || '',
    mainTagMatch?.[0] || '',
    headerMatch?.[0] || '',
    heroMatch?.[0] || '',
  ].join('\n');

  const classes = new Set([
    'wa-offcanvas-area',
    'cv-auto',
    'ag-marquee-line-1',
    'ag-about-1-area',
    'ag-services-1-area',
    'ag-choose-1-area',
    'ag-projects-1-area',
    'ag-team-1-area',
    'tech-ecosystem',
    'ag-contact-1-area',
    'ag-faqs-2-area',
    'ag-footer-1-area',
    'body-bg-1',
    'bg-default',
    'main-wrapper',
    'wa-fix',
    'wa-p-relative',
    'wa-video-cover',
    'wa-bg-default',
    'wa_sticky_header',
    'ph',
    'ph-list',
    'ph-x',
    'ph-arrow-right',
    'ph-arrow-up-right',
    'ph-github-logo',
    'ph-linkedin-logo',
    'ph-instagram-logo',
  ]);
  const ids = new Set(['home', 'main-nav']);
  const tags = new Set(['html', 'body', 'main', 'header', 'nav', 'section', 'div', 'span', 'a', 'img', 'svg', 'g', 'path', 'p', 'h1', 'h2', 'h3', 'ul', 'li', 'button', 'i', 'video']);

  for (const m of sample.matchAll(/\bclass\s*=\s*["']([^"']+)["']/g)) {
    for (const c of m[1].split(/\s+/)) if (c) classes.add(c);
  }
  for (const m of sample.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) {
    if (m[1]) ids.add(m[1]);
  }
  // Include wrapper classes found between <body> and <section id="home">
  const bodyIdx = indexHtml.indexOf('<body');
  const heroIdx = indexHtml.indexOf('id="home"');
  if (bodyIdx >= 0 && heroIdx > bodyIdx) {
    const pre = indexHtml.slice(bodyIdx, heroIdx);
    for (const m of pre.matchAll(/\bclass\s*=\s*["']([^"']+)["']/g)) {
      for (const c of m[1].split(/\s+/)) {
        if (c && !/offcanvas_box|mobile-main|dropdown-menu|m-main-nav/.test(c)) classes.add(c);
      }
    }
  }
  // Never drag offcanvas inner content rules into critical CSS
  classes.delete('offcanvas_box_active');
  classes.delete('wa-overly');
  classes.delete('active');
  classes.delete('show');
  return { classes, ids, tags };
}

function selectorMatchesTokens(singleSel, tokens) {
  let s = singleSel.trim();
  if (!s) return false;
  if (s === ':root' || s === '*' || s === '*:before' || s === '*:after' || s === '*::before' || s === '*::after') return true;
  if (/:(?:hover|focus-visible|focus-within)\b/.test(s)) return false;
  // Drop Elementor/Bootstrap/template states not present on initial above-fold paint
  if (/\.(?:has-dark|ag-home-2|ag-home-3|wa_sticky_show|sticky|scrolled|dropdown-menu|sub-menu|active|show|collapse|collapsing|modal|tooltip|popover|btn-close)\b/.test(s)) return false;
  if (/\.ag-(?:about|services|choose|projects|team|contact|faqs|footer)-1-area\b/.test(s) && !/\.cv-auto\b/.test(s)) return false;
  if (/\.tech-ecosystem\b/.test(s) && !/\.cv-auto\b/.test(s)) return false;

  // Strip functional pseudo-classes while keeping inner selectors readable
  const stripped = s
    .replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, ' ')
    .replace(/\[[^\]]+\]/g, ' ');

  // Extract class tokens, id tokens, and tag tokens
  const clsMatches = [...stripped.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);
  const idMatches = [...stripped.matchAll(/#([a-zA-Z0-9_-]+)/g)].map((m) => m[1]);

  for (const c of clsMatches) {
    if (!tokens.classes.has(c)) return false;
  }
  for (const id of idMatches) {
    if (!tokens.ids.has(id)) return false;
  }
  // If no class and no id, only allow safe base tags
  if (clsMatches.length === 0 && idMatches.length === 0) {
    const tagMatches = [...stripped.matchAll(/(?:^|[\s>+~])([a-zA-Z][a-zA-Z0-9]*)/g)].map((m) => m[1].toLowerCase());
    if (tagMatches.length === 0) return false;
    const allowedBare = new Set(['html', 'body', 'main', 'header', 'nav', 'section', 'h1', 'h2', 'h3', 'p', 'a', 'img', 'svg', 'ul', 'ol', 'li', 'button', 'video']);
    if (!tagMatches.every((t) => allowedBare.has(t))) return false;
  }
  // Avoid huge generic tag-only rules with attributes for forms
  if (/\[type=(?:submit|reset|radio|checkbox)/.test(s)) return false;
  return true;
}

async function buildCriticalCss(bundleCss, indexHtml) {
  const tokens = collectAboveFoldTokens(indexHtml);
  const root = postcss.parse(bundleCss);
  const out = postcss.root();
  const usedAnimNames = new Set();

  // Keep only @font-face actually needed on initial load
  const keepFont = (rule) => {
    const txt = rule.toString();
    if (/font-family\s*:\s*['"]?(Sora|Sora Fallback|Tomorrow Fallback|Phosphor)['"]?(?:\s|;|})/.test(txt)) return true;
    if (/font-family\s*:\s*['"]?Tomorrow['"]?/.test(txt) && /font-weight\s*:\s*(500|700)\b/.test(txt)) return true;
    return false;
  };

  const keepRule = (rule) => {
    const sels = rule.selectors.filter((sel) => selectorMatchesTokens(sel, tokens));
    if (sels.length === 0) return null;
    const clone = rule.clone({ selectors: sels });
    clone.walkDecls(/^(animation|animation-name)$/, (d) => {
      for (const tok of d.value.split(/[\s,]+/)) if (tok) usedAnimNames.add(tok);
    });
    return clone;
  };

  // First pass: collect font-faces, top-level rules, and matching @media blocks
  const keyframesMap = new Map();
  for (const node of root.nodes) {
    if (node.type === 'atrule' && node.name === 'font-face') {
      if (keepFont(node)) out.append(node.clone());
    } else if (node.type === 'atrule' && node.name === 'keyframes') {
      keyframesMap.set(node.params, node);
    } else if (node.type === 'rule') {
      const k = keepRule(node);
      if (k) out.append(k);
    } else if (node.type === 'atrule' && node.name === 'media') {
      if (/prefers-reduced-motion|max-width|min-width/.test(node.params) && !/print/.test(node.params)) {
        const mediaClone = postcss.atRule({ name: 'media', params: node.params });
        node.nodes.forEach((child) => {
          if (child.type === 'rule') {
            const k = keepRule(child);
            if (k) mediaClone.append(k);
          }
        });
        if (mediaClone.nodes && mediaClone.nodes.length > 0) out.append(mediaClone);
      }
    }
  }

  // Ensure critical CSS only keeps custom properties referenced (transitively) inside critical rules
  const customDecls = [];
  const referencedVars = new Set();
  out.walkDecls((decl) => {
    if (decl.prop.startsWith('--')) {
      customDecls.push(decl);
    } else {
      for (const m of decl.value.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
        referencedVars.add(m[1]);
      }
    }
  });
  let added = true;
  while (added) {
    added = false;
    for (const decl of customDecls) {
      if (!referencedVars.has(decl.prop)) continue;
      for (const m of decl.value.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
        if (!referencedVars.has(m[1])) {
          referencedVars.add(m[1]);
          added = true;
        }
      }
    }
  }
  for (const decl of customDecls) {
    if (!referencedVars.has(decl.prop)) decl.remove();
  }

  // Ensure :root color/font defaults exist and keyframes referenced by critical rules are appended
  for (const name of usedAnimNames) {
    const kf = keyframesMap.get(name);
    if (kf) out.append(kf.clone());
  }

  // Ensure critical CSS does not leak duplicate .ph-* icons or unused :root vars
  let crit = out.toString();
  // Rewrite bundle-relative URLs (from downloaded_assets/css/) to root-relative for inline <style> in index.html
  crit = crit.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (m, u) => {
    const clean = u.trim().split('?')[0];
    if (clean.startsWith('data:') || clean.startsWith('http') || clean.startsWith('/')) return `url("${u.trim()}")`;
    const abs = path.resolve(ROOT, 'downloaded_assets/css', clean);
    const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
    return `url("${rel}")`;
  });

  const res = await esbuild.transform(crit, { loader: 'css', minify: true });
  const finalCrit = res.code.trim();
  const br = zlib.brotliCompressSync(Buffer.from(finalCrit)).length;
  console.log(`critical CSS (index.html inline): ${(finalCrit.length / 1024).toFixed(1)} KB raw / ${(br / 1024).toFixed(1)} KB br`);
  return finalCrit;
}

const phosphorCss = await buildPhosphorChunk();
const indexBundle = await buildBundle(indexFiles, 'downloaded_assets/css/bundle-index.min.css', indexContent, phosphorCss);
await buildBundle(subFiles, 'downloaded_assets/css/bundle-subpage.min.css', subContent, phosphorCss);

const indexHtml = read('index.html');
const critCss = await buildCriticalCss(indexBundle, indexHtml);

// Verify critical CSS URLs resolve from repo root
const critMissing = [...critCss.matchAll(/url\(["']?([^"')]+)["']?\)/g)]
  .map((m) => m[1].trim().split('?')[0])
  .filter((u) => !u.startsWith('data:') && !u.startsWith('http') && !fs.existsSync(path.join(ROOT, u)));
if (critMissing.length) {
  throw new Error(`Critical CSS missing URLs: ${critMissing.join(', ')}`);
}

if (process.argv.includes('--inject')) {
  let updated = indexHtml;
  const styleTag = `<style id="ws-critical-css">${critCss}</style>`;
  const asyncLink = `<link rel="preload" as="style" id="webstarts-bundle-css" href="downloaded_assets/css/bundle-index.min.css" onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet" href="downloaded_assets/css/bundle-index.min.css"></noscript>`;
  if (/<style id="ws-critical-css">[\s\S]*?<\/style>/.test(updated)) {
    updated = updated.replace(/<style id="ws-critical-css">[\s\S]*?<\/style>/, () => styleTag);
  } else {
    updated = updated.replace(/<link[^>]*id=['"]webstarts-bundle-css['"][^>]*>/, () => styleTag + asyncLink);
  }
  if (/<link[^>]*rel=['"]preload['"][^>]*id=['"]webstarts-bundle-css['"][^>]*>(?:<noscript>[\s\S]*?<\/noscript>)?/.test(updated)) {
    updated = updated.replace(/<link[^>]*rel=['"]preload['"][^>]*id=['"]webstarts-bundle-css['"][^>]*>(?:<noscript>[\s\S]*?<\/noscript>)?/, () => asyncLink);
  }
  write('index.html', updated);
  console.log('Injected critical CSS + async stylesheet into index.html');
}

if (process.argv.includes('--dump')) {
  const cr = postcss.parse(critCss);
  const sz = cr.nodes.map((n) => ({ t: n.type, s: (n.selector || `@${n.name} ${n.params}`).slice(0, 85), l: n.toString().length })).sort((a, b) => b.l - a.l);
  const by = sz.reduce((a, x) => { a[x.t] = (a[x.t] || 0) + x.l; return a; }, {});
  console.log('CRITICAL nodes:', sz.length, 'by type:', by);
  for (const x of sz.slice(0, 35)) console.log(`  ${x.l}B ${x.t} ${x.s}`);
}

console.log('BUILD_CSS_DONE');
