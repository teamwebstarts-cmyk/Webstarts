import fs from 'fs';

const t = fs.readFileSync('_live_project_detail.html', 'utf8');
const canonical = (t.match(/<link[^>]+rel=["']canonical["'][^>]*>/i) || [''])[0];
console.log('len', t.length, 'canonical:', canonical);

// Show redirect script context
const idx = t.indexOf('location.replace');
console.log('redirect script snippet:');
console.log(t.slice(Math.max(0, idx - 900), idx + 400));

const urls = [
  'https://www.webstarts.in/pages/project-detail',
  'https://www.webstarts.in/pages/project-detail.html',
  'https://www.webstarts.in/pages/project?domain=ecommerce',
  'https://www.webstarts.in/pages/project.html?category=mobile',
  'https://www.webstarts.in/index.html',
  'https://www.webstarts.in/',
  'https://www.webstarts.in/pages/case-studies/anywaycarpet',
  'https://www.webstarts.in/pages/case-studies/exora',
  'https://www.webstarts.in/pages/case-studies/bookmyrecords',
  'https://www.webstarts.in/blog.html',
  'https://www.webstarts.in/blog',
  'https://www.webstarts.in/pages/project-detail.html#anywaycarpet'
];
for (const u of urls) {
  const r = await fetch(u, { redirect: 'manual' });
  const body = await r.text();
  const robots = [...body.matchAll(/<meta[^>]+name=["']robots["'][^>]*>/gi)].map((m) => m[0]);
  const canon = [...body.matchAll(/<link[^>]+rel=["']canonical["'][^>]*>/gi)].map((m) => m[0]);
  console.log('\n' + r.status, u);
  console.log('  robots:', robots.join(' | ') || '-');
  console.log('  canon:', canon.join(' | ') || '-');
  console.log('  LOC:', r.headers.get('location') || '-', 'XRT:', r.headers.get('x-robots-tag') || '-');
}
