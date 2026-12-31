import fs from 'fs';

function firstMatch(text, re) {
  const m = text.match(re);
  return m ? m[1] : '';
}

function allMatches(text, re) {
  return [...text.matchAll(re)].map((m) => m[0]);
}

function inspectPage(file) {
  const t = fs.readFileSync(file, 'utf8');
  const canonical = allMatches(t, /<link[^>]+rel=["']canonical["'][^>]*>/gi);
  const robots = allMatches(t, /<meta[^>]+name=["']robots["'][^>]*>/gi);
  const title = firstMatch(t, /<title>([^<]*)<\/title>/i);
  const desc = firstMatch(t, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)/i);
  const h1s = [...t.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  const hreflangs = [...t.matchAll(/<link[^>]+hreflang=["']([^"']+)["'][^>]*href=["']([^"']+)/gi)].map((m) => m[1] + '=' + m[2]);
  const ogUrl = allMatches(t, /<meta[^>]+property=["']og:url["'][^>]*>/gi);
  const imgs = [...t.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const imgsWithoutAlt = imgs.filter((tag) => !/\balt\s*=/.test(tag));
  const imgsEmptyAlt = imgs.filter((tag) => /\balt\s*=\s*["']\s*["']/.test(tag));
  const h2Count = (t.match(/<h2\b/gi) || []).length;
  const h3Count = (t.match(/<h3\b/gi) || []).length;
  const textContent = t
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return {
    file,
    bytes: t.length,
    title,
    titleLen: title.length,
    desc,
    descLen: desc.length,
    canonical,
    robots,
    ogUrl,
    hreflangs,
    h1Count: h1s.length,
    h1s,
    h2Count,
    h3Count,
    imgCount: imgs.length,
    imgsWithoutAlt: imgsWithoutAlt.length,
    imgsEmptyAlt: imgsEmptyAlt.length,
    wordCount: textContent.split(/\s+/).filter(Boolean).length,
  };
}

const pageFiles = [
  'index.html',
  'blog.html',
  'pages/project.html',
  'pages/project-detail.html',
  'pages/privacy-policy.html',
  'pages/terms-of-service.html',
];

for (const f of pageFiles) {
  console.log(JSON.stringify(inspectPage(f), null, 2));
}

console.log('=== CASE STUDIES ===');
for (const f of fs.readdirSync('pages/case-studies').sort()) {
  const info = inspectPage('pages/case-studies/' + f);
  console.log(f, '| words=' + info.wordCount, '| titleLen=' + info.titleLen, '| descLen=' + info.descLen, '| h1=' + info.h1Count, '| h2=' + info.h2Count, '| imgsNoAlt=' + info.imgsWithoutAlt, '| canon=' + info.canonical.join(' '), '| title=' + info.title);
}

console.log('=== BLOG POSTS ===');
for (const f of fs.readdirSync('blog').sort()) {
  const info = inspectPage('blog/' + f);
  console.log(f, '| words=' + info.wordCount, '| titleLen=' + info.titleLen, '| descLen=' + info.descLen, '| h1=' + info.h1Count, '| h2=' + info.h2Count, '| imgsNoAlt=' + info.imgsWithoutAlt, '| canon=' + info.canonical.join(' '), '| title=' + info.title);
}
