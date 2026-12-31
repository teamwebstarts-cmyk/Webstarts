import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const files = new Set();
function add(p) { if (fs.existsSync(p) && fs.statSync(p).isFile()) files.add(p); }

for (const rel of ['index.html','blog.html','sitemap.xml','robots.txt','llms.txt','llms-full.txt','security.txt','.well-known/security.txt']) add(path.join(ROOT, rel));
for (const dir of ['blog','pages','pages/case-studies']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (f.endsWith('.html')) add(path.join(ROOT, dir, f));
  }
}
for (const rel of ['scripts/build-blog-pages.mjs','scripts/generate-case-studies.mjs','scripts/verify-blueprint.mjs']) add(path.join(ROOT, rel));

let changed = 0;
let total = 0;
for (const file of files) {
  let s = fs.readFileSync(file, 'utf8');
  const before = s;
  const count = (s.match(/https:\/\/webstarts\.in/g) || []).length;
  if (count) {
    s = s.replace(/https:\/\/webstarts\.in/g, 'https://www.webstarts.in');
    fs.writeFileSync(file, s, 'utf8');
    changed++;
    total += count;
    console.log(`${path.relative(ROOT, file)}: ${count}`);
  }
}
console.log(`Files updated: ${changed}, total replacements: ${total}`);
