'use strict';

function palTop() {
  const n = pallet < LV[lv].pal.length ? Math.ceil(boxes / LV[lv].pal[pallet] * 9) : 9;
  return FL - 8 - Math.ceil(n / 3) * 11;
}

function makePlayer12(idx, startX) {
  return {
    idx, x: startX, y: FL, vy: 0, f: 1, hp: 100, en: 100, inv: 0,
    act: '', at: 0, cd: 0, mv: 0, run: false, crouch: false, agil: 0,
    dt: 0, sx: 1, sy: 1, wasCr: false,
    invBox: [], sel_i: 0, water: 1, coffee: 1,
    down: false
  };
}

function activePlayers12() {
  return coop && H2 ? [H, H2] : [H];
}

function syncLegacyP1() {
  if (!H) return;
  inv = H.invBox;
  sel_i = H.sel_i;
  water = H.water;
  coffee = H.coffee;
}

function initPhase12() {
  const L = LV[lv];
  H = makePlayer12(0, coop ? 88 : 96);
  H2 = coop ? makePlayer12(1, 118) : null;
  S = { x: 360, f: -1, mood: 'idle', mt: 0, say: '', st: 0, anger: 0, press: 6 };
  M = [];
  shots = [];
  drops = [];
  pops = [];
  parts = [];
  const xs = { 3: [130, 224, 318], 4: [122, 200, 278, 356], 5: [112, 176, 240, 304, 368] }[L.n];
  shelves = xs.map((X, k) => ({ x: X, k, count: 0, popT: 0 }));
  kills = 0;
  time = Math.round(L.time * [1.3, 1, 0.8, 0.6, 0.45][diff]);
  syncLegacyP1();
  pallet = 0;
  boxes = 0;
  total = 0;
  prod = 70;
  errors = 0;
  streak = 0;
  flash = 0;
  spawnT = 4;
  walls12 = lv === 1 ? [
    { x: 8, w: 108, cx: 62, st: 0, crack: 0, warnT: 0, cd: 0, repair: 0 },
    { x: 128, w: 108, cx: 182, st: 0, crack: 0, warnT: 0, cd: 0, repair: 0 },
    { x: 248, w: 108, cx: 302, st: 0, crack: 0, warnT: 0, cd: 0, repair: 0 },
    { x: 368, w: 104, cx: 420, st: 0, crack: 0, warnT: 0, cd: 0, repair: 0 }
  ] : [];
  spits = [];
  wallClock = 30;
  wallsReleased = 0;
  reacherOn = false;
  reacherT = 0;
  paused = false;
  wait = 110;
  S.st = 0;
  H._firstMonsterBeat = false;
  H._crateBounce = 0;
  clearRadio();
  say('Meta: ' + L.pal.length + ' palete de ' + L.pal[0] + ' caixas!', 'point', 110);
  if (lv === 0) {
    queueRadio('SUPERVISOR', 'face', coop
      ? 'Turno começou! Os dois repositores: peguem as caixas e trabalhem em equipe!'
      : 'Turno começou! Pegue as caixas ali na esquerda e reponha sem errar!', 210, '#ff9f43');
  } else if (lv === 1) {
    queueRadio('SUPERVISOR', 'face', 'Dia de Oferta! 4 corredores hoje — quero essa loja impecável!', 200, '#ff9f43');
    queueRadio('SUPERVISOR', 'face', 'E cuidado: as paredes dessa loja racham! Se rachar, segure [E] perto dela pra REFORMAR antes que um monstro saia!', 280, '#ff8a75');
  }
}

function say(m, mood, d = 100) {
  SFX.sp(Math.min(10, m.length / 3 | 0), mood === 'sad');
  if (mood === 'sad') SFX.sg();
  S.say = m;
  S.st = d;
  S.mood = mood;
  S.mt = Math.min(d, 90);
}

function scold(m, mood, a) {
  say(m, mood);
  S.anger += a * DIFF_MULT[diff];
  if (S.anger >= 100) {
    S.anger = 0;
    time -= 10;
    pop('-10s BRONCA!', 240, 70, '#ff6b57');
    shake = 9;
    jingle([196, 147, 98], 'sawtooth');
  }
}


