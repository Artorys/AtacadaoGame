'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const srcPath = 'C:/Users/Windows 10/.gemini/antigravity/brain/7c5e8558-e8d7-400e-b75a-35eca4275885/.user_uploaded/media_1796601153050_5b2ba65e.png';
const buf = fs.readFileSync(srcPath);
let pos = 8, W = 0, H = 0, idats = [];
while (pos < buf.length) {
  const len = buf.readUInt32BE(pos);
  const type = buf.toString('ascii', pos + 4, pos + 8);
  const data = buf.subarray(pos + 8, pos + 8 + len);
  if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); }
  if (type === 'IDAT') idats.push(data);
  if (type === 'IEND') break;
  pos += 12 + len;
}
const raw = zlib.inflateSync(Buffer.concat(idats));
const stride = W * 4;
const px = Buffer.alloc(H * stride);
function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
for (let y = 0; y < H; y++) {
  const f = raw[y * (stride + 1)], ri = y * (stride + 1) + 1, ro = y * stride;
  for (let i = 0; i < stride; i++) {
    const v = raw[ri + i], a = i >= 4 ? px[ro + i - 4] : 0, b = y > 0 ? px[ro - stride + i] : 0, c = (y > 0 && i >= 4) ? px[ro - stride + i - 4] : 0;
    px[ro + i] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + paeth(a, b, c)) & 255;
  }
}

// Flood-fill background transparency from borders (near-white or already transparent)
const bg = new Uint8Array(W * H);
const isBgCol = (idx) => {
  const i = idx * 4;
  if (px[i + 3] < 24) return true;
  return px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235;
};
const q = new Int32Array(W * H);
let qh = 0, qt = 0;
const push = (x, y) => {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const idx = y * W + x;
  if (bg[idx]) return;
  if (isBgCol(idx)) { bg[idx] = 1; q[qt++] = idx; }
};
for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
while (qh < qt) {
  const idx = q[qh++], x = idx % W, y = (idx / W) | 0;
  push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
}
for (let i = 0; i < W * H; i++) {
  if (bg[i]) {
    px[i * 4 + 3] = 0;
  }
}

// Helper to encode RGBA buffer as PNG base64
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const rawOut = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    rawOut[y * (w * 4 + 1)] = 0;
    rgba.copy(rawOut, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(rawOut, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function cropBox(x0, y0, x1, y1, floodSeeds = true) {
  // Tighten bounding box by alpha > 0
  let minX = x1, maxX = x0, minY = y1, maxY = y0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (px[(y * W + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const out = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    px.copy(out, y * cw * 4, ((minY + y) * W + minX) * 4, ((minY + y) * W + maxX + 1) * 4);
  }
  // Remove enclosed white holes inside arms/legs by clearing near-white islands touching bottom or disconnected
  return { w: cw, h: ch, buf: encodePng(cw, ch, out) };
}

// Exact sprite coordinates verified from band scan
const R1 = [39, 139], R1C = [[11,54],[75,126],[146,189],[213,255],[290,342],[373,421],[447,492],[519,563],[594,638],[666,709]];
const R2 = [184, 277], R2C = [[9,57],[76,130],[138,190],[201,251],[277,338],[359,418],[436,499],[519,583],[605,669],[688,736]];
const R3 = [322, 429], R3C = [[12,52],[90,142],[171,220],[255,313],[355,397],[438,493],[495,565],[596,649]];
const R4 = [483, 574], R4C = [[12,53],[86,161],[184,259],[268,324],[349,423],[440,503],[523,568],[598,655],[682,732]];
const R5 = [612, 710], R5C = [[11,122],[182,248],[267,333],[354,420],[432,502],[521,593]];
const R6 = [763, 876], R6C = [[5,55],[74,124],[144,194],[214,260],[280,340],[355,416],[430,492]];
const R7 = [926, 1019], R7C = [[6,53],[72,127],[140,200],[213,264],[281,348],[354,416],[425,493],[500,575],[591,652]];

const map = {
  idle: [R1C[0], R1C[1]].map(([a,b]) => cropBox(a, R1[0], b, R1[1])),
  walk: [R1C[2], R1C[3], R1C[4], R1C[5]].map(([a,b]) => cropBox(a, R1[0], b, R1[1])),
  run: [R2C[4], R2C[5], R2C[6], R2C[7], R2C[8]].map(([a,b]) => cropBox(a, R2[0], b, R2[1])),
  jump: [R3C[1], R3C[2], R3C[3], R3C[4]].map(([a,b]) => cropBox(a, R3[0], b, R3[1])),
  crouch: [R3C[5], R3C[6], R3C[7]].map(([a,b]) => cropBox(a, R3[0], b, R3[1])),
  atk: [R4C[1], R4C[2], R4C[4]].map(([a,b]) => cropBox(a, R4[0], b, R4[1])),
  hurt: [R4C[7], R4C[8]].map(([a,b]) => cropBox(a, R4[0], b, R4[1])),
  dead: [cropBox(R5C[0][0], R5[0], R5C[0][1], R5[1])],
  win: [R5C[1], R5C[2], R5C[3], R5C[4], R5C[5]].map(([a,b]) => cropBox(a, R5[0], b, R5[1])),
  heal: [R6C[0], R6C[1], R6C[2]].map(([a,b]) => cropBox(a, R6[0], b, R6[1])),
  cure: [cropBox(R6C[3][0], R6[0], R6C[3][1], R6[1])],
  pick: [R6C[4], R6C[5], R6C[6]].map(([a,b]) => cropBox(a, R6[0], b, R6[1])),
  agil: [R7C[4], R7C[5], R7C[6], R7C[7], R7C[8]].map(([a,b]) => cropBox(a, R7[0], b, R7[1])),
  hface: [cropBox(R1C[0][0], R1[0], R1C[0][1], R1[0] + 44)]
};

const previewDir = 'C:/Users/Windows 10/.gemini/antigravity/brain/7c5e8558-e8d7-400e-b75a-35eca4275885/scratch/p2_preview';
fs.mkdirSync(previewDir, { recursive: true });
const outObj = {};
for (const [k, arr] of Object.entries(map)) {
  outObj[k] = arr.map((f, idx) => {
    if (idx === 0) fs.writeFileSync(path.join(previewDir, k + '_0.png'), f.buf);
    return 'data:image/png;base64,' + f.buf.toString('base64');
  });
  console.log(k, arr.length, 'frames, first:', arr[0].w + 'x' + arr[0].h);
}
fs.writeFileSync(path.join(__dirname, 'src', 'p2_assets.js'), 'const SRC2=' + JSON.stringify(outObj) + ';\n', 'utf8');
console.log('Wrote src/p2_assets.js');
