import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const sourcePath = path.join(root, 'docs/icon-source.png');
const { data, info } = await sharp(sourcePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const width = info.width;
const height = info.height;
const channels = info.channels;

// The supplied artwork paints its transparency checkerboard into RGB. Flood the
// checkerboard from the image border (and drop large enclosed checker holes)
// to rebuild a real alpha channel while keeping the white character intact.
const pixels = width * height;
const backgroundLike = new Uint8Array(pixels);
for (let index = 0; index < pixels; index++) {
  const i = index * channels;
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  const saturation = Math.max(r, g, b) - Math.min(r, g, b);
  const luminance = (r + g + b) / 3;
  if (saturation <= 10 && luminance >= 100 && luminance <= 245)
    backgroundLike[index] = 1;
}

const visited = new Uint8Array(pixels);
const transparent = new Uint8Array(pixels);
const queue = new Int32Array(pixels);

function flood(seedIndices) {
  let head = 0;
  let tail = 0;
  for (const seed of seedIndices) {
    if (backgroundLike[seed] && !visited[seed]) {
      visited[seed] = 1;
      queue[tail++] = seed;
    }
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    const neighbors = [
      x > 0 ? index - 1 : -1,
      x + 1 < width ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y + 1 < height ? index + width : -1,
    ];
    for (const neighbor of neighbors) {
      if (neighbor < 0 || visited[neighbor] || !backgroundLike[neighbor])
        continue;
      visited[neighbor] = 1;
      queue[tail++] = neighbor;
    }
  }
  return Array.from(queue.subarray(0, tail));
}

const borderSeeds = [];
for (let x = 0; x < width; x++) {
  borderSeeds.push(x, (height - 1) * width + x);
}
for (let y = 0; y < height; y++) {
  borderSeeds.push(y * width, y * width + width - 1);
}
for (const index of flood(borderSeeds))
  transparent[index] = 1;

// Remove enclosed checkerboard pockets (the hole inside the ahoge loop) while
// keeping small neutral details such as eyelashes and highlights inside the art.
for (let index = 0; index < pixels; index++) {
  if (!backgroundLike[index] || visited[index])
    continue;
  const component = flood([index]);
  if (component.length >= 500) {
    for (const member of component)
      transparent[member] = 1;
  }
}

let minX = width;
let minY = height;
let maxX = 0;
let maxY = 0;
const rgba = Buffer.alloc(pixels * 4);
for (let index = 0; index < pixels; index++) {
  const si = index * channels;
  const di = index * 4;
  rgba[di] = data[si];
  rgba[di + 1] = data[si + 1];
  rgba[di + 2] = data[si + 2];
  rgba[di + 3] = transparent[index] ? 0 : 255;
  if (!transparent[index]) {
    const x = index % width;
    const y = (index / width) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}

const cropped = await sharp(rgba, { raw: { width, height, channels: 4 } })
  .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
  .png()
  .toBuffer();
const master = await sharp(cropped)
  .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9 })
  .toBuffer();

await mkdir(path.join(root, 'src/web/src/assets'), { recursive: true });
await writeFile(path.join(root, 'docs/icon.png'), master);
await sharp(master).resize(256, 256).png({ compressionLevel: 9 }).toFile(path.join(root, 'src/web/src/assets/shiro-icon.png'));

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
await writeFile(path.join(root, 'src/ShiroView.ico'), Buffer.concat([header, ...images]));
console.log(`Icon rebuilt from ${path.basename(sourcePath)}: crop=${maxX - minX + 1}x${maxY - minY + 1}, ICO=${sizes.length} sizes`);