// ===== ETAPA 2 — PAREDE QUEBRADA (fase 2) + CUSPE =====
const WALL_TOP = 54, WALL_BOT = 100, WALL_CD = 1500; // contagem de 25s (1500 frames)
function wallsInDanger() { return walls12.filter(w => w.st === 1 || w.st === 2).length; }
function maxWallsDanger() { return ((LV[1].time - time) > 60 || wallsReleased > 0) ? 2 : 1; }
function crackWall(w, why) {
  if (!w || w.st !== 0 || wallsInDanger() >= maxWallsDanger()) return false;
  w.st = 1; w.warnT = 0; w.crack = 0.05;
  pop('A PAREDE ESTÁ RACHANDO!', w.cx, 104, '#ff8a75');
  say('Parede rachando! Segure [E] perto dela pra REFORMAR!', 'sad', 130);
  SFX.crack(); shake = Math.max(shake, 4);
  for (let i = 0; i < 10; i++) parts.push({ x: w.cx + (Math.random() - 0.5) * w.w, y: WALL_TOP + 6 + Math.random() * 10, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.8, t: 40, col: '#cfc8b4' });
  return true;
}
function releaseWall(w) {
  w.st = 3; w.repair = 0;
  wallsReleased++;
  const kr = Math.random();
  let kind = 'nrm';
  if (kr < 0.25) kind = 'run'; else if (kr < 0.40) kind = 'tank'; else if (kr < 0.60) kind = 'chg';
  const kHp = kind === 'run' ? Math.max(1, Math.ceil(LV[1].hp * 0.4)) : kind === 'tank' ? Math.ceil(LV[1].hp * 2.5) : LV[1].hp;
  const kSp = (0.85 + Math.random() * 0.3) * (kind === 'run' ? 1.6 : kind === 'tank' ? 0.55 : 1);
  const px = clamp(w.cx, 30, 450);
  M.push({ x: px, f: (H && H.x > px) ? 1 : -1, hp: kHp, maxHp: kHp, st: 'chase', t: 0, cd: 60, goal: px, high: false, kind, sp: kSp, dmg: kind === 'tank' ? 2 : 1, dashCd: 0, spitCd: 120, sx: kind === 'run' ? 0.85 : kind === 'tank' ? 1.25 : 1, sy: kind === 'run' ? 0.85 : kind === 'tank' ? 1.25 : 1, filter: kind === 'run' ? 'hue-rotate(-45deg) saturate(2.5) brightness(1.1)' : kind === 'tank' ? 'hue-rotate(220deg) saturate(0.8) brightness(0.7)' : kind === 'chg' ? 'hue-rotate(45deg) saturate(2.5) brightness(1.15)' : '' });
  burst(px, FL - 40, '#8a6a3f', 22);
  for (let i = 0; i < 14; i++) parts.push({ x: px + (Math.random() - 0.5) * 60, y: WALL_TOP + 10 + Math.random() * 30, vx: (Math.random() - 0.5) * 2, vy: 0.5 + Math.random() * 1.5, t: 50, col: i % 2 ? '#cfc8b4' : '#8a6a3f' });
  pop('MONSTRO LIBERADO!', px, 110, '#ff6b57');
  say('Um monstro saiu da parede! Reformem ela com [E]!', 'sad', 140);
  SFX.quebra(); SFX.gr(1); shake = 10; flash = 12; flashC = '#f33';
}
function fixWall(w) {
  w.st = 0; w.crack = 0; w.warnT = 0; w.cd = 0; w.repair = 0;
  score += 100;
  pop('PAREDE REFORMADA! +100', w.cx, 104, '#7dff9a');
  say('Boa! Parede consertada!', 'point', 90);
  SFX.fix();
  for (let i = 0; i < 12; i++) parts.push({ x: w.cx + (Math.random() - 0.5) * w.w, y: WALL_TOP + 6 + Math.random() * 30, vx: (Math.random() - 0.5) * 1, vy: -0.5 - Math.random(), t: 30, col: '#7dff9a' });
}
const nearDamagedWall = pl => lv === 1 ? walls12.find(w => w.st > 0 && Math.abs(pl.x - w.cx) < w.w / 2 + 14) : null;
const reacherActive = () => lv === 1 && walls12.some(w => w.st === 3);
function drawReacher12() {
  if (lv !== 1) return;
  if (reacherActive()) {
    const fr = (t / 10 | 0) % 6;
    r(434, 54, 44, 52, 'rgba(10,10,14,.88)');
    x.save(); x.strokeStyle = '#ff6b57'; x.lineWidth = 2; x.strokeRect(434.5, 54.5, 44, 52); x.restore();
    if (REACHER_SHEET.width) x.drawImage(REACHER_SHEET, fr * 101, 0, 101, 92, 436, 56, 40, 36);
    txt('VEJA BEM!', 456, 102, 7, '#ff6b57');
  }
  if (reacherT > 0) {
    const a = reacherT > 120 ? (150 - reacherT) / 30 : reacherT < 30 ? reacherT / 30 : 1;
    x.save(); x.globalAlpha = clamp(a, 0, 1);
    r(40, 100, 400, 120, 'rgba(8,10,22,.72)');
    if (REACHER_PANEL.width) x.drawImage(REACHER_PANEL, 50, 110, 380, 100);
    x.restore();
  }
}
function updateWalls12() {
  if (lv !== 1 || window.__fz > 0) return;
  if ((wallClock -= 1 / 60) <= 0) {
    wallClock = 40 + Math.random() * 10;
    const whole = walls12.filter(w => w.st === 0);
    if (whole.length) crackWall(whole[Math.random() * whole.length | 0], 'tempo');
  }
  for (const w of walls12) {
    if (w.st === 1) {
      w.warnT++;
      w.crack = Math.min(1, w.warnT / 300);
      if (w.warnT % 6 === 0) parts.push({ x: w.x + Math.random() * w.w, y: WALL_TOP + 4, vx: (Math.random() - 0.5) * 0.4, vy: 0.3 + Math.random() * 0.7, t: 46, col: '#cfc8b4' });
      const iv = Math.max(18, Math.round(90 - w.crack * 72));
      if (w.warnT % iv === 0) SFX.crack();
      if (w.warnT % 30 === 0) shake = Math.max(shake, 2);
      if (w.warnT >= 300) { w.st = 2; w.cd = WALL_CD; pop('PAREDE QUEBRADA! 25s!', w.cx, 104, '#ff6b57'); SFX.quebra(); shake = Math.max(shake, 6); }
    } else if (w.st === 2) {
      w.cd--;
      w.crack = 1;
      if (t % 4 === 0) parts.push({ x: w.x + Math.random() * w.w, y: WALL_TOP + 4, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.9, t: 46, col: '#cfc8b4' });
      if (w.cd % 24 === 0) SFX.crack();
      if (w.cd % 45 === 0) shake = Math.max(shake, 2);
      if (w.cd <= 0) releaseWall(w);
    } else if (w.st === 3) {
      if (t % 20 === 0) parts.push({ x: w.x + Math.random() * w.w, y: WALL_TOP + 4, vx: (Math.random() - 0.5) * 0.4, vy: 0.3 + Math.random() * 0.6, t: 46, col: '#8a6a3f' });
    }
  }
  // REACHER: aparece quando um buraco abre (parede liberada), some quando todos os buracos são tapados
  const wasOn = reacherOn;
  reacherOn = reacherActive();
  if (reacherOn && !wasOn) {
    reacherT = 150;
    pop('O REACHER CHEGOU! VEJA BEM!', 240, 130, '#ff6b57');
    SFX.quebra(); SFX.gr(1);
    vzp('r1');
  } else if (!reacherOn && wasOn) {
    pop('O REACHER FOI EMBORA!', 240, 130, '#7dff9a');
    vzp('r2');
  }
  if (reacherT > 0) reacherT--;
}
function drawWalls12() {
  if (lv !== 1 || !walls12.length) return;
  for (const w of walls12) {
    const y0 = WALL_TOP, y1 = WALL_BOT, cx = w.cx;
    if (w.st === 1 || w.st === 2) {
      x.save();
      x.strokeStyle = '#4a3421'; x.lineWidth = 1.5;
      const n = 2 + Math.round(w.crack * 4);
      for (let i = 0; i < n; i++) {
        const sx0 = w.x + 8 + ((i * 29 + 13) % (w.w - 16));
        const len = (y1 - y0 - 10) * (0.3 + 0.7 * w.crack);
        x.beginPath(); x.moveTo(sx0, y0 + 4);
        let yy = y0 + 4, xx = sx0;
        while (yy < y0 + 4 + len) { xx += Math.sin(i * 7 + yy * 0.6) * 3.5; yy += 7; x.lineTo(xx, yy); }
        x.stroke();
      }
      x.restore();
      if (w.st === 2) {
        const f = clamp(w.cd / WALL_CD, 0, 1);
        r(w.x + 4, y0 + 2, w.w - 8, 6, '#300');
        r(w.x + 4, y0 + 2, (w.w - 8) * f, 6, f < 0.32 ? '#ff3b30' : '#ff8a75');
        r(cx - 16, y0 + 10, 32, 12, 'rgba(20,18,28,.85)');
        txt(Math.ceil(w.cd / 60) + 's', cx, y0 + 19, 9, '#fff');
        if (w.cd <= 480) {
          const p = 0.25 + 0.25 * Math.sin(t / 6);
          x.save(); x.globalAlpha = p + 0.15;
          x.strokeStyle = '#ff3b30'; x.lineWidth = 3;
          x.strokeRect(w.x - 2, y0 - 2, w.w + 4, (y1 - y0) + 4);
          x.globalAlpha = p * 0.5; x.fillStyle = '#ff3b30';
          x.fillRect(w.x, y0, w.w, y1 - y0);
          x.restore();
        }
      } else if (t % 40 < 24) {
        r(cx - 8, y0 + 10, 16, 14, 'rgba(20,18,28,.85)');
        txt('!', cx, y0 + 21, 12, '#ff8a75');
      }
    }
    if (w.st === 3) {
      x.save();
      x.fillStyle = '#241708';
      x.beginPath();
      x.moveTo(w.x + 14, y0 + 8);
      x.lineTo(w.x + w.w * 0.35, y0 + 2); x.lineTo(w.x + w.w * 0.6, y0 + 10); x.lineTo(w.x + w.w - 12, y0 + 4);
      x.lineTo(w.x + w.w - 6, y1 - 10); x.lineTo(w.x + w.w * 0.65, y1 - 2); x.lineTo(w.x + w.w * 0.4, y1 - 12); x.lineTo(w.x + 8, y1 - 4);
      x.closePath(); x.fill();
      x.restore();
      r(cx - 24, y0 + 10, 48, 12, 'rgba(20,18,28,.85)');
      txt('BURACO!', cx, y0 + 19, 8, '#ffb37d');
    }
    if (w.repair > 0 && w.st > 0) {
      r(w.x + 4, y1 + 2, w.w - 8, 5, '#14121c');
      r(w.x + 4, y1 + 2, (w.w - 8) * clamp(w.repair / 300, 0, 1), 5, '#7dff9a');
    }
  }
}

const nearCrateP = pl => lv < 2 && pl.x < CRATE.x + CRATE.w + 26;
const nearShelfP = pl => shelves.find(s => Math.abs(s.x - pl.x) < 26);
const nearCrate = () => H && nearCrateP(H);
const nearShelf = () => H && nearShelfP(H);

function interactP(pl) {
  // Check co-op revive first!
  if (coop) {
    const partner = pl.idx === 0 ? H2 : H;
    if (partner && partner.down && Math.abs(partner.x - pl.x) < 32 && Math.abs(partner.y - pl.y) < 32) {
      partner.down = false;
      partner.hp = 45;
      partner.en = 60;
      partner.inv = 90;
      partner.act = 'heal';
      partner.at = 24;
      burst(partner.x, partner.y - 30, '#7dff9a', 18);
      pop('REVIVEU!', partner.x, partner.y - 60, '#7dff9a');
      SFX.dr();
      return;
    }
  }

  if (nearCrateP(pl)) {
    if (pl.invBox.length >= 3) {
      pop('Mãos cheias!', pl.x + 20, 140, '#ffd23f');
      return;
    }
    if (pl.en < 8) {
      pop('Sem energia: beba água', pl.x, 140, '#ff6b57');
      return;
    }
    const want = shelves.map(s => s.k);
    const k = want[Math.random() * want.length | 0];
    pl.invBox.push(k);
    pl.act = 'pick';
    pl.at = 14;
    pl.sx = 1.15;
    pl.sy = 0.85;
    H._crateBounce = 10;
    beep(520, 0.08);
    beep(780, 0.08, 'square', 0.06);
    pop('CAIXA DE ' + KINDS[k][0], pl.x + 20, 140);
    return;
  }

  const s = nearShelfP(pl);
  if (!s || !pl.invBox.length) return;
  pl.act = 'pick';
  pl.at = 16;
  pl.sx = 0.9;
  pl.sy = 1.14;
  let i = pl.invBox.indexOf(s.k);
  const chosen = pl.invBox[pl.sel_i];
  if (chosen === s.k) i = pl.sel_i;
  if (chosen === s.k) {
    pl.invBox.splice(i, 1);
    s.count++;
    s.popT = 16;
    streak++;
    const add = 5, mult = prod >= 90 ? 2 : 1;
    total += add;
    boxes += add;
    score += 150 * mult;
    time += 2;
    prod = Math.min(100, prod + 12);
    pl.en = Math.max(0, pl.en - 6);
    S.anger = Math.max(0, S.anger - 15);
    pop('+' + 150 * mult + (mult > 1 ? ' x2' : '') + '  +2s', s.x, 90, '#7dff9a');
    burst(s.x, 150, '#7dff9a');
    jingle([784, 1047], 'square');
    if (boxes >= LV[lv].pal[pallet]) {
      pallet++;
      boxes = 0;
      score += 500;
      pop('PALETE COMPLETO! +500', 240, 110, '#ffd23f');
      jingle([523, 659, 784, 1047], 'square');
      vzp('b');
      if (pallet < LV[lv].pal.length) say('Próximo palete!', 'point');
    }
    if (streak % 3 === 0) {
      pl.coffee++;
      pop('+1 AGILIDADE', s.x, 106, '#4ff0d0');
    }
  } else {
    errors++;
    streak = 0;
    time -= 5;
    prod = Math.max(0, prod - 18);
    const ed = Math.round((3 + errors * 2) * DIFF_MULT[diff]);
    pl.hp = Math.max(coop ? 1 : 0, pl.hp - ed);
    shake = 6;
    SFX.hu();
    vzp('a');
    rum(200, 0.6, 0.4);
    pop('PRATELEIRA ERRADA -5s', s.x, 90, '#ff6b57');
    pop('BRONCA -' + ed + ' VIGOR', pl.x, 120, '#ff8a75');
    flash = 14;
    flashC = '#f33';
    beep(150, 0.3, 'sawtooth');
    scold(i >= 0 ? 'Selecione a caixa certa!' : 'Lugar errado!', 'sad', 25);
    if (lv === 1) { const whole = walls12.filter(w => w.st === 0); if (whole.length) crackWall(whole[Math.random() * whole.length | 0], 'erro'); }
  }
  pl.sel_i = Math.min(pl.sel_i, Math.max(0, pl.invBox.length - 1));
}

