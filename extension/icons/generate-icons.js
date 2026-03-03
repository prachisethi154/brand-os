// Generate simple PNG icons for the extension using raw pixel data
const fs = require('fs');

function createPNG(size) {
  // Create a simple PNG with a dark rounded square and "B" letterform
  // Using minimal PNG format

  const { createCanvas } = (() => {
    // Use a pure-JS approach: create SVG and note it for manual conversion
    // For now, create simple colored PNGs using raw buffer manipulation
    return { createCanvas: null };
  })();

  // Create a minimal 1x1 PNG as placeholder, then we'll use SVG
  // Actually let's create proper SVG icons and note in manifest
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" rx="${size * 0.25}" fill="#1a1a1a"/>
  <g transform="translate(${size * 0.15}, ${size * 0.15})" stroke="white" stroke-width="${size * 0.06}" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="0" y="0" width="${size * 0.28}" height="${size * 0.28}" rx="${size * 0.04}"/>
    <rect x="${size * 0.42}" y="0" width="${size * 0.28}" height="${size * 0.28}" rx="${size * 0.04}"/>
    <rect x="0" y="${size * 0.42}" width="${size * 0.28}" height="${size * 0.28}" rx="${size * 0.04}"/>
    <circle cx="${size * 0.56}" cy="${size * 0.56}" r="${size * 0.14}"/>
  </g>
</svg>`;

  return svg;
}

// Write SVG icons (Chrome supports SVG in manifest v3 for some icon fields)
// But for best compat, we'll just create the SVGs and note they work as placeholders
for (const size of [16, 48, 128]) {
  fs.writeFileSync(`icon${size}.svg`, createPNG(size));
}

// Create a minimal valid PNG for each size (single-color square)
function createMinimalPNG(size, r, g, b) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // color type RGB
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdr = createChunk('IHDR', ihdrData);

  // IDAT chunk - raw pixel data
  const rawData = [];
  for (let y = 0; y < size; y++) {
    rawData.push(0); // filter byte
    for (let x = 0; x < size; x++) {
      rawData.push(r, g, b);
    }
  }

  const { deflateSync } = require('zlib');
  const compressed = deflateSync(Buffer.from(rawData));
  const idat = createChunk('IDAT', compressed);

  // IEND chunk
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = crc32(Buffer.concat([typeBuffer, data]));
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

for (const size of [16, 48, 128]) {
  const png = createMinimalPNG(size, 26, 26, 26); // #1a1a1a
  fs.writeFileSync(`icon${size}.png`, png);
}

console.log('Icons generated: icon16.png, icon48.png, icon128.png');
