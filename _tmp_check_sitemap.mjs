for (const url of [
  'https://www.webstarts.in/sitemap.xml',
  'https://www.webstarts.in/robots.txt',
  'https://www.webstarts.in/pages/case-studies/exora',
  'https://www.webstarts.in/pages/case-studies/bookmyrecords',
  'https://www.webstarts.in/pages/case-studies/anywaycarpet',
  'https://www.webstarts.in/pages/case-studies/samyojweb',
  'https://www.webstarts.in/pages/case-studies/aura',
  'https://www.webstarts.in/pages/case-studies/verbotix',
  'https://www.webstarts.in/pages/case-studies/ahpmanager',
  'https://www.webstarts.in/pages/project-detail.html',
  'https://www.webstarts.in/pages/terms-of-service',
  'https://www.webstarts.in/pages/terms-of-service.html'
]) {
  try {
    const r = await fetch(url, { redirect: 'manual' });
    const t = await r.text();
    console.log('=== ' + url + ' => ' + r.status + ' len=' + t.length);
    if (url.endsWith('sitemap.xml') || url.endsWith('robots.txt')) {
      console.log(t.slice(0, 6000));
    } else {
      const canonical = (t.match(/<link[^>]+rel=["']canonical["'][^>]*>/i) || [''])[0];
      const title = (t.match(/<title>([^<]*)<\/title>/i) || ['', ''])[1];
      const h1 = (t.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || ['', ''])[1].replace(/<[^>]+>/g, '').slice(0, 100);
      console.log(' canonical:', canonical, ' | title:', title.slice(0, 100), ' | h1:', h1.replace(/\s+/g, ' ').trim());
    }
  } catch (e) { console.log(url, 'ERR', e.message); }
}
