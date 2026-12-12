'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const srcPath = path.join(__dirname, 'Assets', 'SpritesP1.png');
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

// PNG encoder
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
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const rawOut = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    rawOut[y * (w * 4 + 1)] = 0;
    rgba.copy(rawOut, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(rawOut, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))
  ]);
}

// Area-average resize of a tight crop into a canvas, bottom-aligned.
// 'head' anchors the top-of-sprite centroid at the horizontal center so that
// asymmetric poses (pointing, holding boxes) keep the body in place;
// 'center' simply centers the whole crop (used for the lying-down dead pose).
function renderFrame(box, scale, outW, outH, anchor) {
  const [bx, by, bw, bh] = box;
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  let ax = bw / 2;
  if (anchor !== 'center') {
    let sum = 0, n = 0;
    const yEnd = by + Math.max(1, Math.round(bh * 0.22));
    for (let y = by; y < yEnd; y++) {
      for (let xx = bx; xx < bx + bw; xx++) {
        if (px[(y * W + xx) * 4 + 3] > 20) { sum += xx - bx; n++; }
      }
    }
    if (n) ax = sum / n;
  }
  const ox = Math.max(0, Math.min(outW - dw, Math.round(outW / 2 - ax * scale)));
  const oy = outH - dh;
  const out = Buffer.alloc(outW * outH * 4);
  for (let dy = 0; dy < dh; dy++) {
    const sy0 = dy / scale, sy1 = (dy + 1) / scale;
    for (let dx = 0; dx < dw; dx++) {
      const sx0 = dx / scale, sx1 = (dx + 1) / scale;
      let sumA = 0, sumR = 0, sumG = 0, sumB = 0, area = 0;
      const iy0 = Math.floor(sy0), iy1 = Math.ceil(sy1);
      const ix0 = Math.floor(sx0), ix1 = Math.ceil(sx1);
      for (let yy = iy0; yy < iy1; yy++) {
        const cy = Math.min(sy1, yy + 1) - Math.max(sy0, yy);
        if (cy <= 0 || yy < 0 || yy >= bh) continue;
        for (let xx = ix0; xx < ix1; xx++) {
          const cx = Math.min(sx1, xx + 1) - Math.max(sx0, xx);
          if (cx <= 0 || xx < 0 || xx >= bw) continue;
          const a = (cx * cy);
          const si = ((by + yy) * W + bx + xx) * 4;
          const al = px[si + 3] / 255;
          area += a;
          sumA += al * a;
          sumR += px[si] * al * a;
          sumG += px[si + 1] * al * a;
          sumB += px[si + 2] * al * a;
        }
      }
      const di = ((oy + dy) * outW + ox + dx) * 4;
      if (sumA > 0) {
        out[di] = Math.round(sumR / sumA);
        out[di + 1] = Math.round(sumG / sumA);
        out[di + 2] = Math.round(sumB / sumA);
        out[di + 3] = Math.round(sumA / area * 255);
      }
    }
  }
  return encodePng(outW, outH, out);
}

const FRAME_W = 128, FRAME_H = 118;
function frame(box, anchor) {
  const [, , bw, bh] = box;
  const scale = Math.min(0.5, FRAME_W / bw, FRAME_H / bh);
  return 'data:image/png;base64,' + renderFrame(box, scale, FRAME_W, FRAME_H, anchor).toString('base64');
}

// Verified sprite boxes on Assets/SpritesP1.png: [x, y, w, h]
const BOXES = {
  idle: [[36, 87, 99, 236], [193, 88, 99, 235], [348, 87, 99, 236], [503, 88, 98, 235]],
  walk: [[681, 88, 123, 235], [876, 88, 108, 235], [1044, 88, 104, 235],
         [1212, 88, 103, 235], [1387, 87, 101, 236], [1553, 87, 100, 236]],
  // Só o ciclo de sprint (5 quadros). O início da linha é a transição de
  // caminhada para corrida e o último quadro é recuperação; repetidos, travavam a animação.
  run: [[651, 432, 143, 205], [833, 432, 145, 212], [1012, 432, 155, 211],
        [1202, 432, 158, 211], [1403, 431, 157, 212]],
  jump: [[232, 717, 110, 232], [407, 768, 116, 217], [601, 768, 137, 205], [833, 758, 97, 206]],
  crouch: [[1025, 777, 103, 187], [1202, 835, 121, 152], [1390, 861, 125, 134]],
  atk: [[209, 1113, 175, 217], [437, 1117, 173, 214], [629, 1114, 132, 217],
        [819, 1114, 169, 216], [1030, 1114, 145, 216], [1222, 1113, 105, 216]],
  hurt: [[1403, 1113, 95, 217], [1590, 1113, 108, 218]],
  dead: [[34, 1555, 258, 74]],
  win: [[430, 1419, 155, 217], [629, 1419, 153, 217], [830, 1417, 153, 217],
        [1009, 1418, 170, 226], [1206, 1425, 179, 214]],
  heal: [[22, 1802, 112, 226], [182, 1809, 113, 219], [343, 1809, 115, 219]],
  cure: [[506, 1825, 101, 200]],
  pick: [[658, 1851, 140, 163], [833, 1841, 141, 174], [1006, 1849, 143, 165]],
  agil: [[24, 2142, 106, 185], [177, 2166, 125, 162], [331, 2142, 139, 185], [502, 2163, 115, 175],
         [660, 2132, 154, 195], [836, 2122, 133, 205], [1012, 2121, 137, 205], [1169, 2130, 171, 197],
         [1377, 2157, 141, 171]]
};

const outObj = {};
for (const [k, boxes] of Object.entries(BOXES)) outObj[k] = boxes.map(b => frame(b, k === 'dead' ? 'center' : 'head'));

// HUD/dialogue portrait: tight head crop scaled to the original 96x100 hface format
outObj.hface = ['data:image/png;base64,' + renderFrame([44, 87, 85, 104], Math.min(96 / 85, 100 / 104), 96, 100, 'head').toString('base64')];

// The sheet has no dance frames: reuse the celebration poses in the original 133x144 dance format
outObj.dance = BOXES.win.map(box => {
  const [, , bw, bh] = box;
  const scale = Math.min(136 / bh, 133 / bw);
  return 'data:image/png;base64,' + renderFrame(box, scale, 133, 144, 'head').toString('base64');
});

const lines = Object.entries(outObj).map(([k, arr]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(arr));
fs.writeFileSync(path.join(__dirname, 'src', 'p1_assets.js'), 'Object.assign(SRC, {\n' + lines.join(',\n') + '\n});\n', 'utf8');

for (const [k, arr] of Object.entries(outObj)) console.log(k, arr.length, 'frames');
console.log('Wrote src/p1_assets.js');
