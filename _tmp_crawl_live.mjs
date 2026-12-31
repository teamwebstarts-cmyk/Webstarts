const sitemapResponse = await fetch('https://www.webstarts.in/sitemap.xml');
const sitemapXml = await sitemapResponse.text();
const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
console.log('SITEMAP URLs:', locs.length);

const extra = [
  'https://www.webstarts.in/index.html',
  'https://www.webstarts.in/pages/project.html',
  'https://www.webstarts.in/pages/project-detail.html',
  'https://www.webstarts.in/pages/project-detail',
  'https://www.webstarts.in/pages/privacy-policy.html',
  'https://www.webstarts.in/pages/terms-of-service.html',
  'https://www.webstarts.in/blog.html',
  'https://www.webstarts.in/blog',
  'https://www.webstarts.in/blog/website-development-cost-india',
  'https://www.webstarts.in/blog/website-development-cost-india.html',
  'https://www.webstarts.in/blog/ai-automation-small-businesses',
  'https://www.webstarts.in/blog/ai-automation-small-businesses.html',
  'https://www.webstarts.in/pages/case-studies/samyojweb.html',
  'https://www.webstarts.in/pages/case-studies/samyojweb',
  'https://www.webstarts.in/pages/project?domain=ecommerce',
  'https://www.webstarts.in/pages/project.html?domain=ecommerce',
  'https://www.webstarts.in/pages/project?domain=crm',
  'https://www.webstarts.in/pages/project?category=client',
  'https://www.webstarts.in/llms.txt',
  'https://www.webstarts.in/llms-full.txt',
  'https://www.webstarts.in/sitemap.xml',
  'https://www.webstarts.in/robots.txt',
  'https://webstarts.in/sitemap.xml',
  'https://webstarts.in/robots.txt'
];

const seen = new Set();
for (const url of [...locs, ...extra]) {
  if (seen.has(url)) continue;
  seen.add(url);
  const response = await fetch(url, { redirect: 'manual' });
  const body = await response.text();
  const canonical = (body.match(/<link[^>]+rel=["']canonical["'][^>]*>/i) || [''])[0].replace(/\s+/g, ' ');
  const title = (body.match(/<title>([^<]*)<\/title>/i) || ['', ''])[1];
  const robots = (body.match(/<meta[^>]+name=["']robots["'][^>]*>/i) || [''])[0];
  const location = response.headers.get('location');
  console.log(`${response.status}\t${url}${location ? '\t-> ' + location : ''}\tlen=${body.length}\tcanonical=${canonical}\trobots=${robots}\ttitle=${title.slice(0, 70)}`);
}
