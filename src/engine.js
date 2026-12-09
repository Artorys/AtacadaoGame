'use strict';

// ===== CANVAS & CONTEXT =====
const c = document.getElementById('c');
const x = c.getContext('2d');
x.imageSmoothingEnabled = false;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===== ASSET LOADING & SPRITE CLEANUP =====
const I = {};
for (const k in SRC) {
  I[k] = SRC[k].map(s => {
    const i = new Image();
    i.src = s;
    return i;
  });
}

const I2 = {};
if (typeof SRC2 !== 'undefined') {
  for (const k in SRC2) {
    I2[k] = SRC2[k].map(s => {
      const i = new Image();
      i.src = s;
      return i;
    });
  }
}

function cleanGridArtifact(img) {
  if (!img || !img.width || img._cleaned) return;
  img._cleaned = true;
  try {
    const cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, cv.width, cv.height);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a > 0 && a < 96) {
        const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
        if (r0 > 140 && g0 > 140 && b0 > 140 && Math.max(r0, g0, b0) - Math.min(r0, g0, b0) < 24) {
          d[i + 3] = 0;
        }
      }
    }
    g.putImageData(id, 0, 0);
    img._cleanCanvas = cv;
  } catch (e) {}
}

const SP = {};
const CLEAN_KEYS = new Set(['xe', 'xs', 'rep', 'rp', 'boss', 'bossa', 'mrev', 'matk', 'mmv', 'box', 'pal', 'wh', 'wv', 'wd', 'wm']);
for (const k in P4S) {
  const img = new Image();
  if (CLEAN_KEYS.has(k)) img.onload = () => cleanGridArtifact(img);
  img.src = P4S[k];
  SP[k] = img;
}
function getSP(k) {
  const im = SP[k];
  if (!im || !im.width) return null;
  if (CLEAN_KEYS.has(k) && !im._cleaned) cleanGridArtifact(im);
  return im._cleanCanvas || im;
}

const P4C_IMG = P4C.map(s => {
  const i = new Image();
  i.src = s;
  return i;
});

// ===== GAME CONSTANTS =====
const OY = 50, FL = 232;
const P2_SCALE = 68 / 100;
const KINDS = [
  ['ARROZ', '#e9e4d2'],
  ['FEIJÃO', '#8a4a2b'],
  ['LEITE', '#4aa3e8'],
  ['FRUTAS', '#e8433f'],
  ['ÓLEO', '#f4c430']
];
const LV = [
  { n: 3, pal: [30], time: 85, spawn: 6, hp: 3, kills: 0, name: 'CORREDOR DE MERCEARIA', short: 'MERCEARIA' },
  { n: 4, pal: [45], time: 110, spawn: 4.5, hp: 5, kills: 0, name: 'DIA DE OFERTA', short: 'OFERTA' },
  { n: 5, pal: [1], time: 180, spawn: 4, hp: 4, kills: 35, name: 'O ESTACIONAMENTO DO ATACADÃO', short: 'ESTACIONAMENTO' },
  { n: 3, pal: [1], time: 180, spawn: 4, hp: 5, kills: 50, name: 'FAZENDA DO CELEIRO', short: 'CELEIRO' }
];
const DIF = ['FÁCIL', 'NORMAL', 'DIFÍCIL', 'MUITO DIFÍCIL', 'IMPOSSÍVEL'];
const DIFF_MULT = [0.7, 1, 1.35, 1.9, 2.6];
const CRATE = { x: 14, w: 54, top: 204 };
const PAL = { x: 424, w: 50 };

// ===== GLOBAL GAME STATE =====
let keys = {}, prev = {};
let keys2 = {}, prev2 = {};
let coop = false;
let state = 'title';
let lv = 0, score = 0;
let H = null, H2 = null, S = null, M = [], shots = [], spits = [], drops = [], shelves = [], pops = [], parts = [];
let walls12 = [];
let time = 0, spawnT = 0, wallClock = 30, wallsReleased = 0;
let reacherOn = false, reacherT = 0;
let inv = [], sel_i = 0, water = 1, coffee = 1;
let pallet = 0, boxes = 0, total = 0, prod = 70, errors = 0, streak = 0;
let flash = 0, flashC = '#fff', shake = 0, t = 0, wait = 0, paused = false;
let pauseStartedAt = 0;
// Pausa de verdade: congela também o timer de sobrevivência da fase 4 (senão dava pra farmar troféu pausado)
function doPause() { if (!paused) { paused = true; pauseStartedAt = Date.now(); } }
function doResume() { if (paused) { paused = false; if (lv === 3 && p4Start) p4Start += Date.now() - pauseStartedAt; } }
let sound = true, ac = null, mg = null, nb = null;
let sel = 0, sub = false, diff = 1, saved = null, endT = 0;
let kills = 0, cutI = 0, cutT = 0, cutDone = false, p4CutDone = false;
let fsPad = 0, mode = 0, vol = 7, dev = 'kb', gp = null, gp2 = null;
let kb = {}, pk = {}, pk2 = {}, ms = {}, tc = {}, pu = {};
let toast = 0, toastT = '', wasCr = false;
let M2 = { x: 0, y: 0, l: 0, r: 0, on: 0, moved: 0, playActive: false };

// Fade transition state
let fadeAlpha = 0, fadeTarget = 0, fadeSpeed = 0.08, fadeCb = null;
function fadeTo(cb, speed = 0.1) {
  fadeSpeed = speed;
  fadeTarget = 1;
  fadeCb = cb;
}

try { saved = JSON.parse(localStorage.getItem('heroi2')); } catch (e) {}
let topOnlyRecord = true; // top global: só mostra o nome de novo se bater o recorde
try {
  const C = JSON.parse(localStorage.getItem('heroi_cfg'));
  if (C) {
    mode = C.mode | 0;
    vol = C.vol ?? 7;
    diff = C.diff ?? 1;
    sound = C.sound !== false;
    if (typeof C.topOnlyRecord === 'boolean') topOnlyRecord = C.topOnlyRecord;
  }
} catch (e) {}
const saveCfg = () => {
  try { localStorage.setItem('heroi_cfg', JSON.stringify({ mode, vol, diff, sound, topOnlyRecord })); } catch (e) {}
};

