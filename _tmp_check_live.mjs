const urls = [
  'https://www.webstarts.in/',
  'https://www.webstarts.in/index.html',
  'https://www.webstarts.in/pages/project',
  'https://www.webstarts.in/pages/project.html',
  'https://www.webstarts.in/pages/privacy-policy',
  'https://www.webstarts.in/pages/privacy-policy.html',
  'https://www.webstarts.in/pages/project?domain=ecommerce',
  'https://www.webstarts.in/pages/case-studies/samyojweb',
  'https://www.webstarts.in/pages/case-studies/anywaycarpet',
  'https://www.webstarts.in/pages/project-detail',
  'https://www.webstarts.in/blog',
  'https://www.webstarts.in/blog.html'
];

for (const url of urls) {
  try {
    const response = await fetch(url, { redirect: 'manual' });
    const text = await response.text();
    const canonical = (text.match(/<link[^>]+rel=["']canonical["'][^>]*>/i) || [''])[0];
    const robots = (text.match(/<meta[^>]+name=["']robots["'][^>]*>/i) || [''])[0];
    const title = (text.match(/<title>([^<]*)<\/title>/i) || ['', ''])[1];
    console.log('=== ' + url + ' => ' + response.status + ' len=' + text.length);
    console.log('  canonical:', canonical);
    console.log('  robots:', robots);
    console.log('  title:', title.slice(0, 140));
    console.log('  head:', text.slice(0, 90).replace(/\s+/g, ' '));
  } catch (error) {
    console.log(url, 'ERR', error.message);
  }
}
