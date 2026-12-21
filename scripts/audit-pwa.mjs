import fs from 'node:fs/promises';
import sharp from 'sharp';

const manifest = JSON.parse(await fs.readFile('site.webmanifest', 'utf8'));
for (const size of [192, 512]) {
  const icon = manifest.icons?.find(item => item.sizes === `${size}x${size}`);
  if (!icon) throw new Error(`Missing ${size}x${size} PWA icon`);
  const file = icon.src.split('?')[0].replace(/^\//, '');
  const image = await sharp(file).metadata();
  if (image.width !== size || image.height !== size || image.format !== 'png') {
    throw new Error(`Invalid dimensions or format for ${file}`);
  }
  if (icon.purpose?.includes('maskable') && image.hasAlpha) {
    throw new Error(`Maskable icon must have an opaque background: ${file}`);
  }
}
console.log('PWA_ICON_AUDIT_PASS');
