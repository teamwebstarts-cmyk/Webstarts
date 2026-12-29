import fs from 'fs';
const files = ['index.html','blog.html','pages/project.html','pages/project-detail.html','pages/privacy-policy.html','pages/terms-of-service.html'];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  console.log('\n===== ' + f + ' =====');
  const links = [...s.matchAll(/<link[^>]+>/g)].map(m => m[0].replace(/\s+/g,' '));
  console.log('LINKS:');
  links.forEach(l => console.log('  ' + l));
  const scripts = [...s.matchAll(/<script[^>]*src=[^>]*>/g)].map(m => m[0].replace(/\s+/g,' '));
  console.log('SCRIPTS:');
  scripts.forEach(x => console.log('  ' + x));
}