// ===== SAVE SLOTS & DUAL INVENTORIES / WALLETS =====
function makeEmptyInv() {
  const o = { bombs: 0, mag: 0, shot: 0, korg: 0, fac: 0, sg: { iz: 0, bb: 0, dx: 0, twd: 0 }, sa: { iz: -1, bb: -1, dx: -1, twd: -1 }, eq: { mag: 1, shot: 1, fac: 1 } };
  normalizeInvObj(o);
  return o;
}
function normalizeInvObj(obj, src) {
  if (src) Object.assign(obj, src);
  obj.sg = Object.assign({ iz: 0, bb: 0, dx: 0, twd: 0 }, obj.sg);
  obj.sa = Object.assign({ iz: -1, bb: -1, dx: -1, twd: -1 }, obj.sa);
  obj.eq = Object.assign({ mag: 1, shot: 1, fac: 1 }, obj.eq);
  for (const k of ['mag', 'shot', 'fac']) {
    Object.defineProperty(obj, 'e' + k, {
      get() { return obj[k] && obj.eq[k] ? 1 : 0; },
      enumerable: false,
      configurable: true
    });
  }
}

window.__inv = makeEmptyInv();
window.__inv2 = makeEmptyInv();
window.__fz = 0;
const INV = window.__inv;
const INV2 = window.__inv2;
const getINV = pIdx => pIdx === 1 ? INV2 : INV;

let SHOP_ST = { c: 500, ls: 0 };
let SHOP_ST2 = { c: 500, ls: 0 };
const getST = pIdx => pIdx === 1 ? SHOP_ST2 : SHOP_ST;

let PID = '';
try { PID = localStorage.getItem('heroi_pid') || ''; } catch (e) {}
if (!PID) {
  PID = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  try { localStorage.setItem('heroi_pid', PID); } catch (e) {}
}
let netPartnerId = '';
function rememberPartner(pid) {
  if (!pid || typeof pid !== 'string') return;
  netPartnerId = pid;
  try {
    localStorage.setItem('heroi_last_partner', pid);
    const map = JSON.parse(localStorage.getItem('heroi_partners') || '{}') || {};
    map[pid] = { last: Date.now() };
    localStorage.setItem('heroi_partners', JSON.stringify(map));
  } catch (e) {}
}

function loadPartnerInventory(pid) {
  if (!pid) return false;
  try {
    const d = JSON.parse(localStorage.getItem('heroi_inv_' + pid));
    if (!d) return false;
    if (d.ST2) SHOP_ST2 = d.ST2;
    if (d.INV2) normalizeInvObj(INV2, d.INV2);
    return true;
  } catch (e) { return false; }
}

function savePartnerInventory(pid) {
  if (!pid) return;
  try {
    localStorage.setItem('heroi_inv_' + pid, JSON.stringify({ ST2: SHOP_ST2, INV2, ts: Date.now() }));
  } catch (e) {}
}

try {
  const lj = JSON.parse(localStorage.getItem('heroi_loja'));
  if (lj) {
    SHOP_ST = lj.ST || SHOP_ST;
    normalizeInvObj(INV, lj.INV);
    if (lj.ST2) SHOP_ST2 = lj.ST2;
    if (lj.INV2) normalizeInvObj(INV2, lj.INV2);
  }
} catch (e) {}

function cloneInvData(o) {
  return {
    bombs: o.bombs | 0,
    mag: o.mag | 0,
    shot: o.shot | 0,
    korg: o.korg | 0,
    fac: o.fac | 0,
    sg: { ...o.sg },
    sa: { ...o.sa },
    eq: { ...o.eq }
  };
}

let SL = [null, null, null, null], curSlot = -1, slotMode = '', sS = 0, slotConfirm = -1;
try {
  const a = JSON.parse(localStorage.getItem('heroi_slots'));
  if (Array.isArray(a)) SL = [0, 1, 2, 3].map(i => a[i] || null);
} catch (e) {}
if (!SL.some(Boolean) && saved && saved.lv != null) {
  SL[0] = { lv: saved.lv, score: saved.score || 0, diff, coop: false, ts: Date.now() };
}
if (!saved) saved = { lv: 0, score: 0 };

function persistSlots() {
  try { localStorage.setItem('heroi_slots', JSON.stringify(SL)); } catch (e) {}
}
function persistShop() {
  try {
    localStorage.setItem('heroi_loja', JSON.stringify({
      ST: SHOP_ST, INV: cloneInvData(INV),
      ST2: SHOP_ST2, INV2: cloneInvData(INV2)
    }));
  } catch (e) {}
  if (typeof netPartnerId !== 'undefined' && netPartnerId && typeof netRole !== 'undefined' && netRole === 'host') {
    try { savePartnerInventory(netPartnerId); } catch (e) {}
  }
  if (curSlot >= 0 && SL[curSlot]) {
    SL[curSlot].lv = lv;
    SL[curSlot].score = score;
    SL[curSlot].diff = diff;
    SL[curSlot].ts = Date.now();
    SL[curSlot].ST = { ...SHOP_ST };
    SL[curSlot].INV = cloneInvData(INV);
    SL[curSlot].ST2 = { ...SHOP_ST2 };
    SL[curSlot].INV2 = cloneInvData(INV2);
    SL[curSlot].coop = coop;
    persistSlots();
  }
}
function save(v) {
  saved = v;
  try { localStorage.setItem('heroi2', JSON.stringify(v)); } catch (e) {}
  if (curSlot >= 0 && v) {
    SL[curSlot] = {
      lv: v.lv,
      score: v.score,
      diff,
      coop,
      ts: Date.now(),
      ST: { ...SHOP_ST },
      INV: cloneInvData(INV),
      ST2: { ...SHOP_ST2 },
      INV2: cloneInvData(INV2)
    };
    persistSlots();
  }
}
window.__newgame = () => curSlot >= 0 && !SL[curSlot];