function hurtP12(pl, d, dir) {
  if (pl.inv > 0 || pl.down) return;
  const dmg = d * DIFF_MULT[diff];
  pl.hp -= dmg;
  pl.inv = 75;
  pl.act = 'hurt';
  pl.at = 22;
  pl.x = clamp(pl.x + dir * 20, 16, 464);
  pl.sx = 1.2;
  pl.sy = 0.82;
  shake = 8;
  flash = 16;
  flashC = '#f33';
  burst(pl.x, pl.y - 40, '#ff3b30');
  pop('-' + Math.round(dmg), pl.x, 150, '#ff6b57');
  SFX.hu();
  vzp('a');
  rum(260, 0.9, 0.5);
  streak = 0;
  if (pl.invBox.length) {
    pl.invBox.splice(pl.sel_i, 1);
    pl.sel_i = 0;
    prod = Math.max(0, prod - 8);
    pop('Caixa caiu!', pl.x, 134, '#ffd23f');
  }
  if (pl.hp <= 0 && coop) {
    const partner = pl.idx === 0 ? H2 : H;
    if (partner && !partner.down) {
      pl.hp = 0;
      pl.down = true;
      pop('P' + (pl.idx + 1) + ' CAÍDO!', pl.x, 124, '#ff6b57');
    }
  }
}

function drinkP(pl) {
  if (!pl.water) { pop('Sem água', pl.x, 140, '#ffd23f'); return; }
  if (pl.hp >= 100 && pl.en >= 100) return;
  pl.water--;
  pl.hp = Math.min(100, pl.hp + 30);
  pl.en = Math.min(100, pl.en + 50);
  pl.act = 'heal';
  pl.at = 45;
  flash = 14;
  flashC = '#3f6';
  burst(pl.x, pl.y - 40, '#7dff9a', 18);
  pop('CURA +30', pl.x, 130, '#7dff9a');
  SFX.dr();
  rum(120, 0.2, 0.2);
}
function boostP(pl) {
  if (!pl.coffee || pl.agil > 0) return;
  pl.coffee--;
  pl.agil = 480;
  pl.act = 'boost';
  pl.at = 24;
  pop('SUPER AGILIDADE!', pl.x, 130, '#4ff0d0');
  SFX.bo();
  vzp('b');
  rum(220, 0.3, 0.7);
}
function drink() { if (H) { drinkP(H); syncLegacyP1(); } }
function boost() { if (H) { boostP(H); syncLegacyP1(); } }

function stepOnePlayer12(pl, inp) {
  if (pl.inv > 0) pl.inv--;
  if (pl.cd > 0) pl.cd--;
  if (pl.agil > 0) pl.agil--;
  if (pl.at > 0 && --pl.at === 0) pl.act = '';
  pl.sx += (1 - pl.sx) * 0.22;
  pl.sy += (1 - pl.sy) * 0.22;

  if (pl.down) {
    pl.mv = 0;
    pl.vy += 0.36;
    pl.y = Math.min(FL, pl.y + pl.vy);
    if (pl.y >= FL) pl.vy = 0;
    return;
  }

  const { any, once } = inp;
  const ground = () => (pl.x > CRATE.x - 8 && pl.x < CRATE.x + CRATE.w + 8) ? CRATE.top : (pl.x > PAL.x - 8 && pl.x < PAL.x + PAL.w + 8) ? palTop() : FL;
  if (pl.act === 'dance') {
    pl.dt++;
    if (any('KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight')) { pl.act = ''; pl.at = 0; }
  }
  const busy = ['hurt', 'pick', 'heal', 'boost'].includes(pl.act);
  pl.crouch = any('KeyS', 'ArrowDown') && pl.vy === 0 && !busy;
  let mv = (any('KeyD', 'ArrowRight') ? 1 : 0) - (any('KeyA', 'ArrowLeft') ? 1 : 0);
  if (busy || pl.crouch) {
    if (mv && !busy) pl.f = mv;
    mv = 0;
  }
  // Corrida: segurando Shift corre continuamente. A energia só limita quando
  // se PODE começar a correr; depois continua até soltar/parar. Evita o sprite
  // alternar entre andar e correr quando a energia chega ao limite.
  pl.run = any('ShiftLeft', 'ShiftRight') && mv !== 0 && (pl.run || pl.en > 5);
  pl.mv = mv;
  // Se começar a andar durante a pose de tiro, volta para a locomoção.
  if (mv && pl.act === 'atk') { pl.act = ''; pl.at = 0; }
  let sp = 2.1 - pl.invBox.length * 0.18;
  if (pl.run) sp *= 1.5;
  if (pl.agil > 0) sp *= 1.45;
  if (pl.en < 15) sp *= 0.65;
  if (mv) {
    pl.f = mv;
    let nx = clamp(pl.x + mv * sp, 14, 466);
    for (const o of [[CRATE.x, CRATE.w, CRATE.top], [PAL.x, PAL.w, palTop()]]) {
      if (o[2] < FL && pl.y > o[2] + 3 && nx > o[0] - 8 && nx < o[0] + o[1] + 8 && !(pl.x > o[0] - 8 && pl.x < o[0] + o[1] + 8)) nx = pl.x;
    }
    pl.x = nx;
  }
  if (pl.run && pl.agil <= 0) pl.en = Math.max(0, pl.en - 0.22);
  else pl.en = Math.min(100, pl.en + (mv ? 0.03 : 0.12));

  const jumpKeys = pl.idx === 0 ? ['KeyW', 'ArrowUp', 'Space'] : ['KeyW'];
  if (once(...jumpKeys) && pl.vy === 0 && pl.y >= ground() - 1 && !busy) {
    pl.vy = pl.agil > 0 ? -7.8 : -6.8;
    pl.sx = 0.85;
    pl.sy = 1.18;
    SFX.jp();
  }
  pl.vy += 0.36;
  pl.y += pl.vy;
  const g = ground();
  if (pl.y >= g && pl.vy >= 0) {
    if (pl.vy > 2.5) {
      SFX.ld();
      rum(50, 0.2, 0.2);
      pl.sx = 1.22;
      pl.sy = 0.8;
      for (let i = 0; i < 4; i++) parts.push({ x: pl.x + (Math.random() - 0.5) * 14, y: g - 1, vx: (Math.random() - 0.5) * 1.8, vy: -Math.random() * 1.2, t: 16, col: '#cfc8b4' });
    }
    pl.y = g;
    pl.vy = 0;
  }
  if (pl.mv && pl.vy === 0 && !busy && t % (pl.run || pl.agil > 0 ? 11 : 18) === 0) {
    SFX.st();
    if (pl.run || pl.agil > 0) parts.push({ x: pl.x - pl.f * 6, y: pl.y - 2, vx: -pl.f * 0.8, vy: -0.5, t: 12, col: '#b8b2a0' });
  }
  if (pl.crouch && !pl.wasCr) SFX.cr();
  pl.wasCr = pl.crouch;

  const wallNear = lv === 1 ? nearDamagedWall(pl) : null;
  const pd = coop ? (pl.idx === 0 ? H2 : H) : null;
  const canRevive = pd && pd.down && Math.abs(pd.x - pl.x) < 32 && Math.abs(pd.y - pl.y) < 32;
  if (once('KeyE') && pl.vy === 0 && !busy && !pl.crouch && !(wallNear && !canRevive)) interactP(pl);
  if (wallNear && any('KeyE') && !busy && !pl.down && pl.vy === 0) {
    wallNear.repair++;
    if (wallNear.repair % 15 === 0) { beep(700 + wallNear.repair * 2, 0.04, 'square'); parts.push({ x: wallNear.cx + (Math.random() - 0.5) * wallNear.w, y: WALL_TOP + 8 + Math.random() * 20, vx: (Math.random() - 0.5) * 0.5, vy: -0.6, t: 20, col: '#7dff9a' }); }
    if (wallNear.repair >= 300) fixWall(wallNear);
  } else if (wallNear && wallNear.repair > 0) wallNear.repair = Math.max(0, wallNear.repair - 2);
  if (once('KeyR') && pl.invBox.length) { pl.sel_i = (pl.sel_i + 1) % pl.invBox.length; beep(700, 0.04); }
  if (once('KeyQ') && !busy) drinkP(pl);
  if (once('KeyF') && !busy) boostP(pl);
  if (once('KeyT') && pl.act !== 'dance' && pl.vy === 0 && !busy && !pl.crouch) {
    pl.act = 'dance';
    pl.dt = 0;
    pl.at = 0;
    jingle([392, 494, 587, 494, 392, 587], 'triangle');
  }
  if ((once('KeyJ', 'KeyK') || any('KeyJ')) && pl.cd <= 0 && pl.act !== 'hurt') {
    pl.cd = reacherActive() ? (pl.agil > 0 ? 20 : 34) : (pl.agil > 0 ? 13 : 22);
    // Pose de tiro só parado; andando/correndo mantém a animação de locomoção.
    if (!pl.mv) { pl.act = 'atk'; pl.at = pl.cd; }
    shots.push({ x: pl.x + pl.f * 20, y: pl.y - (pl.crouch ? 22 : 40), v: pl.f * 6.5, life: 32, f: pl.f, owner: pl.idx, dmg: reacherActive() ? 0.5 : 1 });
    SFX.at();
    rum(40, 0, 0.35);
  }
}

