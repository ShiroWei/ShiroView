import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#eef4fd"/>
    </linearGradient>
    <linearGradient id="media" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7c8e9"/>
      <stop offset="0.48" stop-color="#c5b3ef"/>
      <stop offset="1" stop-color="#6ac9f3"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="3" stdDeviation="3.2" flood-color="#5576aa" flood-opacity="0.28"/>
    </filter>
  </defs>
  <rect x="14" y="7" width="68" height="82" rx="17" fill="url(#paper)" stroke="#d8e3f4" stroke-width="2" filter="url(#glow)"/>
  <rect x="23" y="19" width="50" height="43" rx="11" fill="url(#media)"/>
  <path d="M42.5 30.5 L60.5 40.5 L42.5 50.5 Z" fill="#ffffff" opacity="0.98"/>
  <circle cx="29" cy="74" r="2.5" fill="#c3d5ef"/>
  <circle cx="38" cy="74" r="2.5" fill="#c3d5ef"/>
  <circle cx="47" cy="74" r="2.5" fill="#c3d5ef"/>
  <circle cx="56" cy="74" r="2.5" fill="#c3d5ef"/>
  <circle cx="65" cy="74" r="2.5" fill="#c3d5ef"/>
</svg>`;
const master = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
await mkdir(path.join(root, 'src/web/src/assets/file-icons'), { recursive: true });
await writeFile(path.join(root, 'src/web/src/assets/file-icons/video.png'), master);
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const images = [];
for (const size of sizes)
  images.push(await sharp(master).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer());
const headerSize = 6 + 16 * images.length;
const header = Buffer.alloc(headerSize);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = headerSize;
images.forEach((image, index) => {
  const size = sizes[index];
  const entry = 6 + index * 16;
  header.writeUInt8(size === 256 ? 0 : size, entry);
  header.writeUInt8(size === 256 ? 0 : size, entry + 1);
  header.writeUInt8(0, entry + 2);
  header.writeUInt8(0, entry + 3);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(image.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += image.length;
});
await mkdir(path.join(root, 'installer/icons'), { recursive: true });
await writeFile(path.join(root, 'installer/icons/video.ico'), Buffer.concat([header, ...images]));
console.log('video icon generated', master.length, images.length);