// ===== TOP GLOBAL (Firebase Realtime Database) =====
// COMO LIGAR: no Firebase Console crie um projeto > Realtime Database > crie o banco
// e cole a URL dele aqui no lugar de SEU-PROJETO. Regras do banco:
// { "rules": { "leaderboard": { ".read": true, ".write": true, ".indexOn": ["timeMs"] } } }
// Sem a URL, o top funciona só local, no navegador de cada jogador.
const FB_URL = 'https://heroi-da-reposicao-default-rtdb.firebaseio.com';
const FB_ON = FB_URL.indexOf('SEU-PROJETO') < 0;
let playerName = '';
try { playerName = (localStorage.getItem('heroi_player') || '').slice(0, 12); } catch (e) {}
let topList = [];
let topStatus = FB_ON ? 'carregando...' : 'top local (sem Firebase)';
let p4Start = 0; // início da tentativa na fase 4 (sobrevivência)
const GOLD_TIME = 60000; // 1 minuto vivo na fase 4 = troféu de ouro
let trophyT = 0; // animação do troféu na tela
let goldMin = 0; // último minuto de ouro já celebrado na fase 4
let myBest = 0; // recorde pessoal de sobrevivência na fase 4 (ms)
try { myBest = parseInt(localStorage.getItem('heroi_best') || '0', 10) || 0; } catch (e) {}
function fmtTopTime(ms) { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function askPlayerName() {
  try {
    const n = (window.prompt('Seu nome no top global (só o nome):', playerName || '') || '').trim().slice(0, 12);
    if (n) { playerName = n; localStorage.setItem('heroi_player', n); }
  } catch (e) {}
  return playerName;
}
function loadLocalTop() { try { topList = JSON.parse(localStorage.getItem('heroi_top') || '[]'); } catch (e) { topList = []; } }
function loadTop() {
  loadLocalTop();
  if (!FB_ON) { topStatus = 'top local (sem Firebase)'; return; }
  fetch(FB_URL + '/leaderboard.json?orderBy=%22timeMs%22&limitToLast=10')
    .then(r => r.json()).then(d => {
      if (!d) { topStatus = 'sem tempos ainda'; return; }
      topList = Object.values(d).sort((a, b) => b.timeMs - a.timeMs).slice(0, 10);
      topStatus = 'top global';
    }).catch(() => { topStatus = 'top local (sem conexão)'; });
}
function submitTopTime(ms) {
  if (!playerName) askPlayerName();
  if (!playerName) return;
  if (topOnlyRecord && ms <= myBest) return; // não bateu o recorde: o nome não entra de novo na lista
  myBest = Math.max(myBest, ms);
  try { localStorage.setItem('heroi_best', String(myBest)); } catch (e2) {}
  const e = { name: playerName, timeMs: ms, date: new Date().toISOString().slice(0, 10), mode: DIF[diff] };
  const loc = topList.concat([e]).sort((a, b) => b.timeMs - a.timeMs).slice(0, 10);
  topList = loc;
  try { localStorage.setItem('heroi_top', JSON.stringify(loc)); } catch (e2) {}
  if (FB_ON) fetch(FB_URL + '/leaderboard.json', { method: 'POST', body: JSON.stringify(e) }).then(() => loadTop()).catch(() => {});
}
const MODE_COLOR = { 'FÁCIL': '#7dff9a', 'NORMAL': '#9fb0d8', 'DIFÍCIL': '#ffd23f', 'MUITO DIFÍCIL': '#ff9f43', 'IMPOSSÍVEL': '#ff6b57' };
function drawTopPanel() {
  r(252, 148, 218, 106, '#14121c');
  r(254, 150, 214, 102, '#1b2145');
  txt('TOP GLOBAL · TEMPO VIVO NA FASE 4', 360, 162, 9, '#ffd23f');
  txt(topStatus, 360, 173, 7, '#4ff0d0');
  const show = topList.slice(0, 5);
  if (!show.length) txt('sem tempos ainda — seja o primeiro!', 360, 190, 8, '#9fb0d8');
  show.forEach((e, i) => {
    const mine = playerName && e.name === playerName;
    txt((i + 1) + '. ' + (e.timeMs >= GOLD_TIME ? '★ ' : '') + e.name, 262, 188 + i * 13, 8, mine ? '#7dff9a' : '#fff', 'left');
    txt(fmtTopTime(e.timeMs), 458, 188 + i * 13, 8, mine ? '#7dff9a' : '#ffd23f', 'right');
    if (e.mode) txt(e.mode, 376, 188 + i * 13, 7, MODE_COLOR[e.mode] || '#9fb0d8', 'center');
  });
  txt(playerName ? 'VOCE: ' + playerName + ' · N: trocar nome' : 'N: criar sua conta (so o nome)', 360, 246, 7, '#8fe4ff');
}
function drawTrophy() {
  if (trophyT <= 0) return;
  const bob = Math.abs(Math.sin(t / 5)) * 26; // troféu pulando
  const cx = 240, cy = 140 - bob;
  x.save();
  x.globalAlpha = Math.min(1, (300 - trophyT) / 15, trophyT / 40);
  r(120, 38, 240, 152, 'rgba(8,10,20,0.88)');
  r(121, 39, 238, 150, '#1b2145');
  txt('TROFÉU DE OURO!', 240, 68, 14, '#ffd23f');
  r(cx - 26, cy - 28, 52, 34, '#ffd23f');
  r(cx - 26, cy - 28, 52, 8, '#ffe98a');
  r(cx - 34, cy - 26, 8, 22, '#ffd23f');
  r(cx + 26, cy - 26, 8, 22, '#ffd23f');
  r(cx - 6, cy + 6, 12, 16, '#ffd23f');
  r(cx - 20, cy + 22, 40, 8, '#ffd23f');
  txt('★', cx, cy - 8, 20, '#fff200');
  txt((playerName || 'VOCÊ') + ' SOBREVIVEU ' + goldMin + (goldMin === 1 ? ' MINUTO' : ' MINUTOS'), 240, 168, 9, '#7dff9a');
  txt('NA FASE 4!', 240, 180, 9, '#7dff9a');
  x.restore();
}
loadTop();

let phaseSnap = null;
function takePhaseSnapshot() {
  phaseSnap = {
    lv, score,
    bombs1: INV.bombs | 0, korg1: INV.korg | 0, ST1: { ...SHOP_ST },
    bombs2: INV2.bombs | 0, korg2: INV2.korg | 0, ST2: { ...SHOP_ST2 }
  };
}
function restorePhaseSnapshot() {
  if (!phaseSnap) return;
  score = phaseSnap.score;
  INV.bombs = phaseSnap.bombs1;
  INV.korg = phaseSnap.korg1;
  SHOP_ST = { ...phaseSnap.ST1 };
  INV2.bombs = phaseSnap.bombs2;
  INV2.korg = phaseSnap.korg2;
  SHOP_ST2 = { ...phaseSnap.ST2 };
  persistShop();
}

// ===== AUDIO ENGINE =====

const SFXK = new Audio(SFX_B);
const VD = document.createElement('video');
VD.src = VID;
VD.playsInline = true;
VD.preload = 'auto';
const P4_MUS = new Audio(P4M);
P4_MUS.loop = true;
window.__MUS = P4_MUS;
// CUTSCENE FASE 3 -> 4: vídeo mp4 do usuário (48s, com áudio), embutido como P4VID
const P4V = document.createElement('video');
P4V.src = P4VID;
P4V.playsInline = true;
P4V.preload = 'auto';

const MS = { iz: new Audio(IZ), bb: new Audio(BBM), dx: new Audio(DEXTM), twd: new Audio(TWDM) };
for (const k in MS) MS[k].loop = true;
window.__ms = MS;
let CUR_MS = null;

function vzp(k) {
  if (typeof netEmit === 'function') netEmit('vz', [k]);
  if (!sound || Object.values(VA).some(q => !q.paused && !q.ended)) return;
  const q = VA[k];
  if (!q) return;
  q.volume = Math.min(1, vol / 7);
  q.currentTime = 0;
  const p = q.play();
  p && p.catch && p.catch(() => {});
}

function sfxp(k, v = 1, blk = false) {
  if (typeof netEmit === 'function') netEmit('sfx', [k, v, blk]);
  if (!sound) return;
  const q = SA[k];
  if (!q) return;
  if (blk && !q.paused && !q.ended) return;
  q.volume = Math.min(1, v * vol / 7);
  q.currentTime = 0;
  const p = q.play();
  p && p.catch && p.catch(() => {});
}

let cur = null, mt = 0;
function musicStep() {
  const customStates = ['ready', 'play', 'clear', 'over', 'win', 'p4play', 'p4end', 'ending'];
  CUR_MS = null;
  if (customStates.includes(state) && !paused) {
    for (const k of ['iz', 'bb', 'dx', 'twd']) {
      const p1On = INV.sg[k] && (INV.sa[k] == lv || INV.sa[k] == 4);
      const p2On = coop && INV2.sg[k] && (INV2.sa[k] == lv || INV2.sa[k] == 4);
      if (p1On || p2On) { CUR_MS = k; break; }
    }
  }

  for (const k in MS) {
    if (k === CUR_MS && sound && !paused) {
      MS[k].volume = Math.min(1, (vol / 10) * 0.7);
      if (MS[k].paused) MS[k].play().catch(() => {});
    } else if (!MS[k].paused) {
      MS[k].pause();
    }
  }

  if (state === 'shopcut') {
    VD.muted = !sound;
    VD.volume = sound ? Math.min(1, vol / 10) : 0;
  }

  const silentStates = ['over', 'shopcut', 'slots', 'chapter'];
  let wantMU = null;
  let wantP4 = false;

  if (!CUR_MS && !paused && sound && !silentStates.includes(state)) {
    if (state === 'title' || state === 'exit' || state === 'clear' || state === 'win' || state === 'ending' || state === 'shop') {
      wantMU = 'l';
    } else if (state === 'cut') {
      wantMU = 'k';
    } else if (lv === 3 && (state === 'p4play' || state === 'p4end' || state === 'ready' || state === 'play')) {
      // Música da fase 4 só depois da cutscene em vídeo: 'p4cut' fica fora, senão toca por cima do áudio do vídeo
      wantP4 = true;
    } else if (state === 'ready' || state === 'play') {
      wantMU = ['a', 'b', 'c'][Math.min(lv, 2)];
    }
  }

  const vv = sound ? Math.min(1, (vol / 10) * (wantMU === 'a' || wantMU === 'b' || wantMU === 'c' ? 0.16 : state === 'shop' ? 0.08 : 0.22)) : 0;
  for (const k in MU) MU[k].volume = vv;

  if (wantMU !== cur || paused || !sound || wantMU === null) {
    for (const k in MU) {
      if (k !== wantMU || paused || !sound || wantMU === null) {
        if (!MU[k].paused) MU[k].pause();
      }
    }
    if (wantMU !== cur) {
      cur = wantMU;
      if (wantMU) MU[wantMU].currentTime = 0;
    }
  }
  if (wantMU && !paused && sound && MU[wantMU].paused && mt++ % 15 === 0) {
    const p = MU[wantMU].play();
    p && p.catch && p.catch(() => {});
  }

  if (wantP4 && !paused && sound) {
    P4_MUS.volume = Math.min(1, (vol / 10) * 0.35);
    if (P4_MUS.paused) P4_MUS.play().catch(() => {});
  } else if (!P4_MUS.paused) {
    P4_MUS.pause();
  }
}

function goAudio() {
  try {
    if (!ac) {
      ac = new AudioContext();
      mg = ac.createGain();
      mg.connect(ac.destination);
      nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const Q = nb.getChannelData(0);
      for (let i = 0; i < Q.length; i++) Q[i] = Math.random() * 2 - 1;
    }
    mg.gain.value = vol / 7;
    if (ac.state === 'suspended') ac.resume();
  } catch (e) {}
}

let shopRemoteMute = false; // true while shop.js applies the other player's action
function beep(f, d = 0.1, ty = 'square', when = 0, v = 0.05, sl = 0) {
  if (!sound || !ac) return;
  if (shopRemoteMute) return;
  const T0 = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = ty;
  o.frequency.setValueAtTime(f, T0);
  if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(20, sl), T0 + d);
  g.gain.setValueAtTime(v, T0);
  g.gain.exponentialRampToValueAtTime(0.001, T0 + d);
  o.connect(g).connect(mg || ac.destination);
  o.start(T0);
  o.stop(T0 + d);
}