function step12() {
  const L = LV[lv], FZ = window.__fz > 0;
  if (!FZ) time -= 1 / 60;
  if (time < 10 && time > 0 && Math.ceil(time) !== Math.ceil(time + 1 / 60)) beep(1000, 0.05, 'square', 0, 0.05);
  if (H._crateBounce > 0) H._crateBounce--;
  for (const s of shelves) if (s.popT > 0) s.popT--;
  updateWalls12();

  stepOnePlayer12(H, makePlayerInput(0));
  if (coop && H2) stepOnePlayer12(H2, makePlayerInput(1));
  syncLegacyP1();

  if (!FZ && (spawnT -= 1 / 60) <= 0 && M.length < (2 + lv + (coop ? 1 : 0)) + (diff >= 2) + (diff >= 4)) {
    spawnT = L.spawn * (coop ? 0.85 : 1);
    const left = H.x > 330;
    // ETAPA 2 — tipos de inimigo: corredora (rápida, pouca vida), tanque (lento, muita vida, dano alto, só fase 2) e investidora (arrancada quando chega perto)
    const kr = Math.random();
    let kind = 'nrm';
    if (lv === 0) { if (kr < 0.25) kind = 'run'; else if (kr < 0.40) kind = 'chg'; }
    else { if (kr < 0.25) kind = 'run'; else if (kr < 0.40) kind = 'tank'; else if (kr < 0.60) kind = 'chg'; }
    const kHp = kind === 'run' ? Math.max(1, Math.ceil(L.hp * 0.4)) : kind === 'tank' ? Math.ceil(L.hp * 2.5) : L.hp;
    const kSp = (0.85 + Math.random() * 0.3) * (kind === 'run' ? 1.6 : kind === 'tank' ? 0.55 : 1);
    M.push({ x: left ? -30 : 510, f: left ? 1 : -1, hp: kHp, maxHp: kHp, st: 'patrol', t: 0, cd: 60, goal: left ? 150 : 330, high: false, kind, sp: kSp, dmg: kind === 'tank' ? 2 : 1, dashCd: 0, spitCd: 90 + Math.random() * 90, sx: kind === 'run' ? 0.85 : kind === 'tank' ? 1.25 : 1, sy: kind === 'run' ? 0.85 : kind === 'tank' ? 1.25 : 1, filter: kind === 'run' ? 'hue-rotate(-45deg) saturate(2.5) brightness(1.1)' : kind === 'tank' ? 'hue-rotate(220deg) saturate(0.8) brightness(0.7)' : kind === 'chg' ? 'hue-rotate(45deg) saturate(2.5) brightness(1.15)' : '' });
    SFX.gr(1);
    if (lv === 0 && !H._firstMonsterBeat) {
      H._firstMonsterBeat = true;
      queueRadio('REPOSITOR', 'hface', 'Essas caixas ganharam dentes?! Usem o leitor [J] para bipar elas!', 220, '#7dff9a');
    }
  }

  const alive = activePlayers12().filter(p0 => !p0.down);
  if (!FZ && alive.length) {
    for (const m of M) {
      m.t++;
      m.cd--;
      if (m.dashCd > 0) m.dashCd--;
      if (m.spitCd > 0) m.spitCd--;
      // Target nearest living player
      let tgt = alive[0], bestD = Math.abs(alive[0].x - m.x);
      for (const p0 of alive) {
        const dd = Math.abs(p0.x - m.x);
        if (dd < bestD) { bestD = dd; tgt = p0; }
      }
      if ((m.st === 'patrol' || m.st === 'chase') && m.t % 24 === 0) SFX.mst(bestD);
      const d = tgt.x - m.x, ad = Math.abs(d), v = (0.7 + lv * 0.28) * (lv === 0 ? 1.5 : 1.85);
      if (m.st === 'patrol') {
        m.f = Math.sign(m.goal - m.x) || 1;
        m.x += m.f * v * m.sp * 0.8;
        if (Math.abs(m.goal - m.x) < 3) { m.st = 'wait'; m.t = 0; }
        if (ad < 140 + lv * 30 && m.x > 10 && m.x < 470) m.st = 'chase';
        if (lv === 1 && m.st === 'patrol') { const wi = walls12.findIndex(w0 => w0.st === 0 && Math.abs(m.x - w0.cx) < 42); if (wi >= 0 && wallsInDanger() < maxWallsDanger()) { m.st = 'bang'; m.t = 0; m.bangWi = wi; } }
      } else if (m.st === 'wait') {
        if (ad < 140 + lv * 30) m.st = 'chase';
        else if (m.t > 60) { m.st = 'patrol'; m.goal = 90 + Math.random() * 320; }
      } else if (m.st === 'chase') {
        m.f = Math.sign(d) || 1;
        m.x += m.f * v * m.sp * 1.15;
        // Investidora: arrancada súbita quando chega perto do herói
        if (lv === 1 && ad > 150 && (m.spitCd || 0) <= 0) { m.st = 'spit'; m.t = 0; beep(300, 0.12, 'sine', 0, 0.05, 520); }
        else if (m.kind === 'chg' && (m.dashCd || 0) <= 0 && ad < 120 && ad > 45) { m.st = 'dash'; m.t = 0; SFX.gr(0.6); beep(880, 0.1, 'square'); }
        else if (ad < 62 && m.cd <= 0) {
          m.st = 'atk';
          m.t = 0;
          m.high = Math.random() < 0.5;
          SFX.gr(0.6);
          beep(m.high ? 500 : 200, 0.12, 'sawtooth');
        }
        if (ad > 210 + lv * 30) { m.st = 'patrol'; m.goal = 90 + Math.random() * 320; }
        if (lv === 1 && m.st === 'chase' && ad > 90) { const wi = walls12.findIndex(w0 => w0.st === 0 && Math.abs(m.x - w0.cx) < 42); if (wi >= 0 && wallsInDanger() < maxWallsDanger()) { m.st = 'bang'; m.t = 0; m.bangWi = wi; } }
      } else if (m.st === 'spit') {
        if (m.t === 18) {
          const tx = tgt.x, ty = tgt.y - 40 + (Math.random() - 0.5) * 24;
          const dx = tx - m.x, dy = ty - (FL - 55), dl = Math.max(1, Math.hypot(dx, dy));
          spits.push({ x: m.x + m.f * 20, y: FL - 55, vx: dx / dl * 3.6, vy: dy / dl * 3.6, life: 150, fr: 0 });
          SFX.spit();
          m.spitCd = 150 + Math.random() * 90;
        }
        if (m.t > 26) { m.st = 'chase'; m.t = 0; }
      } else if (m.st === 'bang') {
        const bw = walls12[m.bangWi];
        if (!bw || bw.st !== 0) { m.st = 'chase'; m.t = 0; }
        else {
          if (m.t % 24 === 0) { SFX.crack(); parts.push({ x: bw.cx + (Math.random() - 0.5) * 30, y: WALL_TOP + 8, vx: (Math.random() - 0.5) * 0.5, vy: 0.5, t: 30, col: '#cfc8b4' }); }
          if (m.t % 40 === 0) shake = Math.max(shake, 1);
          if (m.t >= 90) { crackWall(bw, 'palete'); m.st = 'chase'; m.t = 0; m.cd = 90; }
        }
      } else if (m.st === 'dash') {
        m.f = Math.sign(d) || 1;
        m.x += m.f * v * m.sp * 2.6;
        if (m.t % 3 === 0) parts.push({ x: m.x - m.f * 14, y: FL - 6, vx: -m.f * 1.5, vy: -1, t: 14, col: '#ffd23f' });
        if (ad < 62 && m.cd <= 0) {
          m.st = 'atk';
          m.t = 0;
          m.high = Math.random() < 0.5;
          SFX.gr(0.6);
          beep(m.high ? 500 : 200, 0.12, 'sawtooth');
        } else if (m.t > 26) { m.st = 'chase'; m.t = 0; m.dashCd = 200; }
      } else if (m.st === 'atk') {
        if (m.t === 30) SFX.ms();
        if (m.t === 30) {
          for (const p0 of alive) {
            const dp = p0.x - m.x, adp = Math.abs(dp);
            if (adp < (m.high ? 74 : 56) && Math.sign(dp) === m.f) {
              const dodged = m.high ? p0.crouch : p0.y < FL - 24;
              if (dodged) { pop('DESVIOU!', p0.x, 150, '#4ff0d0'); score += 25; }
              else hurtP12(p0, Math.round((24 + lv * 10) * (m.dmg || 1)), m.f);
            }
          }
        }
        if (m.t > 52) { m.st = 'chase'; m.t = 0; m.cd = Math.max(16, 44 - lv * 20); }
      } else if (m.st === 'hit') {
        if (m.t > 16) { m.st = 'chase'; m.t = 0; m.cd = Math.max(m.cd, 22); }
      } else if (m.st === 'die') {
        if (m.t > 70) m.gone = 1;
      }
    }
  }

  for (const s of shots) {
    s.x += s.v;
    s.life--;
    const m = M.find(m => m.st !== 'die' && Math.abs(m.x - s.x) < 24 * (m.sx || 1));
    if (m && s.y > FL - 80) {
      s.life = 0;
      m.hp -= (s.dmg || 1);
      m.x += Math.sign(s.v) * (10 - lv * 3);
      m.t = 0;
      burst(s.x, s.y, '#ff594f');
      SFX.mh();
      if (m.hp <= 0) {
        m.st = 'die';
        score += 250;
        prod = Math.min(100, prod + 5);
        S.anger = Math.max(0, S.anger - 8);
        pop('+250', m.x, 150, '#ffd23f');
        SFX.md();
        kills++;
        rum(150, 0.5, 0.4);
        if (Math.random() < 0.7) drops.push({ x: clamp(m.x, 90, 410), t: 520, k: Math.random() < 0.65 ? 'water' : 'coffee' });
      } else m.st = 'hit';
    }
  }
  shots = shots.filter(s => s.life > 0);
  // ETAPA 2 — cuspe das paletes (fase 2): projétil com o asset do usuário, dá pra desviar pulando
  for (const sp of spits) {
    sp.x += sp.vx; sp.y += sp.vy; sp.life--; sp.fr++;
    let hit = null;
    for (const p0 of alive) {
      if (Math.abs(sp.x - p0.x) < 18 && Math.abs(sp.y - (p0.y - 40)) < 26) { hit = p0; break; }
    }
    if (hit) {
      sp.life = 0;
      burst(sp.x, sp.y, '#b98a4a', 10);
      hurtP12(hit, 10, Math.sign(sp.vx) || 1);
      pop('CUSPE!', hit.x, 140, '#d8a860');
    } else if (sp.y > FL - 4 || sp.x < 6 || sp.x > 474 || sp.life <= 0) {
      sp.life = 0;
      for (let i = 0; i < 6; i++) parts.push({ x: sp.x + (Math.random() - 0.5) * 12, y: Math.min(sp.y, FL - 4), vx: (Math.random() - 0.5) * 1.6, vy: -Math.random() * 1.4, t: 18, col: '#b98a4a' });
    }
  }
  spits = spits.filter(sp => sp.life > 0);
  M = M.filter(m => !m.gone);

  for (const d of drops) {
    d.t--;
    for (const p0 of alive) {
      if (d.t > 0 && Math.abs(d.x - p0.x) < 18 && p0.y > FL - 20) {
        d.t = 0;
        if (d.k === 'water') { p0.water = Math.min(9, p0.water + 1); pop('+1 ÁGUA', p0.x, 140, '#7dff9a'); }
        else { p0.coffee = Math.min(9, p0.coffee + 1); pop('+1 AGILIDADE', p0.x, 140, '#4ff0d0'); }
        beep(990, 0.15, 'triangle');
      }
    }
  }
  drops = drops.filter(d => d.t > 0);
  pops.forEach(o => { o.y -= 0.4; o.t--; });
  pops = pops.filter(o => o.t > 0);
  parts.forEach(o => { o.x += o.vx; o.y += o.vy; o.vy += 0.18; o.t--; });
  parts = parts.filter(o => o.t > 0);

  if (!FZ) prod = Math.max(0, prod - DIFF_MULT[diff] / 60);
  if (prod < 35) {
    if ((S.press -= 1 / 60) <= 0) {
      S.press = 6;
      scold(['Produtividade caindo!', 'Bora repor!', 'Estou de olho...'][Math.random() * 3 | 0], 'point', 20);
    }
  } else S.press = 3;

  if (!FZ) {
    if (S.mt > 0) {
      S.mt--;
      S.f = H.x > S.x ? 1 : -1;
    } else {
      if (t % 420 < 260) {
        S.mood = 'walk';
        S.x += S.f * 0.5;
        if (t % 26 === 0) SFX.ss(Math.abs(H.x - S.x));
        if (S.x > 400) S.f = -1;
        if (S.x < 140) S.f = 1;
      } else {
        S.mood = 'idle';
        S.f = H.x > S.x ? 1 : -1;
      }
    }
  }

  const allDead = coop ? (H.down && H2.down) : H.hp <= 0;
  if (pallet >= L.pal.length) {
    score += Math.ceil(time) * 10;
    state = 'clear';
    endT = 0;
    save({ lv: lv + 1, score });
    jingle([523, 659, 784, 1047, 784, 1047], 'square');
  } else if (allDead || time <= 0) {
    H.hp = Math.max(0, H.hp);
    if (H2) H2.hp = Math.max(0, H2.hp);
    time = Math.max(0, time);
    state = 'over';
    endT = 0;
    jingle([392, 330, 262, 196, 131], 'sawtooth');
  }
}

