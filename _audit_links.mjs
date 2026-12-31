import fs from 'fs';
import path from 'path';

const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'downloaded_assets', 'downloaded_images', 'docs', 'seo-audit', '.agents', '_shots', '_tmp_assets'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.html') && !entry.name.startsWith('_')) htmlFiles.push(full);
  }
}
walk('.');

const hrefRe = /href\s*=\s*["']([^"']+)["']/gi;
const counts = new Map();
for (const file of htmlFiles) {
  const t = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = hrefRe.exec(t))) {
    let href = m[1];
    if (/^(https?:|mailto:|tel:|#|javascript:|data:)/i.test(href)) continue;
    href = href.split('#')[0].split('?')[0];
    if (!href) continue;
    counts.set(href, (counts.get(href) || 0) + 1);
  }
}
console.log('HTML files:', htmlFiles.length);
console.log('--- internal href targets (top 80) ---');
[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,80).forEach(([k,v])=>console.log(v, k));

console.log('\n--- origin references in HTML/JS/JSON/XML/TXT ---');
const textFiles = htmlFiles.concat(['vercel.json','site.webmanifest','robots.txt','sitemap.xml','llms.txt','llms-full.txt','js/blog-data.js','js/service-worker.js','sw.js'].filter(f=>fs.existsSync(f)));
for (const file of textFiles) {
  const t = fs.readFileSync(file, 'utf8');
  const apex = (t.match(/https?:\/\/(?!www\.)[a-z0-9.-]*webstarts\.in[^\s"'<)]*/gi) || []);
  const www = (t.match(/https?:\/\/www\.webstarts\.in[^\s"'<)]*/gi) || []);
  if (apex.length || www.length) console.log(file, 'apex=' + apex.length, 'www=' + www.length, 'sample=' + (apex[0] || www[0] || ''));
}