function nz(d = 0.1, v = 0.05, fr = 1200, to = 0, when = 0, ty = 'bandpass') {
  if (!sound || !ac || !nb) return;
  const T0 = ac.currentTime + when, b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  b.buffer = nb;
  f.type = ty;
  f.frequency.setValueAtTime(fr, T0);
  if (to) f.frequency.exponentialRampToValueAtTime(to, T0 + d);
  g.gain.setValueAtTime(v, T0);
  g.gain.exponentialRampToValueAtTime(0.001, T0 + d);
  b.connect(f).connect(g).connect(mg || ac.destination);
  b.start(T0);
  b.stop(T0 + d);
}

const SFX = {
  mm: () => beep(660, 0.04, 'square', 0, 0.04),
  bk: () => beep(520, 0.09, 'square', 0, 0.05, 300),
  tg: () => beep(880, 0.06, 'triangle', 0, 0.06),
  st: () => nz(0.05, 0.05, 350, 150),
  ld: () => { nz(0.1, 0.08, 220, 80); beep(90, 0.08, 'sine', 0, 0.08, 50); },
  cr: () => nz(0.07, 0.04, 600, 200),
  jp: () => { beep(260, 0.14, 'triangle', 0, 0.06, 620); nz(0.06, 0.03, 1500); },
  at: () => { beep(1900, 0.13, 'square', 0, 0.04, 260); nz(0.05, 0.03, 5000); },
  hu: () => { beep(320, 0.28, 'sawtooth', 0, 0.07, 70); nz(0.18, 0.09, 1000, 200); },
  dr: () => [0, 1, 2].forEach(i => beep(260, 0.08, 'sine', i * 0.11, 0.09, 140)),
  bo: () => { beep(300, 0.45, 'square', 0, 0.04, 1700); nz(0.4, 0.03, 800, 5000); },
  gr: v => { beep(85, 0.45 * v + 0.1, 'sawtooth', 0, 0.07, 45); nz(0.35 * v + 0.1, 0.05, 300, 90); },
  ms: () => nz(0.22, 0.08, 350, 2400),
  mh: () => { beep(210, 0.1, 'square', 0, 0.06, 90); nz(0.08, 0.06, 1200); },
  md: () => { beep(220, 0.7, 'sawtooth', 0, 0.07, 35); nz(0.55, 0.06, 900, 90); },
  mst: d => beep(75, 0.1, 'sine', 0, Math.max(0.01, 0.11 - d / 3000), 40),
  ss: d => nz(0.04, Math.max(0.005, 0.04 - d / 6000), 700, 300),
  sp: (n, sad) => { for (let i = 0; i < n; i++) beep((sad ? 150 : 190) + Math.random() * 90, 0.05, 'square', i * 0.07, 0.022); },
  sg: () => { nz(0.7, 0.04, 900, 250, 0.25, 'lowpass'); beep(230, 0.7, 'sine', 0.25, 0.03, 130); },
  dlg: () => beep(440 + Math.random() * 140, 0.025, 'square', 0, 0.018),
  spit: () => { beep(480, 0.09, 'sine', 0, 0.05, 140); nz(0.09, 0.05, 1200, 300); },
  crack: () => { nz(0.06, 0.07, 900, 150); beep(120, 0.05, 'square', 0, 0.04, 60); },
  quebra: () => { beep(90, 0.4, 'sawtooth', 0, 0.08, 40); nz(0.4, 0.08, 400, 100); },
  fix: () => { beep(523, 0.1, 'square', 0, 0.05); beep(659, 0.1, 'square', 0.08, 0.05); beep(784, 0.14, 'square', 0.16, 0.05); }
};
const jingle = (n, ty = 'square') => n.forEach((f, i) => beep(f, 0.14, ty, i * 0.09));