function storeBg() {
  r(-10, -OY, 500, 330, '#cfc8b4');
  r(-10, 0, 500, 46, '#1d6b3a');
  r(-10, 46, 500, 5, '#f47b20');
  // ETAPA 2 — trechos de parede da fase 2 (base atrás das prateleiras)
  if (lv === 1) for (const w of walls12) {
    r(w.x, WALL_TOP, w.w, WALL_BOT - WALL_TOP, w.st === 3 ? '#5a4630' : '#c6bda4');
    r(w.x, WALL_TOP, w.w, 2, '#a89f83');
    r(w.x, WALL_BOT - 2, w.w, 2, '#a89f83');
  }
  for (let i = 20; i < 480; i += 96) r(i, 58, 50, 4, '#fffbe0');
  txt(LV[lv].name, 240, 34, 10, '#e8ffe8');
  for (const s of shelves) {
    const X = s.x - 28;
    const bounce = s.popT > 0 ? -Math.sin(s.popT / 16 * Math.PI) * 3 : 0;
    r(X, 96, 3, 136, '#33415c');
    r(X + 53, 96, 3, 136, '#33415c');
    r(X - 1, 68 + bounce, 58, 32, '#14121c');
    r(X + 1, 70 + bounce, 54, 28, s.popT > 0 ? '#e3ffea' : '#fff7e0');
    icon(s.k, X + 28, 80 + bounce);
    x.font = 'bold 7px monospace';
    x.textAlign = 'center';
    x.fillStyle = '#14121c';
    x.fillText(KINDS[s.k][0], X + 28, 96 + bounce);
    for (let l = 0; l < 4; l++) {
      const y = 126 + l * 30;
      r(X, y, 56, 5, '#f47b20');
      for (let n = 0; n < 4; n++) {
        if (l * 4 + n < s.count * 3) icon(s.k, X + 9 + n * 13, y - 9);
      }
    }
  }
  r(-10, FL, 500, 44, '#8f93a0');
  r(-10, FL, 500, 3, '#f4c430');
  for (let i = 0; i < 480; i += 40) r(i, FL + 3, 1, 40, '#767a88');
  r(-10, FL + 20, 500, 1, '#767a88');
}

