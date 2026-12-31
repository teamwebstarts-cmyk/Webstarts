const urls = [
  'https://www.webstarts.in/',
  'https://www.webstarts.in/pages/project',
  'https://www.webstarts.in/pages/project.html',
  'https://www.webstarts.in/pages/privacy-policy',
  'https://www.webstarts.in/pages/privacy-policy.html',
  'https://www.webstarts.in/pages/case-studies/samyojweb',
  'https://www.webstarts.in/pages/project-detail',
  'https://www.webstarts.in/pages/project-detail.html',
  'https://www.webstarts.in/blog.html',
  'https://www.webstarts.in/blog'
];
for (const url of urls) {
  const r = await fetch(url, { redirect: 'manual' });
  const t = await r.text();
  const noindex = /name=["']robots["'][^>]*noindex/i.test(t);
  const allRobots = [...t.matchAll(/name=["']robots["'][^>]*>/gi)].map(m => m[0]);
  const canonicals = [...t.matchAll(/rel=["']canonical["'][^>]*>/gi)].map(m => m[0]);
  console.log(url, '=>', r.status, 'len', t.length, 'noindex=' + noindex, 'xrt=' + r.headers.get('x-robots-tag'), 'loc=' + r.headers.get('location'));
  console.log('   robots:', allRobots.join(' | '));
  console.log('   canonicals:', canonicals.join(' | '));
}