const CS = {
  1: () => SFX.gr(1), 2: () => SFX.gr(1), 3: () => SFX.gr(0.7),
  4: () => { SFX.at(); SFX.mh(); },
  5: () => { SFX.mst(0); setTimeout(() => SFX.mst(0), 450); setTimeout(() => SFX.mst(0), 900); },
  9: () => SFX.at(),
  13: () => { SFX.at(); SFX.mh(); },
  14: () => { SFX.mst(0); setTimeout(() => SFX.mst(0), 300); }
};
const cutSfx = i => CS[i] && CS[i]();


// ===== INPUT & DUAL GAMEPAD POLLING =====
const D = () => mode == 2 ? (gp ? 'pad' : 'kb') : mode == 1 ? 'kb' : dev;
const rum = (d = 120, s = 0.6, w = 0.3) => {
  if (mode == 1 || !gp) return;
  try { gp.vibrationActuator && gp.vibrationActuator.playEffect('dual-rumble', { duration: d, strongMagnitude: s, weakMagnitude: w }); } catch (e) {}
};

// ===== REMAPPABLE KEYBOARD BINDINGS (P1 / P2) =====
// Each action maps one or more physical KeyboardEvent.code values to the canonical
// key the rest of the game already understands, so all gameplay logic stays intact.
const KEY_ACTIONS = [
  { id: 'up',    canon: 'KeyW',      label: 'CIMA' },
  { id: 'down',  canon: 'KeyS',      label: 'BAIXO' },
  { id: 'left',  canon: 'KeyA',      label: 'ESQUERDA' },
  { id: 'right', canon: 'KeyD',      label: 'DIREITA' },
  { id: 'run',   canon: 'ShiftLeft', label: 'CORRER' },
  { id: 'jump',  canon: 'Space',     label: 'PULAR / ESQUIVA' },
  { id: 'act',   canon: 'KeyE',      label: 'AÇÃO / INTERAGIR' },
  { id: 'atk',   canon: 'KeyJ',      label: 'ATACAR' },
  { id: 'atk2',  canon: 'KeyK',      label: 'ATAQUE 2' },
  { id: 'item',  canon: 'KeyR',      label: 'ITEM / RECARGA' },
  { id: 'heal',  canon: 'KeyQ',      label: 'CURA / ÁGUA' },
  { id: 'boost', canon: 'KeyF',      label: 'TURBO / CAFÉ' },
  { id: 'dance', canon: 'KeyT',      label: 'DANÇAR' },
  { id: 'bomb',  canon: 'KeyB',      label: 'BOMBA' },
  { id: 'korg',  canon: 'KeyV',      label: 'KORG (TEMPO)' }
];
const KEY_DEFAULTS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft'], jump: ['Space'], act: ['KeyE'],
  atk: ['KeyJ'], atk2: ['KeyK'], item: ['KeyR'], heal: ['KeyQ'],
  boost: ['KeyF'], dance: ['KeyT'], bomb: ['KeyB'], korg: ['KeyV']
};
function defaultKeyBinds() {
  const out = {};
  for (const a of KEY_ACTIONS) out[a.id] = (KEY_DEFAULTS[a.id] || []).slice();
  return out;
}
let keyBinds = defaultKeyBinds();
let keycfgSel = 0, keycfgWait = 0, keycfgMsg = '', keycfgMsgT = 0;
let keyQueue = [];
try {
  const K = JSON.parse(localStorage.getItem('heroi_keys'));
  const src = K && K.p1 ? K.p1 : K;
  if (src) for (const a of KEY_ACTIONS) {
    const v = src[a.id];
    if (Array.isArray(v)) keyBinds[a.id] = v.filter(s => typeof s === 'string' && s);
    else if (typeof v === 'string' && v) keyBinds[a.id] = [v];
  }
} catch (e) {}
function saveKeys() {
  try { localStorage.setItem('heroi_keys', JSON.stringify(keyBinds)); } catch (e) {}
}
function keyLabel(code) {
  if (!code) return '—';
  const map = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Space: 'ESPAÇO', ShiftLeft: 'SHIFT ESQ', ShiftRight: 'SHIFT DIR',
    ControlLeft: 'CTRL ESQ', ControlRight: 'CTRL DIR',
    AltLeft: 'ALT ESQ', AltRight: 'ALT DIR',
    Enter: 'ENTER', Escape: 'ESC', Tab: 'TAB', Backspace: 'BACKSPACE',
    Delete: 'DEL', Insert: 'INS', Home: 'HOME', End: 'END',
    PageUp: 'PGUP', PageDown: 'PGDN',
    Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'",
    BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Minus: '-', Equal: '=', Backquote: '`',
    NumpadAdd: 'NUM+', NumpadSubtract: 'NUM-', NumpadMultiply: 'NUM*',
    NumpadDivide: 'NUM/', NumpadDecimal: 'NUM.', NumpadEnter: 'NUM ENTER'
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  return code;
}
function applyKeyMap(raw) {
  const out = {};
  for (const a of KEY_ACTIONS) {
    for (const code of keyBinds[a.id] || []) {
      if (raw[code]) { out[a.canon] = 1; break; }
    }
  }
  return out;
}
function bindKey(idx, code) {
  const a = KEY_ACTIONS[idx];
  if (!a || !code) return;
  const old = (keyBinds[a.id] || [])[0] || null;
  for (const b of KEY_ACTIONS) {
    if (b.id === a.id) continue;
    const arr = keyBinds[b.id] || [];
    const at = arr.indexOf(code);
    if (at >= 0) {
      arr.splice(at, 1);
      if (old && old !== code && !arr.includes(old)) arr.push(old);
    }
  }
  keyBinds[a.id] = [code];
  saveKeys();
  keycfgMsg = keyLabel(code) + ' → ' + a.label;
  keycfgMsgT = 150;
}
function resetKeyBinding(idx) {
  const a = KEY_ACTIONS[idx];
  if (!a) return;
  keyBinds[a.id] = (KEY_DEFAULTS[a.id] || []).slice();
  saveKeys();
  keycfgMsg = 'PADRÃO: ' + a.label;
  keycfgMsgT = 120;
}