function props12() {
  const cb = H._crateBounce > 0 ? Math.sin(H._crateBounce / 10 * Math.PI) * 3 : 0;
  box(CRATE.x, CRATE.top - cb, CRATE.w, FL - CRATE.top + cb);
  const cnt = shelves.length, span = Math.min(44, cnt * 13), startX = CRATE.x + CRATE.w / 2 - span / 2 + 6;
  shelves.forEach((s, i) => icon(s.k, startX + i * (span / cnt), CRATE.top - 8 + Math.sin(t / 12 + i) * 1.5));
  txt('CAIXAS', CRATE.x + 27, CRATE.top + 19 - cb, 9);

  r(PAL.x, FL - 8, PAL.w, 8, '#14121c');
  r(PAL.x + 1, FL - 7, PAL.w - 2, 3, '#b97a3d');
  for (let i = 0; i < 3; i++) r(PAL.x + 2 + i * 20, FL - 4, 6, 4, '#8a5426');
  const n = pallet < LV[lv].pal.length ? Math.ceil(boxes / LV[lv].pal[pallet] * 9) : 9;
  for (let i = 0; i < n; i++) box(PAL.x + 1 + (i % 3) * 16, FL - 19 - (i / 3 | 0) * 11, 16, 11);
  txt('PALETE ' + Math.min(pallet + 1, LV[lv].pal.length), PAL.x + 25, FL + 14, 8);
}

function monitor(X, Y) {
  r(X - 27, Y, 54, 30, '#14121c');
  r(X - 25, Y + 2, 50, 26, '#0f2b20');
  x.font = 'bold 6px monospace';
  x.textAlign = 'left';
  x.fillStyle = '#7dff9a';
  x.fillText('PRODUT.', X - 23, Y + 10);
  x.fillStyle = '#ff8a75';
  x.fillText('ERROS ' + errors, X - 23, Y + 25);
  r(X - 23, Y + 13, 46, 4, '#244');
  r(X - 23, Y + 13, Math.round(prod * 0.46), 4, prod < 35 ? '#ff6b57' : '#7dff9a');
}

function hud12() {
  r(0, 0, 480, OY, '#1b2338');
  r(0, OY - 2, 480, 2, '#f47b20');

  if (!coop) {
    frame(2, 2, 40, 44);
    if (I.hface[0].width) x.drawImage(I.hface[0], 4, 4, 36, 40);
    bar(47, 11, 92, H.en, '#8be04a', 'ENERGIA DE REPOSIÇÃO');
    bar(47, 33, 92, H.hp, '#d8352f', 'VIGOR FÍSICO');

    frame(144, 2, 66, 44);
    txt('EFICIÊNCIA', 177, 10, 7, '#ffe9b0');
    const cx = 177, cy = 36;
    x.lineWidth = 6;
    ['#3b82f6', '#35d6c0', '#8be04a', '#f4c430', '#f47b20', '#d8352f'].forEach((col, i) => {
      x.strokeStyle = col;
      x.beginPath(); x.arc(cx, cy, 19, Math.PI * (1 + i / 6), Math.PI * (1 + (i + 1) / 6)); x.stroke();
    });
    const a = Math.PI * (1 + prod / 100);
    x.strokeStyle = '#fff'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); x.stroke();
    txt(Math.round(prod) + '%', cx, 45, 8);

    txt('INVENTÁRIO', 262, 10, 7, '#ffe9b0');
    for (let i = 0; i < 6; i++) {
      const X = (214 + i * 16.5) | 0;
      frame(X, 14, 16, 24);
      if (i < 3) {
        if (inv[i] !== undefined) {
          icon(inv[i], X + 8, 26);
          if (i === sel_i) { x.strokeStyle = '#ffd23f'; x.lineWidth = 2; x.strokeRect(X + 1, 15, 14, 22); }
        }
      } else if (i === 3) { bottle(X + 8, 24); txt(water, X + 12, 37, 8); }
      else if (i === 4) { cup(X + 8, 24); txt(coffee, X + 12, 37, 8); }
      else gun(X + 8, 24);
    }
    txt(D() === 'pad' ? 'Y troca  LT Q  R1 F  B J  L1 T' : 'R troca  Q água  F agil  V Korg', 262, 46, 6, '#9fb0d8');

    frame(316, 2, 86, 44);
    txt('PONTOS DE DESEMPENHO', 359, 11, 6, '#ffe9b0');
    txt('PTS: ' + score.toLocaleString('pt-BR'), 359, 25, 10);
    txt(Math.ceil(time) + 's', 359, 42, 14, time < 20 && t % 30 < 15 ? '#ff6b57' : '#4ff0d0');

    frame(405, 2, 73, 44);
    if (I.face[0].width) x.drawImage(I.face[0], 408, 5, 28, 30);
    txt('BRONCA', 457, 14, 7, '#ffe9b0');
    r(442, 19, 31, 7, '#05070d');
    r(443, 20, Math.round(S.anger * 0.29), 5, '#f47b20');
    txt('ERROS ' + errors, 441, 42, 8, '#ff8a75');
  } else {
    // 2P Co-op Dual HUD
    // P1 left
    frame(2, 2, 152, 44);
    if (I.hface[0].width) x.drawImage(I.hface[0], 4, 5, 24, 26);
    txt('P1', 16, 41, 7, '#7dff9a');
    r(31, 6, 62, 6, '#05070d'); r(32, 7, Math.round(60 * clamp(H.hp / 100, 0, 1)), 4, '#e0383a');
    r(31, 14, 62, 5, '#05070d'); r(32, 15, Math.round(60 * clamp(H.en / 100, 0, 1)), 3, '#8be04a');
    for (let i = 0; i < 3; i++) {
      const bx = 31 + i * 16;
      r(bx, 22, 14, 18, '#0b0e18');
      if (H.invBox[i] !== undefined) {
        icon(H.invBox[i], bx + 7, 31);
        if (i === H.sel_i) { x.strokeStyle = '#ffd23f'; x.lineWidth = 1.5; x.strokeRect(bx, 22, 14, 18); }
      }
    }
    bottle(106, 20); txt(H.water, 114, 25, 7.5, '#7dff9a', 'left');
    cup(132, 20); txt(H.coffee, 141, 25, 7.5, '#4ff0d0', 'left');
    txt('E/R/J', 124, 41, 6.5, '#9fb0d8');

    // Center
    frame(158, 2, 164, 44);
    txt('PTS: ' + score.toLocaleString('pt-BR'), 240, 14, 9, '#ffd23f');
    txt(Math.ceil(time) + 's', 240, 31, 13, time < 20 && t % 30 < 15 ? '#ff6b57' : '#4ff0d0');
    txt('EFIC:' + Math.round(prod) + '% · ERROS:' + errors, 240, 42, 6.5, prod < 35 ? '#ff6b57' : '#9fe870');

    // P2 right
    frame(326, 2, 152, 44);
    const p2f = getPortraitImg('hface2');
    if (p2f && p2f.width) x.drawImage(p2f, 450, 5, 24, 26);
    txt('P2', 462, 41, 7, '#ff9f43');
    r(386, 6, 62, 6, '#05070d'); r(387, 7, Math.round(60 * clamp(H2.hp / 100, 0, 1)), 4, '#e0383a');
    r(386, 14, 62, 5, '#05070d'); r(387, 15, Math.round(60 * clamp(H2.en / 100, 0, 1)), 3, '#8be04a');
    for (let i = 0; i < 3; i++) {
      const bx = 399 + i * 16;
      r(bx, 22, 14, 18, '#0b0e18');
      if (H2.invBox[i] !== undefined) {
        icon(H2.invBox[i], bx + 7, 31);
        if (i === H2.sel_i) { x.strokeStyle = '#ffd23f'; x.lineWidth = 1.5; x.strokeRect(bx, 22, 14, 18); }
      }
    }
    bottle(338, 20); txt(H2.water, 346, 25, 7.5, '#7dff9a', 'left');
    cup(364, 20); txt(H2.coffee, 373, 25, 7.5, '#4ff0d0', 'left');
    txt('./,/;', 356, 41, 6.5, '#9fb0d8');
  }

  const L = LV[lv], i = Math.min(pallet, L.pal.length - 1), goal = L.pal[i], have = pallet >= L.pal.length ? goal : boxes;
  r(130, 303, 220, 15, '#141b2e');
  r(131, 304, Math.round(218 * have / goal), 13, '#1d6b3a');
  txt('META: Palete ' + (i + 1) + '/' + L.pal.length + ' (' + have + '/' + goal + ' caixas)', 240, 314, 9);
}

