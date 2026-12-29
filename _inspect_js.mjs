import { execSync } from 'child_process';
const main = execSync('git show origin/main:downloaded_assets/js/main.js', {encoding:'utf8', maxBuffer: 10*1024*1024});
const cur = fs.readFileSync('downloaded_assets/js/main.js','utf8');
import fs from 'fs';
console.log('main.js origin len', main.length, 'cur len', cur.length);
for (const kw of ['Swiper', 'typeof Swiper', 'ag_t3_slider', 'hidePreloader', 'contactForm']) {
  console.log(kw, 'origin:', main.includes(kw), 'cur:', cur.includes(kw));
}
const idx = main.indexOf('ag_t3_slider');
console.log('ORIGIN SWIPER BLOCK:', main.slice(idx-300, idx+500));
