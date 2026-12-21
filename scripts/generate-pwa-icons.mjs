import fs from 'node:fs/promises';
import sharp from 'sharp';

for (const size of [192, 512]) {
  await sharp('favicon.png')
    .resize(size, size)
    .flatten({ background: '#0d0e13' })
    .png()
    .toFile(`downloaded_images/pwa-icon-${size}.png`);
}
await fs.access('downloaded_images/pwa-icon-512.png');