function heroImgFor(pl) {
  const bank = pl.idx === 1 && I2.idle ? I2 : I;
  const pickF = (k, sp = 8) => (bank[k] && bank[k].length) ? bank[k][(t / sp | 0) % bank[k].length] : I[k][(t / sp | 0) % I[k].length];
  // Andar/correr: normaliza a cadência pelo número de quadros para P1 e P2
  // (bancos diferentes: 6/4 no andar, 5/5 na corrida) manterem o mesmo passo.
  const pickMove = (k, sp) => {
    const arr = (bank[k] && bank[k].length) ? bank[k] : I[k];
    const per = sp * 6 / arr.length;
    return arr[(t / per | 0) % arr.length];
  };
  if (state === 'over' || pl.down) return bank.dead[0];
  if (state === 'clear') return pickF('win', 12);
  if (pl.act === 'dance') return I.dance[(pl.dt / 7 | 0) % I.dance.length];
  if (pl.act === 'hurt') return pickF('hurt', 7);
  if (pl.act === 'heal') return pl.at > 20 ? pickF('heal', 5) : bank.cure[0];
  if (pl.act === 'boost') return bank.agil[Math.min(bank.agil.length - 1, (24 - pl.at) / 3 | 0)];
  if (pl.act === 'atk' && !pl.mv) return pl.crouch ? bank.crouch[Math.min(2, bank.crouch.length - 1)] : bank.atk[pl.at > 9 ? 0 : Math.min(1, bank.atk.length - 1)];
  if (pl.act === 'pick') return pickF('pick', 5);
  if (pl.vy !== 0) return bank.jump[pl.vy < -3 ? 0 : pl.vy < 2 ? 1 : Math.min(2, bank.jump.length - 1)];
  if (pl.crouch) return bank.crouch[Math.min(2, bank.crouch.length - 1)];
  if (pl.mv) return pickMove(pl.run || pl.agil > 0 ? 'run' : 'walk', pl.run || pl.agil > 0 ? 5 : 7);
  return pickF('idle', 34);
}

function drawPlayer12(pl, ended) {
  if (!pl) return;
  if (ended && !pl.down && state === 'over') return;
  if (pl.inv > 0 && t % 8 < 3 && state === 'play' && !pl.down) return;
  const im = heroImgFor(pl);
  const useP2 = pl.idx === 1 && pl.act !== 'dance' && I2.idle;
  const drawFn = useP2
    ? (img, X, Y, fl, sx, sy) => sprP2(img, X, Y, fl, sx, sy)
    : (img, X, Y, fl, sx, sy) => spr(img, X, Y, pl.act === 'dance' ? 3 : 0, fl, sx, sy);

  if (pl.agil > 0 && pl.mv && !pl.down) {
    x.globalAlpha = 0.3;
    drawFn(im, pl.x - pl.f * 14, pl.y + 2, pl.f < 0, pl.sx, pl.sy);
    drawFn(im, pl.x - pl.f * 26, pl.y + 2, pl.f < 0, pl.sx, pl.sy);
    x.globalAlpha = 1;
  }
  drawFn(im, pl.x, pl.y + 2, pl.f < 0, pl.sx, pl.sy);

  if (coop && !ended) {
    txt(pl.down ? 'AJUDAR!' : 'P' + (pl.idx + 1), pl.x, pl.y - (pl.down ? 30 : 72), 8, pl.down ? '#ff6b57' : (pl.idx ? '#ff9f43' : '#7dff9a'));
  }
  if (pl.act === 'heal') {
    r(pl.x - 3, pl.y - 92, 6, 18, '#3fdc5a');
    r(pl.x - 9, pl.y - 86, 18, 6, '#3fdc5a');
  }
  pl.invBox.forEach((k, i) => {
    if (state !== 'play' || pl.down) return;
    const sway = pl.mv ? Math.sin(t / 5 + i) * 1.2 : 0;
    const y = pl.y - (pl.crouch ? 56 : 78) - i * 15;
    box(pl.x - 11 + sway, y - 8, 22, 16);
    icon(k, pl.x + sway, y);
    if (i === pl.sel_i) {
      x.strokeStyle = '#ffd23f';
      x.lineWidth = 1.5;
      x.strokeRect(pl.x - 12 + sway, y - 9, 24, 18);
    }
  });
}

// Warm dynamic store lighting
const DUST_PARTICLES = Array.from({ length: 28 }, () => ({ a: Math.random(), b: Math.random(), s: 0.05 + Math.random() * 0.1 }));
function drawDust(x0, y0, x1, y1, col) {
  const w = x1 - x0, h = y1 - y0;
  for (const d of DUST_PARTICLES) {
    const px = x0 + (d.a * w + Math.sin(t / 50 * d.s * 10 + d.b * 6) * 8 + w * 9) % w;
    const py = y0 + (d.b * h + t * d.s * 0.4) % h;
    x.fillStyle = 'rgba(' + col + ',' + (0.2 + 0.25 * Math.sin(t / 20 + d.a * 20)) + ')';
    x.fillRect(px | 0, py | 0, 1, 1);
  }
}
function L2(cx, cy, rx, ry, c, al) {
  for (let i = 3; i >= 1; i--) {
    x.fillStyle = 'rgba(' + c + ',' + al / 2 + ')';
    x.beginPath();
    x.ellipse(cx, cy, rx * i / 3, ry * i / 3, 0, 0, Math.PI * 2);
    x.fill();
  }
}
function cone(X, Y, w0, w1, Y2, c, al) {
  x.fillStyle = 'rgba(' + c + ',' + al + ')';
  x.beginPath();
  x.moveTo(X - w0, Y);
  x.lineTo(X + w0, Y);
  x.lineTo(X + w1, Y2);
  x.lineTo(X - w1, Y2);
  x.fill();
}
const flicker = i => (t + i * 97) % 420 < 6 ? 0.35 : 1 + Math.sin(t / 7 + i * 2) * 0.08;
function glint(x0, y0, w, h) {
  x.fillStyle = 'rgba(255,250,220,.9)';
  DUST_PARTICLES.forEach((d, i) => {
    if (i % 4) return;
    const p = Math.sin(t / 14 + d.a * 30);
    if (p > 0.93) {
      const X = (x0 + d.a * w) | 0, Y = (y0 + d.b * h) | 0;
      x.fillRect(X, Y, 1, 1);
      x.fillRect(X - 1, Y, 3, 1);
      x.fillRect(X, Y - 1, 1, 3);
    }
  });
}

function warmLighting() {
  x.save();
  x.beginPath();
  x.rect(0, 50, 480, 270);
  x.clip();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = 'rgb(255,238,214)';
  x.fillRect(0, 50, 480, 270);
  x.globalCompositeOperation = 'source-over';
  const g = x.createRadialGradient(240, 190, 110, 240, 190, 330);
  g.addColorStop(0, 'rgba(25,10,0,0)');
  g.addColorStop(1, 'rgba(25,10,0,.38)');
  x.fillStyle = g;
  x.fillRect(0, 50, 480, 270);
  x.globalCompositeOperation = 'lighter';
  [38, 134, 230, 326, 422].forEach((X, i) => {
    const k = flicker(i);
    L2(X, 110, 24, 7, '255,214,150', 0.16 * k);
    cone(X, 112, 13, 46, 282, '255,220,160', 0.035 * k);
    cone(X, 112, 7, 24, 282, '255,225,170', 0.03 * k);
    L2(X, 281, 56, 8, '255,208,140', 0.11 * k);
    x.fillStyle = 'rgba(255,230,170,' + 0.05 * k + ')';
    x.fillRect(X - 4, FL + 52, 8, 36);
  });
  if (lv === 1) {
    const p = 0.55 + 0.45 * Math.sin(t / 9), q2 = 0.55 + 0.45 * Math.sin(t / 13 + 2);
    L2(62, 80, 52, 22, '255,50,110', 0.3 * p);
    L2(418, 80, 52, 22, '255,210,60', 0.3 * q2);
    L2(62, 270, 50, 8, '255,50,110', 0.16 * p);
    L2(418, 270, 50, 8, '255,210,60', 0.16 * q2);
    x.globalCompositeOperation = 'source-over';
    for (const [X, col, pp, tx] of [[62, '#ff3d7f', p, 'OFERTA!'], [418, '#ffd23f', q2, 'PROMO']]) {
      r(X - 30, 72, 60, 15, '#1a0a14');
      x.strokeStyle = col;
      x.globalAlpha = 0.5 + 0.5 * pp;
      x.strokeRect(X - 29.5, 72.5, 59, 14);
      x.globalAlpha = 1;
      txt(tx, X, 83, 9, col);
    }
  }
  x.globalCompositeOperation = 'lighter';
  glint(20, 120, 440, 140);
  x.globalCompositeOperation = 'source-over';
  drawDust(20, 110, 460, 280, '255,232,180');
  x.restore();
}

