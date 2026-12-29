import fs from 'fs';
const s = fs.readFileSync('_origin_index.html','utf8');
const i = s.indexOf('ws-idle-js');
console.log('IDLE SCRIPT:', s.slice(i-50, i+1800));
console.log('\nHAS SWIPER:', s.includes('swiper'));
console.log('HAS WOW:', s.includes('wow.js'));