function readGamepad(g, out, pl) {
  if (!g) return;
  const b = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5);
  const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  const st = (k, v) => { if (v) out[k] = 1; };
  let hu = b(12), hd = b(13), hl = b(14), hr = b(15);
  if (g.mapping !== 'standard') {
    const h = g.axes[9];
    if (h !== undefined && Math.abs(h) <= 1.1) {
      const q = Math.round((h + 1) * 3.5);
      hu = hu || q == 0 || q == 1 || q == 7;
      hr = hr || q == 1 || q == 2 || q == 3;
      hd = hd || q == 3 || q == 4 || q == 5;
      hl = hl || q == 5 || q == 6 || q == 7;
    }
    if (g.axes.length >= 8) {
      const a6 = g.axes[6] || 0, a7 = g.axes[7] || 0;
      hl = hl || a6 < -0.5; hr = hr || a6 > 0.5; hu = hu || a7 < -0.5; hd = hd || a7 > 0.5;
    }
  }
  st('KeyA', ax < -0.5 || hl);
  st('KeyD', ax > 0.5 || hr);
  st('KeyW', ay < -0.6 || hu);
  st('KeyS', ay > 0.6 || hd);
  st('Space', b(0));
  st('KeyE', b(2));
  st('KeyR', b(3));
  st('KeyJ', pl && b(1));
  st('KeyK', pl && b(3) && lv === 3);
  st('KeyB', pl && b(4) && lv >= 2);
  st('Escape', b(8) || (!pl && b(1)));
  st('KeyP', pl && b(9));
  st('Enter', !pl && b(9));
  st('ShiftLeft', b(7));
  st('KeyQ', b(6));
  st('KeyF', b(5));
  st('KeyT', b(4) && lv < 2);
}

function poll() {
  const gs = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected) : [];
  gp = gs[0] || null;
  gp2 = gs[1] || null;
  pk = {};
  pk2 = {};
  const pl = state === 'play' || state === 'ready';

  if (gp) {
    readGamepad(gp, pk, pl);
    const fb = gp.buttons[10]?.pressed || gp.buttons[11]?.pressed;
    if (fb && !fsPad) toggleFS();
    fsPad = !!fb;
    if (Object.keys(pk).length && mode != 1) { dev = 'pad'; goAudio(); }
  }
  if (gp2) readGamepad(gp2, pk2, pl);

  const kbOn = mode != 2 || !gp, gpOn = mode != 1 && gp;
  const inGame = state === 'play' || state === 'ready' || state === 'shop';

  keys = {};
  const add1 = o => { for (const k in o) if (o[k]) keys[k] = 1; };
  add1(tc);
  if (kbOn) {
    // System keys always pass through: pause, mute, fullscreen, tabs, slots, shop digits.
    for (const k of ['Enter', 'Escape', 'KeyP', 'KeyM', 'Tab', 'KeyG', 'KeyX', 'Delete', 'Backspace', 'Digit1', 'Digit2']) {
      if (kb[k]) keys[k] = 1;
    }
    if (inGame) {
      add1(applyKeyMap(kb));
      add1(ms);
      add1(pu);
    } else {
      // Menu navigation stays on the classic keys even after remapping gameplay.
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyQ', 'KeyR']) {
        if (kb[k]) keys[k] = 1;
      }
    }
  }
  if (gpOn) add1(pk);

  // P2 is the remote online player: the host applies the canonical keys sent by the guest.
  keys2 = {};
  if (coop && typeof netRole !== 'undefined' && netRole === 'host' && typeof remoteKeys2 !== 'undefined' && remoteKeys2) {
    for (const k in remoteKeys2) if (remoteKeys2[k]) keys2[k] = 1;
  }
}

function makePlayerInput(idx) {
  const K = idx === 1 ? keys2 : keys;
  const P = idx === 1 ? prev2 : prev;
  return {
    any: (...a) => a.some(n => K[n]),
    once: (...a) => a.some(n => K[n] && !P[n])
  };
}

