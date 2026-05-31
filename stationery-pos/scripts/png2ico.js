import { readFileSync, writeFileSync } from 'fs';

const png = readFileSync('icon.png');

const size = 1024;
const w = size >= 256 ? 0 : size;
const h = size >= 256 ? 0 : size;

const header = Buffer.alloc(6 + 16);
let offset = 0;

// ICO header
header.writeUInt16LE(0, offset); offset += 2;  // reserved
header.writeUInt16LE(1, offset); offset += 2;  // type: icon
header.writeUInt16LE(1, offset); offset += 2;  // count: 1

// Directory entry
header.writeUInt8(w, offset); offset += 1;     // width (0 = 256)
header.writeUInt8(h, offset); offset += 1;     // height (0 = 256)
header.writeUInt8(0, offset); offset += 1;     // color count
header.writeUInt8(0, offset); offset += 1;     // reserved
header.writeUInt16LE(1, offset); offset += 2;  // planes
header.writeUInt16LE(32, offset); offset += 2; // bit count
header.writeUInt32LE(png.length, offset); offset += 4; // image size
header.writeUInt32LE(22, offset); offset += 4; // image offset (6 + 16 = 22)

const ico = Buffer.concat([header, png]);
writeFileSync('icon.ico', ico);
console.log('icon.ico generated (' + ico.length + ' bytes)');