function draw12() {
  x.save();
  if (reacherActive()) { x.translate(240, 160); x.rotate(Math.PI); x.translate(-240, -160); }
  x.save();
  x.translate(0, OY);
  if (shake > 0.5) x.translate(Math.random() * shake - shake / 2, Math.random() * shake - shake / 2);
  storeBg();
  drawWalls12();

  const sm = S.mt > 0 ? (S.mood === 'sad' ? I.ssad[0] : S.mood === 'idle' ? I.sidle[0] : A('spoint', 18)) : S.mood === 'walk' ? A('swalk', 16) : I.sidle[0];
  const ended = state === 'over' || state === 'clear';
  if (!ended) {
    monitor(clamp(S.x - S.f * 36, 30, 450), 102 + (Math.sin(t / 20) * 2 | 0));
    spr(sm, S.x, FL - 1, 1, S.f < 0);
  }
  props12();

  for (const d of drops) {
    if (d.t > 120 || t % 10 < 5) (d.k === 'water' ? bottle : cup)(d.x, FL - 12 + Math.sin(t / 8) * 3);
  }
  for (const m of M) {
    const im = m.st === 'patrol' || m.st === 'chase' ? A('mwalk', 7)
      : m.st === 'wait' ? A('midle', 12)
      : m.st === 'bang' ? I.matk[0]
      : m.st === 'spit' ? I.matk[m.t < 12 ? 0 : 1]
      : m.st === 'atk' ? I.matk[m.t < 24 ? 0 : m.t < 30 ? 1 : m.high ? 2 : 1]
      : m.st === 'hit' ? I.mhit[(m.t / 8 | 0) % 2]
      : I.mdie[Math.min(4, m.t / 10 | 0)];
    x.save();
    if (m.st === 'die' && m.t > 45) x.globalAlpha = Math.max(0, (70 - m.t) / 25);
    const flt = (m.st === 'hit' ? 'brightness(1.85) ' : '') + (m.filter || '');
    if (flt) x.filter = flt;
    spr(im, m.x, FL + 3, 2, m.f < 0, m.sx || 1, m.sy || 1);
    x.restore();
    if (m.st !== 'die' && m.kind && m.kind !== 'nrm') txt(m.kind === 'run' ? 'CORREDORA' : m.kind === 'tank' ? 'TANQUE' : 'INVESTE', m.x, FL - 74, 7, m.kind === 'run' ? '#ff6b57' : m.kind === 'tank' ? '#c9a0ff' : '#ffd23f');
    if (m.st !== 'die' && m.hp < m.maxHp) {
      r(m.x - 14, FL - 64, 28, 3, '#300');
      r(m.x - 14, FL - 64, 28 * clamp(m.hp / m.maxHp, 0, 1), 3, '#7dff9a');
    }
    if (m.st === 'spit') {
      const g = 4 + m.t * 0.55;
      x.save(); x.globalAlpha = 0.9;
      x.fillStyle = '#e0b374'; x.beginPath(); x.arc(m.x + m.f * 22, FL - 55, g, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#8a5a30'; x.beginPath(); x.arc(m.x + m.f * 22, FL - 55, g * 0.45, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    if (m.st === 'bang') txt('NA PAREDE!', m.x, FL - 82, 8, '#ff8a75');
    if (m.st === 'atk' && m.t < 30) txt(m.high ? '▼ AGACHE' : '▲ PULE', m.x, FL - 82, 10, m.high ? '#ffd23f' : '#ff8a75');
  }

  drawPlayer12(H, ended);
  if (coop && H2) drawPlayer12(H2, ended);

  for (const s of shots) {
    const col = s.owner === 1 ? '#ff9f43' : '#ff3b30';
    const sc = reacherActive() ? 0.6 : 1;
    r(s.x - 10 * sc, s.y - 1, 20 * sc, 5, s.owner === 1 ? 'rgba(255,159,67,0.35)' : 'rgba(255,59,48,0.35)');
    r(s.x - 8 * sc, s.y, 16 * sc, 3, col);
    r(s.x - 4 * sc, s.y + 1, 8 * sc, 1, '#fff');
  }
  for (const sp of spits) {
    if (SPIT_SHEET.width) {
      const fr = (sp.fr / 4 | 0) % 12;
      const sx = (fr % 4) * 192, sy = ((fr / 4) | 0) * 128;
      x.save();
      x.translate(Math.round(sp.x), Math.round(sp.y));
      x.scale(sp.vx < 0 ? -1 : 1, 1);
      x.drawImage(SPIT_SHEET, sx, sy, 192, 128, -24, -16, 48, 32);
      x.restore();
    } else { r(sp.x - 6, sp.y - 4, 12, 8, '#d8a860'); }
  }
  parts.forEach(o => r(o.x, o.y, 3, 3, o.col));
  if (state === 'play') {
    for (const pl of activePlayers12()) {
      if (pl.down) continue;
      const e = pl.idx === 1 ? '.' : (D() === 'pad' ? 'X' : 'E');
      const wNear = lv === 1 ? nearDamagedWall(pl) : null;
      const n = wNear ? e + ': REFORMAR' + (wNear.repair > 0 ? ' ' + Math.round(wNear.repair / 300 * 100) + '%' : '') : nearCrateP(pl) ? e + ': PEGAR' : pl.invBox.length && nearShelfP(pl) ? e + ': REPOR' : '';
      if (n) txt(n, clamp(pl.x, 45, 435), FL + 22 + pl.idx * 11, 9, pl.idx ? '#ff9f43' : '#ffd23f');
    }
  }
  pops.forEach(o => txt(o.s, clamp(o.x, 90, 390), o.y, 10, o.col));
  if (S.st > 0 && state !== 'over') {
    x.font = 'bold 9px monospace';
    const w = x.measureText(S.say).width + 12, X = clamp(S.x - w / 2, 4, 476 - w);
    r(X - 1, 134, w + 2, 18, '#14121c');
    r(X, 135, w, 16, '#fff');
    x.fillStyle = '#14121c';
    x.textAlign = 'center';
    x.fillText(S.say, X + w / 2, 146);
  }
  x.restore();

  warmLighting();

  if (flash > 0) {
    x.globalAlpha = flash / 50;
    r(0, OY, 480, 270, flashC);
    x.globalAlpha = 1;
  }
  hud12();
  if (state === 'play') drawRadioBox(252);

  const panel = (a, col, ...l) => {
    r(0, OY, 480, 270, 'rgba(8,10,22,.78)');
    txt(a, 240, 104, 22, col);
    l.forEach((s, i) => txt(s, 240, 132 + i * 17, 10));
  };
  if (state === 'ready') {
    panel('FASE ' + (lv + 1), '#ffd23f', LV[lv].name,
      coop ? 'P1: WASD + E + J  |  P2: Setas + Enter/. + ;/L' : 'Pegue caixas [E] e reponha na prateleira do mesmo símbolo!',
      lv === 0 ? 'Cuidado: CORREDORA (vermelha, rápida) · INVESTE (amarela, dá arrancada)' : 'Cuidado: CORREDORA · TANQUE · INVESTE — e as paletes CUSPEM de longe! Pule o cuspe!',
      lv === 1 ? 'Parede rachando? Segure [E] 5s pra REFORMAR antes do monstro sair!' : '',
      lv === 1 ? 'Se o buraco abrir, o REACHER chega e vira a tela de ponta cabeça!' : '');
  }
  if (paused) {
    panel('PAUSA', '#fff',
      'P1: WASD mover · E pegar/repor · J bipar · R trocar · Q água · F agil',
      coop ? 'P2: Setas mover · ./Enter pegar · ;/L bipar · , trocar · U água · O agil' : 'V: KORG · T: dançar forró · P: voltar · ESC: menu',
      'P: voltar · ESC: menu principal'
    );
  }
  if (state === 'over') {
    panel(time <= 0 ? 'TEMPO ESGOTADO' : 'GAME OVER', '#ff6b57',
      'Caixas repostas: ' + total + ' · Erros: ' + errors,
      'ENTER: tentar de novo · L: Loja · ESC: menu'
    );
    spr(I.ssad[0], 150, 296, 1);
    spr(I.dead[0], 300, 290, 0);
  }
  if (state === 'clear') {
    panel('META BATIDA!', '#7dff9a',
      'Pontos: ' + score.toLocaleString('pt-BR') + ' · Erros: ' + errors,
      'ENTER: Loja do Richard & Próxima Fase · ESC: menu'
    );
    spr(A('win', 12), coop ? 210 : 240, 296, 0);
    if (coop && I2.win) sprP2(A2('win', 12), 270, 296, false);
  }
  x.restore();
  drawReacher12();
}