// ===== DRAWING HELPERS =====
function r(X, Y, w, h, col) {
  x.fillStyle = col;
  x.fillRect(Math.round(X), Math.round(Y), Math.round(w), Math.round(h));
}
function txt(s, X, Y, sz = 10, col = '#fff', al = 'center') {
  x.font = 'bold ' + sz + 'px monospace';
  x.textAlign = al;
  x.textBaseline = 'alphabetic';
  x.lineWidth = 3;
  x.strokeStyle = '#0b0e18';
  x.strokeText(s, X, Y);
  x.fillStyle = col;
  x.fillText(s, X, Y);
}
function wrapText(s, maxW, sz) {
  x.font = 'bold ' + sz + 'px monospace';
  const words = s.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (x.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function frame(X, Y, w, h) {
  r(X, Y, w, h, '#4b5877');
  r(X + 1, Y + 1, w - 2, h - 2, '#141b2e');
}
function bar(X, Y, w, v, col, label) {
  txt(label, X, Y - 2, 7, '#ffe9b0', 'left');
  r(X, Y, w, 9, '#05070d');
  r(X + 1, Y + 1, Math.round((w - 2) * clamp(v / 100, 0, 1)), 7, col);
  txt(Math.round(v) + '/100', X + w / 2, Y + 8, 8);
}

function put(img, X, Y, h, flip, rot = 0, sx = 1, sy = 1) {
  if (!img || !img.width) return;
  const w = img.width * h / img.height;
  x.save();
  x.translate(X, Y);
  if (rot) x.rotate(rot);
  x.scale((flip ? -1 : 1) * sx, sy);
  x.drawImage(img, -w / 2, -h, w, h);
  x.restore();
}
function shadow(X, Y, w) {
  x.fillStyle = 'rgba(5,6,14,.42)';
  x.beginPath();
  x.ellipse(X, Y, w, w * 0.3, 0, 0, Math.PI * 2);
  x.fill();
}
function spr(img, X, Y, set, flip, sx = 1, sy = 1) {
  if (!img || !img.width) return;
  if (Math.abs(Y - FL) < 14 && lv < 2) {
    x.save();
    x.fillStyle = 'rgba(0,0,0,.16)';
    x.beginPath();
    x.ellipse(X, Y, Math.max(9, img.width * (set == 0 ? 0.58 : 0.42) * 0.28), 3.4, 0, 0, Math.PI * 2);
    x.fill();
    x.restore();
  }
  const k = set == 3 ? 0.5 : set == 0 ? 68 / 118 : set == 1 ? 84 / 202 : 76 / 148;
  const w = img.width * k, h = img.height * k;
  x.save();
  x.translate(Math.round(X), Math.round(Y));
  x.scale((flip ? -1 : 1) * sx, sy);
  x.drawImage(img, -w / 2, -h, w, h);
  x.restore();
}
function sprP2(img, X, Y, flip, sx = 1, sy = 1, customScale = P2_SCALE) {
  if (!img || !img.width) return;
  if (Math.abs(Y - FL) < 14 && lv < 2) {
    x.save();
    x.fillStyle = 'rgba(0,0,0,.16)';
    x.beginPath();
    x.ellipse(X, Y, Math.max(9, img.width * customScale * 0.32), 3.4, 0, 0, Math.PI * 2);
    x.fill();
    x.restore();
  }
  put(img, Math.round(X), Math.round(Y), img.height * customScale, flip, 0, sx, sy);
}

const A = (k, sp = 8) => I[k][(t / sp | 0) % I[k].length];
const A2 = (k, sp = 8) => (I2[k] && I2[k].length) ? I2[k][(t / sp | 0) % I2[k].length] : A(k, sp);

function icon(k, X, Y) {
  const col = KINDS[k][1], o = '#14121c';
  if (k == 0) { r(X - 6, Y - 8, 12, 16, o); r(X - 5, Y - 7, 10, 14, col); r(X - 3, Y - 2, 6, 4, '#1d6b3a'); }
  else if (k == 1) { r(X - 8, Y - 5, 16, 11, o); r(X - 7, Y - 4, 14, 9, col); r(X - 3, Y - 2, 6, 5, '#2b140c'); }
  else if (k == 2) { r(X - 5, Y - 9, 11, 18, o); r(X - 4, Y - 5, 9, 13, '#fff'); r(X - 2, Y - 8, 5, 3, col); r(X - 4, Y - 1, 9, 5, col); }
  else if (k == 3) { r(X - 7, Y - 5, 14, 13, o); r(X - 6, Y - 4, 12, 11, col); r(X, Y - 9, 2, 5, '#5a3b1a'); r(X + 2, Y - 9, 5, 3, '#4cc35a'); }
  else { r(X - 5, Y - 9, 11, 18, o); r(X - 4, Y - 4, 9, 12, col); r(X - 2, Y - 8, 5, 4, '#d8352f'); }
}
function bottle(X, Y) { r(X - 4, Y - 9, 9, 18, '#14121c'); r(X - 3, Y - 5, 7, 13, '#8fe4ff'); r(X - 1, Y - 8, 3, 3, '#1a58c8'); r(X - 3, Y, 7, 3, '#fff'); }
function cup(X, Y) { r(X - 6, Y - 4, 12, 12, '#14121c'); r(X - 5, Y - 3, 10, 10, '#2fbf71'); r(X + 6, Y - 1, 3, 5, '#2fbf71'); r(X - 2, Y - 9, 2, 4, '#fff'); r(X + 2, Y - 8, 2, 3, '#fff'); }
function gun(X, Y) { r(X - 8, Y - 6, 16, 8, '#14121c'); r(X - 7, Y - 5, 14, 6, '#f47b20'); r(X - 3, Y + 1, 5, 8, '#555d78'); r(X + 8, Y - 3, 2, 2, '#f33'); }
function box(X, Y, w, h) { r(X, Y, w, h, '#14121c'); r(X + 1, Y + 1, w - 2, h - 2, '#c28a4c'); r(X + w / 2 - 1, Y + 1, 3, h - 2, '#e0b374'); }

const pop = (s, X, Y, col = '#fff') => pops.push({ s, x: X, y: Y, t: 62, col });
function burst(X, Y, col, n = 12) {
  for (let i = 0; i < n; i++) parts.push({ x: X, y: Y, vx: Math.random() * 4 - 2, vy: -Math.random() * 3.2, t: 30, col });
}

// ===== STORY & RADIO DIALOGUE SYSTEM =====
const CHAPTERS = [
  {
    num: 'CAPÍTULO 1',
    title: 'TURNO DA MADRUGADA',
    place: 'ATACADÃO · CORREDOR DE MERCEARIA',
    goal: 'Reponha 1 palete (30 caixas) sem irritar o Supervisor.',
    lines: [
      '02:15 da manhã. O turno parecia comum até as caixas do estoque começarem a se mexer sozinhas...',
      'Pegue as caixas com [E], combine o símbolo na prateleira e use o leitor [J] contra os invasores!'
    ],
    portrait: 'hface',
    speaker: 'REPOSITOR'
  },
  {
    num: 'CAPÍTULO 2',
    title: 'DIA DE OFERTA',
    place: 'ATACADÃO · SETOR DE HORTIFRUTI & MERCEARIA',
    goal: 'Reponha 45 caixas sob pressão máxima do Supervisor.',
    lines: [
      'As portas vão abrir em minutos e o Supervisor exige 100% de eficiência!',
      'Mais corredores, mais monstros saindo das sombras. Mantenha o foco e a produtividade alta!'
    ],
    portrait: 'face',
    speaker: 'SUPERVISOR'
  },
  {
    num: 'CAPÍTULO 3',
    title: 'CAOS NO ESTACIONAMENTO',
    place: 'ESTACIONAMENTO NOTURNO DO ATACADÃO',
    goal: 'Sobrevivam e derrotem 35 monstros ao lado do Xerife.',
    lines: [
      'Os carrinhos e caixas possuídas invadiram o estacionamento inteiro!',
      'Um misterioso Xerife surge da neblina para lutar lado a lado com vocês. Limpem a área!'
    ],
    portrait: 'p1',
    speaker: 'XERIFE'
  },
  {
    num: 'CAPÍTULO 4',
    title: 'FAZENDA DO CELEIRO',
    place: 'ZOMBIE INVASION · CELEIRO NA MADRUGADA',
    goal: 'Sobreviva às 3 ondas e recupere as 3 Chaves Caveira!',
    lines: [
      'Fugindo do Atacadão, o grupo se abrigou em um antigo celeiro cercado pela névoa da lua cheia...',
      'Agora é tiro em primeira pessoa! Segure as cercas com a Espingarda e o Rifle de Caça!'
    ],
    portrait: 'p1',
    speaker: 'XERIFE'
  }
];

let chapT = 0;
let radioMsg = null, radioQueue = [];
let endSeqT = 0, endPage = 0;

function queueRadio(speaker, portrait, text, dur = 210, col = '#ffd23f') {
  radioQueue.push({ speaker, portrait, text, dur, col, tick: 0 });
}
function clearRadio() { radioMsg = null; radioQueue = []; }
function stepRadio() {
  if (!radioMsg && radioQueue.length) radioMsg = radioQueue.shift();
  if (radioMsg) {
    radioMsg.tick++;
    if (radioMsg.tick <= radioMsg.text.length && radioMsg.tick % 3 === 0) SFX.dlg();
    if (radioMsg.tick > radioMsg.dur) radioMsg = null;
  }
}
function getPortraitImg(id) {
  if (id === 'hface') return I.hface[0];
  if (id === 'hface2') return (I2.hface && I2.hface[0]) || I.hface[0];
  if (id === 'face') return I.face[0];
  if (id === 'p1') return getSP('p1');
  if (id === 'p2') return getSP('p2');
  return null;
}
function drawRadioBox(yPos = 266) {
  if (!radioMsg) return;
  const al = radioMsg.tick < 10 ? radioMsg.tick / 10 : radioMsg.tick > radioMsg.dur - 15 ? (radioMsg.dur - radioMsg.tick) / 15 : 1;
  x.save();
  x.globalAlpha = clamp(al, 0, 1);
  const bx = 26, bw = 428, bh = 46;
  r(bx + 2, yPos + 2, bw, bh, 'rgba(0,0,0,.55)');
  r(bx, yPos, bw, bh, '#0b0e18');
  r(bx + 1, yPos + 1, bw - 2, bh - 2, '#f47b20');
  r(bx + 2, yPos + 2, bw - 4, bh - 4, '#141b2e');
  r(bx + 5, yPos + 5, 36, 36, '#090c18');
  const pim = getPortraitImg(radioMsg.portrait);
  if (pim && pim.width) x.drawImage(pim, bx + 6, yPos + 6, 34, 34);
  txt(radioMsg.speaker, bx + 48, yPos + 14, 8, radioMsg.col, 'left');
  const shown = radioMsg.text.slice(0, Math.min(radioMsg.text.length, Math.floor(radioMsg.tick * 1.3)));
  const lines = wrapText(shown, bw - 58, 8);
  lines.slice(0, 2).forEach((ln, idx) => txt(ln, bx + 48, yPos + 26 + idx * 11, 8, '#eef3ff', 'left'));
  x.restore();
}

function drawChapterCard() {
  const ch = CHAPTERS[lv] || CHAPTERS[0];
  r(0, 0, 480, 320, '#090c18');
  for (let y = 0; y < 320; y += 4) {
    x.fillStyle = 'rgba(255,255,255,0.02)';
    x.fillRect(0, y, 480, 1);
  }
  r(0, 32, 480, 3, '#1d6b3a');
  r(0, 35, 480, 2, '#f47b20');
  r(0, 282, 480, 2, '#f47b20');
  r(0, 284, 480, 3, '#1d6b3a');

  const slide = clamp(chapT / 20, 0, 1);
  x.save();
  x.globalAlpha = slide;
  txt(ch.num + (coop ? ' · MODO CO-OP (2P)' : ''), 240, 74, 12, '#4ff0d0');
  txt(ch.title, 240, 102, 20, '#ffd23f');
  txt(ch.place, 240, 122, 8, '#9fb0d8');

  r(34, 140, 412, 92, '#0b0e18');
  r(35, 141, 410, 90, '#2a355c');
  r(36, 142, 408, 88, '#12182b');

  const pim = getPortraitImg(ch.portrait);
  if (pim && pim.width) {
    r(44, 150, 56, 56, '#090c18');
    x.drawImage(pim, 46, 152, 52, 52);
    txt(ch.speaker, 72, 219, 7, '#ffd23f');
  }

  const fullText = ch.lines.join(' ');
  const typedLen = Math.min(fullText.length, Math.floor(chapT * 1.4));
  const wrapped = wrapText(fullText.slice(0, typedLen), 324, 8.5);
  wrapped.slice(0, 5).forEach((ln, i) => txt(ln, 110, 162 + i * 13, 8.5, '#eef3ff', 'left'));

  r(34, 242, 412, 24, '#102419');
  r(35, 243, 410, 22, '#1d6b3a');
  txt('OBJETIVO: ' + ch.goal, 240, 258, 8.5, '#b8ffcf');

  if ((t % 40) < 25) txt(D() === 'pad' ? 'APERTE A / START PARA CONTINUAR' : 'ENTER / CLIQUE PARA CONTINUAR', 240, 304, 9, '#ffd23f');
  x.restore();
}

// ===== FULLSCREEN & WINDOW HELPERS =====
const isFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function toggleFS() {
  const d = document, e = d.documentElement;
  try {
    if (isFS()) {
      const ex = d.exitFullscreen || d.webkitExitFullscreen;
      ex && ex.call(d);
    } else {
      const f = e.requestFullscreen || e.webkitRequestFullscreen;
      const res = f && f.call(e);
      res && res.catch && res.catch(() => {});
    }
  } catch (er) {}
}
window.__fx = (X, Y, n, col) => burst(X, Y, col, n);
