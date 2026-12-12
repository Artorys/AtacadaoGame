'use strict';
// Gera as animações de andar/correr usadas exclusivamente na Fase 3.
// P1 usa Assets/clarkSprite.png e P2 usa Assets/DexterSprite.png.
// O resultado é gravado em src/p3_assets.js, que é embutido pelo build.cjs.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function loadPng(file) {
  const buf = fs.readFileSync(file);
  let pos = 8, W = 0, H = 0, ct = 6, idats = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { W = data.readUInt32BE(0); H = data.readUInt32BE(4); ct = data.readUInt8(9); }
    if (type === 'IDAT') idats.push(data);
    if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = ct === 6 ? 4 : 3;
  const stride = W * bpp;
  const tmp = Buffer.alloc(H * stride);
  function paeth(a, b, c) {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  }
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], ri = y * (stride + 1) + 1, ro = y * stride;
    for (let i = 0; i < stride; i++) {
      const v = raw[ri + i], a = i >= bpp ? tmp[ro + i - bpp] : 0, b = y > 0 ? tmp[ro - stride + i] : 0, c = (y > 0 && i >= bpp) ? tmp[ro - stride + i - bpp] : 0;
      tmp[ro + i] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + paeth(a, b, c)) & 255;
    }
  }
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = tmp[i * bpp];
    px[i * 4 + 1] = tmp[i * bpp + 1];
    px[i * 4 + 2] = tmp[i * bpp + 2];
    px[i * 4 + 3] = bpp === 4 ? tmp[i * bpp + 3] : 255;
  }
  return { W, H, px };
}

// A folha do Dexter é RGB e tem fundo bege com linhas de grade.
// O flood fill remove apenas o fundo conectado às bordas, preservando detalhes claros internos.
function removeSheetBackground(img) {
  const { W, H, px } = img;
  const isBg = i => {
    if (px[i + 3] < 24) return true;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    return mn > 150 && mx - mn < 50;
  };
  const seen = new Uint8Array(W * H);
  const q = new Int32Array(W * H);
  let qh = 0, qt = 0;
  const push = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const idx = y * W + x;
    if (seen[idx] || !isBg(idx * 4)) return;
    seen[idx] = 1;
    q[qt++] = idx;
  };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
  for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  while (qh < qt) {
    const idx = q[qh++], x = idx % W, y = (idx / W) | 0;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  for (let i = 0; i < W * H; i++) if (seen[i]) px[i * 4 + 3] = 0;
}

function tightBox(img, x0, x1, y0, y1) {
  let minX = x1, maxX = x0, minY = y1, maxY = y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (img.px[(y * img.W + x) * 4 + 3] > 20) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX - minX + 1, maxY - minY + 1];
}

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

// Redimensiona o recorte para um quadro fixo, alinhado ao chão e ancorado pela cabeça
// (assim o corpo não "desliza" quando a passada muda a largura do recorte).
function renderFrame(img, box, scale, outW, outH) {
  const [bx, by, bw, bh] = box;
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  let ax = bw / 2;
  let sum = 0, n = 0;
  const yEnd = by + Math.max(1, Math.round(bh * 0.22));
  for (let y = by; y < yEnd; y++) {
    for (let xx = bx; xx < bx + bw; xx++) {
      if (img.px[(y * img.W + xx) * 4 + 3] > 20) { sum += xx - bx; n++; }
    }
  }
  if (n) ax = sum / n;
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
          const a = cx * cy;
          const si = ((by + yy) * img.W + bx + xx) * 4;
          const al = img.px[si + 3] / 255;
          area += a;
          sumA += al * a;
          sumR += img.px[si] * al * a;
          sumG += img.px[si + 1] * al * a;
          sumB += img.px[si + 2] * al * a;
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

// Recortes verificados nas folhas novas. As linhas de rótulos ficam fora das faixas Y.
const SHEETS = {
  clark: {
    file: 'Assets/clarkSprite.png',
    removeBg: false,
    frame: [128, 118],
    rows: {
      // 6 quadros de passada (a linha tem 4 poses paradas + 6 de caminhada).
      walk: { y: [87, 322], cols: [[680, 803], [876, 983], [1044, 1147], [1211, 1314], [1387, 1487], [1553, 1652]] },
      // A linha "CORRENDO" tem 4 quadros de arranque (quase andando), 5 de
      // sprint e 1 de recuperação no fim. Usamos só o ciclo de sprint.
      run: { y: [431, 643], cols: [[651, 793], [828, 977], [1012, 1166], [1201, 1359], [1403, 1559]] }
    }
  },
  dexter: {
    file: 'Assets/DexterSprite.png',
    removeBg: true,
    frame: [128, 100],
    rows: {
      // Na folha do Dexter a linha tem IDLE (2) + ANDANDO (4) + CORRENDO (4).
      // O recorte antigo pegava quadros de corrida no meio da caminhada.
      // Ordem do ciclo: contato → passagem → contato oposto → passagem.
      walk: { y: [93, 325], cols: [[680, 802], [344, 442], [877, 986], [500, 598]] },
      // Linha "RUNNING": 4 quadros de arranque + 5 de sprint + 1 recuperação.
      run: { y: [435, 650], cols: [[651, 792], [840, 979], [1021, 1170], [1218, 1365], [1420, 1568]] }
    }
  }
};

const out = { clark: {}, dexter: {} };
for (const name in SHEETS) {
  const spec = SHEETS[name];
  const img = loadPng(path.join(__dirname, spec.file));
  if (spec.removeBg) removeSheetBackground(img);
  const [outW, outH] = spec.frame;

  // Caixas justas de todos os quadros da folha.
  const boxes = {};
  let maxW = 1, maxH = 1;
  for (const kind in spec.rows) {
    const row = spec.rows[kind];
    boxes[kind] = row.cols.map(([x0, x1]) => {
      const b = tightBox(img, Math.max(0, x0 - 6), Math.min(img.W - 1, x1 + 6), row.y[0], row.y[1]);
      maxW = Math.max(maxW, b[2]);
      maxH = Math.max(maxH, b[3]);
      return b;
    });
  }

  // P1 mantém a escala 0.5 dos sprites originais. P2 usa uma escala fixa que
  // deixa o personagem com a mesma altura em todos os quadros ao desenhar.
  const scale = name === 'clark' ? Math.min(0.5, outW / maxW, outH / maxH) : Math.min(outW / maxW, outH / maxH);
  for (const kind in boxes) {
    out[name][kind] = boxes[kind].map(b => 'data:image/png;base64,' + renderFrame(img, b, scale, outW, outH).toString('base64'));
  }
  console.log(name, 'walk', out[name].walk.length, 'run', out[name].run.length,
    'frame', outW + 'x' + outH, 'scale', scale.toFixed(4), 'max', maxW + 'x' + maxH);
}

const lines = [
  '// === p3_assets.js ===',
  '// Animacoes de andar/correr da Fase 3 (P1 = clarkSprite.png, P2 = DexterSprite.png).',
  'Object.assign(SRC, {',
  '  "walk3": ' + JSON.stringify(out.clark.walk) + ',',
  '  "run3": ' + JSON.stringify(out.clark.run),
  '});',
  'Object.assign(SRC2, {',
  '  "walk3": ' + JSON.stringify(out.dexter.walk) + ',',
  '  "run3": ' + JSON.stringify(out.dexter.run),
  '});'
];
fs.writeFileSync(path.join(__dirname, 'src', 'p3_assets.js'), lines.join('\n') + '\n', 'utf8');
console.log('Wrote src/p3_assets.js');
