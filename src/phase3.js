'use strict';

const OCC = [
  [2, 562, [2, 562, 112, 612]], [631, 364, [630, 362, 712, 398]], [723, 377, [720, 375, 772, 412]],
  [843, 371, [838, 366, 892, 402]], [591, 486, [566, 486, 650, 542]], [737, 440, [728, 440, 870, 546]],
  [710, 584, [710, 582, 816, 652]], [850, 574, [850, 572, 896, 628]], [801, 648, [798, 648, 896, 706]],
  [855, 699, [850, 698, 896, 752]], [447, 588, [447, 586, 532, 650]], [428, 624, [412, 612, 458, 652]],
  [140, 655, [138, 653, 270, 712]], [3, 655, [0, 653, 95, 722]], [5, 735, [0, 730, 44, 778]],
  [188, 704, [185, 702, 303, 764]], [478, 698, [476, 696, 598, 758]], [652, 731, [652, 729, 758, 788]],
  [703, 770, [700, 769, 822, 830]], [273, 806, [270, 803, 408, 868]], [308, 848, [305, 848, 430, 906]],
  [349, 868, [344, 868, 490, 952]], [602, 825, [602, 824, 745, 894]], [797, 844, [790, 843, 896, 915]],
  [243, 875, [195, 875, 292, 928]], [704, 910, [702, 908, 835, 976]], [759, 956, [758, 955, 896, 1026]],
  [75, 940, [70, 938, 250, 1016]], [90, 1010, [90, 1008, 228, 1076]], [114, 1062, [112, 1062, 262, 1137]],
  [665, 1042, [662, 1042, 838, 1162]], [150, 476, [183, 618, 201, 640]], [264, 562, [300, 784, 318, 806]],
  [604, 548, [637, 764, 655, 786]]
];
const Z3 = 0.72, MW = 896, MH = 1169, VW = 480 / Z3, VH = 270 / Z3, GOAL3 = 35, ZK = 92 / 126;
const SOL = OCC.map(o => {
  const [x0, y0, x1, y1] = o[2], w = x1 - x0, h = y1 - y0;
  return w < 30 ? [x0, y0, x1, y1] : [x0 + w * 0.12, y0 + h * 0.38, x1 - w * 0.12, y1 - h * 0.1];
});

let T = null;

function free3(X, Y, R) {
  if (X < 16 || X > MW - 12 || Y > 1152 || Y < (X < 625 ? 566 : 404)) return false;
  if (Y > 875 && X < (Y - 875) * 0.46 + 22) return false;
  return !SOL.some(b => X > b[0] - R && X < b[2] + R && Y > b[1] - R * 0.5 && Y < b[3] + R * 0.5);
}

function move3(e, dx, dy, R = 10) {
  let ok = false;
  if (dx && free3(e.x + dx, e.y, R)) { e.x += dx; ok = true; }
  if (dy && free3(e.x, e.y + dy, R)) { e.y += dy; ok = true; }
  return ok;
}

function spot3(X, Y) {
  for (let d = 0; d < 200; d += 8) {
    for (let a = 0; a < 6.28; a += 0.5) {
      const px = X + Math.cos(a) * d, py = Y + Math.sin(a) * d;
      if (free3(px, py, 14)) return [px, py];
    }
  }
  return [X, Y];
}

function makePlayer3(idx, x0, y0) {
  return {
    idx, x: x0, y: y0, ax: 1, ay: 0, f: 1, mv: 0,
    hp: 100, en: 100, inv: 0, act: '', at: 0, cd: 0,
    run: false, agil: 0, dt: 0, dash: 0, dcd: 0, da: [1, 0],
    water: 1, coffee: 1, lives: 3, down: false
  };
}

function init3() {
  const L = LV[2];
  H = { x: 96, y: FL, vy: 0, f: 1, hp: 100, en: 100, inv: 0, act: '', at: 0, cd: 0, mv: 0, run: false, crouch: false, agil: 0, dt: 0 };
  H2 = null;
  S = { x: 360, f: -1, mood: 'idle', mt: 0, say: '', st: 0, anger: 0, press: 6 };
  M = []; shots = []; drops = []; pops = []; parts = []; shelves = [];
  kills = 0;
  time = Math.round(L.time * [1.3, 1, 0.8, 0.6, 0.45][diff]);
  pallet = 0; boxes = 0; total = 0; prod = 70; errors = 0; streak = 0;
  flash = 0; paused = false; wait = 110;
  clearRadio();

  const [a, b] = spot3(450, 690), [c0, d0] = spot3(390, 670), [a2, b2] = spot3(490, 710);
  const p1 = makePlayer3(0, a, b);
  const players = coop ? [p1, makePlayer3(1, a2, b2)] : [p1];
  T = {
    p: p1,
    p2: players[1] || null,
    players,
    s: { x: c0, y: d0, f: 1, cd: 60, fl: 0, aim: 0, mv: 0, run: 0, ammo: 6, rel: 0, hurtT: 0, push: 0, pcd: 0, point: 100 },
    m: [], b: [], bo: [], rings: [],
    bd: 0, spawn: 2, cb: 0, ct: 0,
    cx: clamp(a - VW / 2, 0, MW - VW),
    cy: clamp(b - VH / 2, 0, MH - VH),
    _halfBeat: false
  };
  queueRadio('XERIFE', 'p1', coop
    ? 'Fiquem juntos, rapazes! Vamos limpar esse estacionamento!'
    : 'Fique atrás de mim se precisar, garoto! Vamos limpar esse estacionamento!', 230, '#8fe4ff');
}

function zombify(o) {
  const q = Math.random(), z = q < 0.4 ? 0 : q < 0.62 ? 1 : q < 0.8 ? 2 : 3;
  o.cart = false;
  o.z = z;
  o.hp = [4, 3, 10, 4][z] + diff;
  o.maxHp = o.hp;
  SFX.gr(0.4);
}

function chase3(e, tx, ty, v) {
  const d = Math.hypot(tx - e.x, ty - e.y) || 1;
  let a = Math.atan2(ty - e.y, tx - e.x);
  if (e.stuck > 0) { e.stuck--; a += e.side * 1.45; }
  const bx = e.x, by = e.y;
  move3(e, Math.cos(a) * v, Math.sin(a) * v, 11);
  if (Math.hypot(e.x - bx, e.y - by) < v * 0.55 && e.stuck <= 0) { e.stuck = 28; e.side *= -1; }
  e.f = tx > e.x ? 1 : -1;
  return d;
}

function nearestPlayer3(X, Y) {
  const alive = T.players.filter(p0 => !p0.down);
  if (!alive.length) return T.p;
  let best = alive[0], bd = Math.hypot(alive[0].x - X, alive[0].y - Y);
  for (const p0 of alive) {
    const d = Math.hypot(p0.x - X, p0.y - Y);
    if (d < bd) { bd = d; best = p0; }
  }
  return best;
}

function hurt3(pl, d, fx, fy) {
  if (!pl || pl.inv > 0 || pl.dash > 0 || pl.down) return;
  const v = Math.round(d * DIFF_MULT[diff]);
  pl.hp -= v;
  pl.inv = 48;
  pl.act = 'hurt';
  pl.at = 18;
  shake = 8;
  flash = 16;
  flashC = '#f33';
  const a = Math.atan2(pl.y - fy, pl.x - fx);
  for (let i = 0; i < 6; i++) move3(pl, Math.cos(a) * 5, Math.sin(a) * 5);
  burst(pl.x, pl.y - 40, '#ff3b30');
  pop('-' + v, pl.x, pl.y - 90, '#ff6b57');
  SFX.hu();
  vzp('a');
  rum(260, 0.9, 0.5);
  if (pl.hp <= 0 && pl.lives > 1) {
    pl.lives--;
    pl.hp = 100;
    pl.inv = 160;
    pop('VIDA PERDIDA!', pl.x, pl.y - 110, '#ffd23f');
  } else if (pl.hp <= 0) {
    pl.hp = 0;
    pl.lives = 0;
    pl.down = true;
    if (coop) pop('P' + (pl.idx + 1) + ' CAÍDO!', pl.x, pl.y - 110, '#ff6b57');
  }
}

function zAI(m) {
  const P = nearestPlayer3(m.x, m.y), z = m.z;
  const d = Math.hypot(P.x - m.x, P.y - m.y) || 1;
  if (m.st === 'go') {
    const run = z === 1 || z === 3 || (z === 0 && d < 230);
    m.run = run;
    chase3(m, P.x, P.y, (z === 2 ? 0.95 : run ? [2.3, 2.5, 0, 2.7][z] : 1.2) + diff * 0.2);
    if (z === 3 && d > 110 && d < 330 && Math.random() < 0.008) { m.st = 'fall'; m.t = 0; }
    else if (d < 66 && m.cd <= 0) { m.st = 'atk'; m.t = 0; SFX.gr(0.5); }
  } else if (m.st === 'fall') {
    if (m.t > 110) { m.st = 'go'; m.t = 0; m.cd = 10; }
  } else if (m.st === 'atk') {
    if (m.t === 20) {
      SFX.ms();
      for (const p0 of T.players) {
        if (!p0.down && Math.hypot(p0.x - m.x, p0.y - m.y) < 76) hurt3(p0, [22, 18, 36, 22][z], m.x, m.y);
      }
      const Q = T.s, dq = Math.hypot(Q.x - m.x, Q.y - m.y) || 1;
      if (dq < 66 && !(Q.hurtT > 0)) {
        Q.hurtT = 24; Q.point = 0;
        move3(Q, (Q.x - m.x) / dq * 16, (Q.y - m.y) / dq * 16, 11);
        pop('XERIFE!', Q.x, Q.y - 110, '#ff8a75');
        SFX.mh();
        sfxp(Math.random() < 0.5 ? 's6' : 's7', 1, true);
      }
    }
    if (m.t > 38) { m.st = 'go'; m.t = 0; m.cd = 28; }
  } else { m.st = 'go'; m.t = 0; }
}

function spawn3() {
  const P = [[330, 575], [880, 420], [24, 640], [880, 780], [300, 1140], [600, 1130], [620, 420], [470, 590]]
    .filter(q => Math.hypot(q[0] - T.p.x, q[1] - T.p.y) > 260);
  const q = P[Math.random() * P.length | 0] || [880, 780];
  const [X, Y] = spot3(q[0], q[1]), cart = Math.random() < 0.5;
  const hp = (cart ? 3 : 5) + diff;
  T.m.push({ x: X, y: Y, cart, hp, maxHp: hp, st: 'go', t: 0, cd: 60, f: 1, vx: 0, vy: 0, k: Math.random() * 2 | 0, side: Math.random() < 0.5 ? 1 : -1, stuck: 0 });
  if (Math.random() < 0.55) zombify(T.m[T.m.length - 1]);
  else SFX.gr(cart ? 0.6 : 1);
}

function aim3(pl) {
  if (pl.idx === 0 && dev === 'kb' && M2.playActive && mode !== 2) {
    const tx = M2.x / Z3 + T.cx, ty = (M2.y - OY) / Z3 + T.cy + 36;
    const d = Math.hypot(tx - pl.x, ty - pl.y) || 1;
    return [(tx - pl.x) / d, (ty - pl.y) / d];
  }
  if (pl.idx === 1 && typeof netRole !== 'undefined' && netRole === 'host' && typeof remoteMouse2 !== 'undefined' && remoteMouse2 && remoteMouse2.a) {
    const tx = remoteMouse2.x / Z3 + T.cx, ty = (remoteMouse2.y - OY) / Z3 + T.cy + 36;
    const d = Math.hypot(tx - pl.x, ty - pl.y) || 1;
    return [(tx - pl.x) / d, (ty - pl.y) / d];
  }
  let best = null, bd = 330, near = null, nd = 420;
  for (const m of T.m) {
    if (m.st === 'die') continue;
    const dx = m.x - pl.x, dy = m.y - pl.y, d = Math.hypot(dx, dy);
    if (!d) continue;
    const dot = (dx * pl.ax + dy * pl.ay) / d;
    if (d < bd && dot > 0.2) {
      bd = d;
      best = [dx / d, dy / d];
    }
    if (d < nd) {
      nd = d;
      near = [dx / d, dy / d];
    }
  }
  return best || near || [pl.ax, pl.ay];
}

function shoot3(X, Y, ax, ay, who, ownerIdx = 0) {
  T.b.push({ x: X + ax * 26, y: Y + ay * 26, vx: ax * 9, vy: ay * 9, life: 44, who, ownerIdx });
  if (who) sfxp('gun', 0.3);
  else SFX.at();
}

function stepOnePlayer3(pl, inp) {
  if (pl.inv > 0) pl.inv--;
  if (pl.cd > 0) pl.cd--;
  if (pl.agil > 0) pl.agil--;
  if (pl.at > 0 && --pl.at === 0) pl.act = '';
  if (pl.dcd > 0) pl.dcd--;

  if (pl.down) { pl.mv = 0; return; }

  const { any, once } = inp;
  let dx = (any('KeyD', 'ArrowRight') ? 1 : 0) - (any('KeyA', 'ArrowLeft') ? 1 : 0);
  let dy = (any('KeyS', 'ArrowDown') ? 1 : 0) - (any('KeyW', 'ArrowUp') ? 1 : 0);
  if (pl.act === 'dance') { pl.dt++; if (dx || dy) { pl.act = ''; pl.at = 0; } }
  const busy = ['heal', 'boost'].includes(pl.act), n = Math.hypot(dx, dy);
  if (n && !busy) {
    dx /= n; dy /= n;
    pl.ax = dx; pl.ay = dy;
    if (dx) pl.f = dx > 0 ? 1 : -1;
  } else dx = dy = 0;
  // Corrida: segurando Shift o personagem corre continuamente. A energia só
  // serve de "fôlego": para COMEÇAR a correr precisa de energia, mas depois
  // continua correndo até soltar o Shift/parar. Antes a corrida caía para o
  // andar assim que a energia encostava no limite e o sprite piscava entre as
  // duas animações.
  pl.run = any('ShiftLeft', 'ShiftRight') && !!(dx || dy) && (pl.run || pl.en > 5);
  pl.mv = !!(dx || dy);
  // Se começar a andar/correr durante a pose de tiro, volta imediatamente
  // para a animação de locomoção (evita o revezamento atirar/andar/correr).
  if (pl.mv && pl.act === 'atk') { pl.act = ''; pl.at = 0; }

  // Check co-op revive when pressing E near downed partner
  if (coop && once('KeyE')) {
    const partner = pl.idx === 0 ? T.p2 : T.p;
    if (partner && partner.down && Math.hypot(partner.x - pl.x, partner.y - pl.y) < 46) {
      partner.down = false;
      partner.lives = 1;
      partner.hp = 60;
      partner.inv = 120;
      burst(partner.x, partner.y - 30, '#7dff9a', 18);
      pop('REVIVEU!', partner.x, partner.y - 90, '#7dff9a');
      SFX.dr();
      return;
    }
  }

  if (once('Space', 'KeyE', 'KeyK') && pl.dcd <= 0 && pl.en >= 12 && !busy) {
    pl.dash = 14; pl.dcd = 40; pl.en -= 12;
    pl.da = [pl.ax, pl.ay];
    SFX.jp();
  }
  let v = 2.4;
  if (pl.run) v *= 1.5;
  if (pl.agil > 0) v *= 1.4;
  if (pl.dash > 0) {
    pl.dash--;
    move3(pl, pl.da[0] * 8, pl.da[1] * 8);
    parts.push({ x: pl.x, y: pl.y - 8, vx: 0, vy: -0.5, t: 14, col: '#9fe8ff' });
  } else if (dx || dy) {
    move3(pl, dx * v, dy * v);
    if (t % (pl.run ? 12 : 18) === 0) SFX.st();
  }
  if (pl.run && pl.agil <= 0) pl.en = Math.max(0, pl.en - 0.2);
  else pl.en = Math.min(100, pl.en + 0.22);

  // Clamp inside shared viewport in co-op so neither player leaves the screen
  if (coop) {
    pl.x = clamp(pl.x, T.cx + 22, T.cx + VW - 22);
    pl.y = clamp(pl.y, T.cy + 40, T.cy + VH - 14);
  }

  const pInv = getINV(pl.idx);
  if (once('KeyB') && pInv.bombs > 0 && !busy) {
    pInv.bombs--;
    persistShop();
    T.bo.push({ x: pl.x + pl.ax * 22, y: pl.y, t: 0 });
    beep(500, 0.08);
    pop('BOMBA!', pl.x, pl.y - 100, '#ff9f43');
  }
  if (once('KeyQ') && !busy) {
    if (!pl.water) pop('Sem água', pl.x, pl.y - 90, '#ffd23f');
    else if (pl.hp < 100 || pl.en < 100) {
      pl.water--; pl.hp = Math.min(100, pl.hp + 30); pl.en = Math.min(100, pl.en + 50);
      pl.act = 'heal'; pl.at = 45; flash = 12; flashC = '#3f6';
      burst(pl.x, pl.y - 40, '#7dff9a', 14); pop('CURA +30', pl.x, pl.y - 90, '#7dff9a'); SFX.dr();
    }
  }
  if (once('KeyF') && !busy && pl.coffee > 0 && pl.agil <= 0) {
    pl.coffee--; pl.agil = 480; pl.act = 'boost'; pl.at = 24;
    pop('SUPER AGILIDADE!', pl.x, pl.y - 90, '#4ff0d0'); SFX.bo(); vzp('b');
  }
  if (once('KeyT') && !busy) { pl.act = 'dance'; pl.dt = 0; pl.at = 0; }
  if (any('KeyJ') && pl.cd <= 0 && pl.act !== 'heal') {
    const [ax, ay] = aim3(pl);
    if (Math.abs(ax) > 0.15) pl.f = ax > 0 ? 1 : -1;
    pl.cd = pl.agil > 0 ? 11 : 19;
    // Pose de tiro só quando parado. Em movimento a animação de andar/correr
    // continua e o disparo acontece normalmente, sem trocar de sprite.
    if (!pl.mv) { pl.act = 'atk'; pl.at = pl.cd; }
    shoot3(pl.x, pl.y, ax, ay, 0, pl.idx);
    rum(40, 0, 0.35);
  }
}

function step3() {
  const Q = T.s, FZ = window.__fz > 0;
  if (!FZ) time -= 1 / 60;
  if (time < 10 && time > 0 && Math.ceil(time) !== Math.ceil(time + 1 / 60)) beep(1000, 0.05);

  stepOnePlayer3(T.p, makePlayerInput(0));
  if (coop && T.p2) stepOnePlayer3(T.p2, makePlayerInput(1));

  // Xerife ally AI (follows midpoint of alive players)
  if (T.ct > 0) T.ct--;
  if (Q.hurtT > 0) Q.hurtT--;
  let tg = null, bd = 300;
  for (const m of T.m) {
    const d = Math.hypot(m.x - Q.x, m.y - Q.y);
    if (m.st !== 'die' && d < bd) { bd = d; tg = m; }
  }
  const anchor = nearestPlayer3(Q.x, Q.y);
  const ox = Q.x, oy = Q.y, far = Math.hypot(anchor.x - Q.x, anchor.y - Q.y);
  if (far > 360) [Q.x, Q.y] = spot3(anchor.x - 45 * anchor.f, anchor.y + 10);
  else if (far > 85) chase3(Q, anchor.x, anchor.y, far > 180 ? 3.2 : 2);
  else if (tg && bd < 90) move3(Q, (Q.x - tg.x) / (bd || 1) * 1.6, (Q.y - tg.y) / (bd || 1) * 1.6);

  Q.mv = Math.hypot(Q.x - ox, Q.y - oy) > 0.3;
  Q.run = Q.mv && far > 180;
  if (Q.fl > 0) Q.fl--;
  if (Q.cd > 0) Q.cd--;
  if (Q.pcd > 0) Q.pcd--;
  if (Q.point > 0) Q.point--;
  if (Q.push > 0) Q.push--;
  if (Q.rel > 0 && --Q.rel === 0) Q.ammo = 6;
  Q.aim = !!tg && !Q.run;
  if (Q.aim) {
    Q.f = tg.x > Q.x ? 1 : -1;
    if (bd < 62 && Q.pcd <= 0) {
      Q.push = 22; Q.pcd = 330; Q.point = 0;
      for (let i = 0; i < 7; i++) move3(tg, (tg.x - Q.x) / (bd || 1) * 7, (tg.y - Q.y) / (bd || 1) * 7, 11);
      if (tg.st !== 'die') { tg.st = 'hit'; tg.t = -14; }
      T.rings.push({ x: Q.x, y: Q.y - 30, r: 8, max: 58, t: 16, col: '#ffe27a' });
      pop('EMPURRÃO!', Q.x, Q.y - 110, '#ffe27a');
      SFX.mh(); sfxp('s6', 1, true);
    } else if (Q.cd <= 0 && !Q.rel && !Q.push && !(Q.hurtT > 0)) {
      Q.cd = 75; Q.fl = 8;
      burst(Q.x + Q.f * 44, Q.y - 54, '#ffe27a', 7);
      Q.point = 0;
      shoot3(Q.x, Q.y, (tg.x - Q.x) / (bd || 1), (tg.y - Q.y) / (bd || 1), 1, -1);
      if (--Q.ammo <= 0) { Q.rel = 170; pop('RECARREGANDO', Q.x, Q.y - 110, '#8fe4ff'); sfxp('s7', 1, true); }
    }
  } else if (Q.mv) Q.f = Q.x > ox ? 1 : -1;

  if (!FZ) {
    if ((T.spawn -= 1 / 60) <= 0 && T.m.filter(m => m.st !== 'die').length < 5 + diff + (coop ? 2 : 0) + (kills >= 18)) {
      T.spawn = Math.max(0.4, 1.9 - diff * 0.4) - (kills >= 18 ? 0.35 : 0);
      spawn3();
      if (kills >= 18 && Math.random() < 0.4) spawn3();
    }
    for (const m of T.m) {
      m.t++; m.cd--;
      if (m.st === 'die') { if (m.t > 70) m.gone = 1; continue; }
      if (m.st === 'hit') { if (m.t > 9) { m.st = 'go'; m.t = 0; } continue; }
      if (m.z !== undefined) { zAI(m); continue; }
      const P = nearestPlayer3(m.x, m.y);
      const d = Math.hypot(P.x - m.x, P.y - m.y) || 1;
      if (m.cart) {
        if (m.st === 'go') {
          chase3(m, P.x, P.y, 1.8 + diff * 0.3);
          if (d < 270 && m.cd <= 0) { m.st = 'aim'; m.t = 0; SFX.gr(0.6); }
        } else if (m.st === 'aim') {
          m.f = P.x > m.x ? 1 : -1;
          if (m.t > 24) { m.st = 'dash'; m.t = 0; m.vx = (P.x - m.x) / d * 7.8; m.vy = (P.y - m.y) / d * 7.8; SFX.ms(); }
        } else {
          const ok = move3(m, m.vx, m.vy, 11);
          if (m.t > 34 || !ok) { m.st = 'go'; m.t = 0; m.cd = 55; }
        }
        for (const p0 of T.players) {
          if (!p0.down && Math.hypot(p0.x - m.x, p0.y - m.y) < 30 && state === 'play') {
            hurt3(p0, m.st === 'dash' ? 28 : 15, m.x, m.y);
            if (m.st === 'dash') { m.st = 'go'; m.cd = 55; }
          }
        }
      } else {
        if (m.st === 'go') {
          chase3(m, P.x, P.y, 1.55 + diff * 0.28);
          if (d < 74 && m.cd <= 0) { m.st = 'atk'; m.t = 0; SFX.gr(0.7); }
        } else {
          if (m.t === 22) {
            SFX.ms();
            for (const p0 of T.players) if (!p0.down && Math.hypot(p0.x - m.x, p0.y - m.y) < 86) hurt3(p0, 30, m.x, m.y);
          }
          if (m.t > 40) { m.st = 'go'; m.t = 0; m.cd = 26; }
        }
      }
    }
    for (const a of T.m) for (const b of T.m) if (a !== b && a.st !== 'die' && b.st !== 'die') {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 38 && d > 0) move3(a, (a.x - b.x) / d, (a.y - b.y) / d, 11);
    }
  }

  for (const s of T.b) {
    for (let i = 0; i < 2 && s.life > 0; i++) {
      s.x += s.vx / 2; s.y += s.vy / 2;
      const m = T.m.find(m => m.st !== 'die' && Math.hypot(m.x - s.x, m.y - s.y) < 34);
      if (m) {
        s.life = 0; m.hp--;
        move3(m, s.vx, s.vy, 11);
        burst(s.x, s.y - 38, '#d9a066', 8); SFX.mh();
        if (m.hp <= 0) {
          m.st = 'die'; m.t = 0;
          T.cb = T.ct > 0 ? (T.cb | 0) + 1 : 1; T.ct = 180;
          const bn = Math.min(T.cb - 1, 5) * 50;
          kills++; score += 250 + bn;
          pop('+' + (250 + bn) + (T.cb > 1 ? ' COMBO x' + T.cb : ''), m.x, m.y - 80, T.cb > 1 ? '#ff9f43' : '#ffd23f');
          SFX.md();
          if (Math.random() < 0.25) drops.push({ x: m.x, y: m.y, t: 700, k: Math.random() < 0.65 ? 'water' : 'coffee' });
        } else if (m.st !== 'dash' && m.st !== 'fall') { m.st = 'hit'; m.t = 0; }
      } else if (SOL.some(b => b[2] - b[0] > 30 && s.x > b[0] + 14 && s.x < b[2] - 14 && s.y > b[1] + 8 && s.y < b[3] - 8)) {
        s.life = 0; burst(s.x, s.y - 38, '#ffe9a0', 4);
      }
    }
    s.life--;
  }
  T.b = T.b.filter(s => s.life > 0);
  T.m = T.m.filter(m => !m.gone);

  if (kills >= 18 && !T._halfBeat) {
    T._halfBeat = true;
    queueRadio('XERIFE', 'p1', 'Eles estão vindo em bando! Esquivem e usem as bombas!', 220, '#ffd23f');
  }

  if (T.bd < 2 && kills >= (T.bd ? 24 : 10)) {
    T.bd++;
    const [bx, by] = spot3(T.p.x + 70, T.p.y - 30);
    drops.push({ x: bx, y: by, t: 2400, k: 'bomb' });
    pop('BOMBA NO MAPA!', T.p.x, T.p.y - 110, '#ff9f43');
    jingle([440, 660], 'square');
  }
  for (const o of T.bo) {
    o.t++;
    if (o.t < 120 && o.t % (o.t > 80 ? 8 : 20) === 0) beep(o.t > 80 ? 1100 : 700, 0.05, 'square', 0, 0.05);
    if (o.t === 120) {
      sfxp('exp', 1); shake = 16; flash = 12; flashC = '#ffd27a';
      T.rings.push({ x: o.x, y: o.y, r: 10, max: 140, t: 22, col: '#ff9f43' });
      for (const m of T.m) {
        if (m.st === 'die') continue;
        const dd = Math.hypot(m.x - o.x, m.y - o.y) || 1;
        if (dd < 130) {
          m.hp -= 12;
          if (m.hp <= 0) { m.st = 'die'; m.t = 0; kills++; score += 250; pop('+250', m.x, m.y - 80, '#ffd23f'); SFX.md(); }
          else { m.st = 'hit'; m.t = 0; move3(m, (m.x - o.x) / dd * 30, (m.y - o.y) / dd * 30, 11); }
        }
      }
      for (const p0 of T.players) if (Math.hypot(p0.x - o.x, p0.y - o.y) < 80) hurt3(p0, 30, o.x, o.y);
      for (let i = 0; i < 24; i++) parts.push({ x: o.x, y: o.y - 20, vx: Math.random() * 10 - 5, vy: -Math.random() * 6, t: 40, col: i % 2 ? '#ff8a2a' : '#ffd23f' });
    }
  }
  T.bo = T.bo.filter(o => o.t < 170);
  T.rings = T.rings.filter(rg => --rg.t > 0);

  for (const d of drops) {
    d.t--;
    for (const p0 of T.players) {
      if (d.t > 0 && !p0.down && Math.hypot(d.x - p0.x, d.y - p0.y) < 30) {
        d.t = 0;
        if (d.k === 'bomb') { getINV(p0.idx).bombs++; persistShop(); pop('+1 BOMBA', p0.x, p0.y - 90, '#ff9f43'); }
        else if (d.k === 'water') { p0.water = Math.min(9, p0.water + 1); pop('+1 ÁGUA', p0.x, p0.y - 90, '#7dff9a'); }
        else { p0.coffee = Math.min(9, p0.coffee + 1); pop('+1 AGILIDADE', p0.x, p0.y - 90, '#4ff0d0'); }
        beep(990, 0.15, 'triangle');
      }
    }
  }
  drops = drops.filter(d => d.t > 0);
  pops.forEach(o => { o.y -= 0.6; o.t--; });
  pops = pops.filter(o => o.t > 0);
  parts.forEach(o => { o.x += o.vx; o.y += o.vy; o.vy += 0.18; o.t--; });
  parts = parts.filter(o => o.t > 0);

  // Camera midpoint between living players
  const alive = T.players.filter(p0 => !p0.down);
  const camSet = alive.length ? alive : [T.p];
  const avgX = camSet.reduce((s, p0) => s + p0.x + p0.ax * 40, 0) / camSet.length;
  const avgY = camSet.reduce((s, p0) => s + p0.y - 40 + p0.ay * 30, 0) / camSet.length;
  T.cx += (clamp(avgX - VW / 2, 0, MW - VW) - T.cx) * 0.09;
  T.cy += (clamp(avgY - VH / 2, 0, MH - VH) - T.cy) * 0.09;

  const allDead = T.players.every(p0 => p0.down || p0.lives <= 0);
  if (kills >= GOAL3) {
    score += Math.ceil(time) * 10;
    state = 'clear';
    endT = 0;
    save({ lv: 3, score });
    jingle([523, 659, 784, 1047, 784, 1047], 'square');
  } else if (allDead || time <= 0) {
    time = Math.max(0, time);
    state = 'over';
    endT = 0;
    jingle([392, 330, 262, 196, 131], 'sawtooth');
  }
}

function drawZ(m) {
  const z = m.z;
  const F = (n, s) => I['z_' + n][(t / s | 0) % I['z_' + n].length];
  const at = (n, s) => I['z_' + n][Math.min(I['z_' + n].length - 1, Math.max(0, m.t / s | 0))];
  let im;
  if (m.st === 'die') im = at('die', 8);
  else if (m.st === 'fall') im = m.t < 35 ? at('fall', 7) : m.t < 75 ? I.z_fall[4] : I.z_up[Math.min(4, (m.t - 75) / 7 | 0)];
  else if (m.st === 'atk') im = z === 2 ? I.z_heavy[m.t < 20 ? 3 : 1] : at('atk', 8);
  else if (m.st === 'hit') im = z === 2 ? I.z_heavy[0] : z === 1 ? I.z_fidle[0] : I.z_hit[1 + (Math.abs(m.t) / 4 | 0) % 2];
  else if (z === 1) im = F('frun', 8);
  else if (z === 2) im = F('heavy', 14).width ? I.z_heavy[(t / 14 | 0) % 2] : I.z_heavy[0];
  else if (z === 3 || m.run) im = F('run', 7);
  else im = F('walk', 10);
  if (!im || !im.width) return;
  shadow(m.x, m.y, z === 2 ? 32 : 24);
  x.globalAlpha = m.st === 'die' && m.t > 50 ? Math.max(0, (70 - m.t) / 20) : 1;
  x.filter = m.st === 'hit' ? 'brightness(1.9)' : 'brightness(1.25)';
  put(im, m.x, m.y + 4, im.height * ZK * (z === 2 ? 1.06 : 1), m.f < 0);
  x.filter = 'none';
  x.globalAlpha = 1;
  if (m.st !== 'die' && m.hp < m.maxHp) {
    r(m.x - 16, m.y - 96, 32, 4, '#300');
    r(m.x - 16, m.y - 96, 32 * clamp(m.hp / m.maxHp, 0, 1), 4, '#7dff9a');
  }
  if (m.st === 'atk' && m.t < 20) txt('!', m.x, m.y - 104, 26, '#b8ff5a');
}

function coldLighting() {
  x.save();
  x.beginPath();
  x.rect(0, OY, 480, 270);
  x.clip();
  x.translate(0, OY);
  x.scale(Z3, Z3);
  x.translate(-T.cx, -T.cy);
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.45;
  x.fillStyle = 'rgb(110,135,205)';
  x.fillRect(T.cx, T.cy, VW, VH);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'lighter';
  [[192, 640], [309, 800], [646, 785]].forEach(([X, Y], i) => {
    const k = flicker(i + 3);
    L2(X, Y - 70, 26, 26, '190,220,255', 0.1 * k);
    L2(X, Y + 26, 70, 24, '160,200,255', 0.1 * k);
    cone(X, Y - 72, 8, 60, Y + 22, '180,215,255', 0.04 * k);
  });
  for (const o of OCC) {
    const b = o[2], w = b[2] - b[0];
    if (w > 95 && b[2] > T.cx && b[0] < T.cx + VW && b[3] > T.cy && b[1] < T.cy + VH) {
      const hx = b[0] + 9, hy = b[3] - 12, k = 0.8 + 0.2 * Math.sin(t / 30 + b[0]);
      cone(hx - 8, hy, 3, 22, hy + 44, '200,230,255', 0.045 * k);
      x.fillStyle = 'rgba(220,240,255,' + 0.8 * k + ')';
      x.fillRect(hx - 1, hy - 1, 3, 2);
      x.fillRect(hx + 9, hy - 3, 3, 2);
      L2(hx, hy, 12, 6, '200,230,255', 0.12);
    }
  }
  x.globalCompositeOperation = 'source-over';
  drawDust(T.cx, T.cy, T.cx + VW, T.cy + VH, '190,215,255');
  x.restore();
}

function hud3() {
  r(0, 0, 480, OY, '#17101f');
  r(0, OY - 2, 480, 2, '#f47b20');
  if (!coop) {
    const p1 = T.p;
    txt('PONTOS: ' + score.toLocaleString('pt-BR'), 10, 20, 14, '#ffe2a8', 'left');
    x.fillStyle = '#8a5a10'; x.beginPath(); x.arc(18, 36, 8, 0, 7); x.fill();
    x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(18, 36, 6, 0, 7); x.fill();
    txt('VIDA: ' + p1.lives, 470, 20, 14, '#ffe2a8', 'right');
    r(368, 29, 104, 13, '#c9c4d6'); r(370, 31, 100, 9, '#0b0710');
    r(370, 31, clamp(p1.hp, 0, 100), 9, '#e0383a');
    txt('MONSTROS ' + kills + '/' + GOAL3, 240, 17, 11, '#7dff9a');
    txt(Math.ceil(time) + 's', 240, 34, 14, time < 20 && t % 30 < 15 ? '#ff6b57' : '#4ff0d0');
    r(180, 40, 120, 5, '#0b0710'); r(181, 41, 118 * clamp(p1.en, 0, 100) / 100, 3, '#8be04a');
    bottle(140, 24); txt('x' + p1.water, 152, 29, 9, '#fff', 'left');
    cup(324, 24); txt('x' + p1.coffee, 336, 29, 9, '#fff', 'left');
  } else {
    const p1 = T.p, p2 = T.p2;
    // P1 left
    txt('P1 ♥' + p1.lives, 8, 15, 9, '#7dff9a', 'left');
    r(8, 19, 94, 8, '#0b0710'); r(9, 20, 92 * clamp(p1.hp, 0, 100) / 100, 6, '#e0383a');
    r(8, 29, 94, 4, '#0b0710'); r(9, 30, 92 * clamp(p1.en, 0, 100) / 100, 2, '#8be04a');
    bottle(116, 24); txt(p1.water, 124, 27, 8, '#7dff9a', 'left');
    cup(142, 24); txt(p1.coffee, 151, 27, 8, '#4ff0d0', 'left');
    txt('B:' + INV.bombs + ' K:' + INV.korg, 8, 44, 7, '#ff9f43', 'left');

    // Center
    txt('MONSTROS ' + kills + '/' + GOAL3, 240, 15, 10, '#7dff9a');
    txt(Math.ceil(time) + 's', 240, 32, 13, time < 20 && t % 30 < 15 ? '#ff6b57' : '#4ff0d0');
    txt('PTS: ' + score.toLocaleString('pt-BR'), 240, 44, 7.5, '#ffe2a8');

    // P2 right
    txt('♥' + p2.lives + ' P2', 472, 15, 9, '#ff9f43', 'right');
    r(378, 19, 94, 8, '#0b0710'); r(379, 20, 92 * clamp(p2.hp, 0, 100) / 100, 6, '#e0383a');
    r(378, 29, 94, 4, '#0b0710'); r(379, 30, 92 * clamp(p2.en, 0, 100) / 100, 2, '#8be04a');
    bottle(334, 24); txt(p2.water, 342, 27, 8, '#7dff9a', 'left');
    cup(358, 24); txt(p2.coffee, 367, 27, 8, '#4ff0d0', 'left');
    txt('I:' + INV2.bombs + ' N:' + INV2.korg, 472, 44, 7, '#ff9f43', 'right');
  }
}

function drawPlayer3Sprite(pl) {
  shadow(pl.x, pl.y, 22);
  if (pl.agil > 0 && !pl.down) {
    x.strokeStyle = '#4ff0d0';
    x.lineWidth = 2;
    x.beginPath();
    x.ellipse(pl.x, pl.y, 28, 10, t / 9, 0, 5);
    x.stroke();
  }
  const bank = pl.idx === 1 && I2.idle ? I2 : I;
  const pickF = (k, sp = 8) => (bank[k] && bank[k].length) ? bank[k][(t / sp | 0) % bank[k].length] : I[k][(t / sp | 0) % I[k].length];
  // walk3/run3 vêm das folhas clarkSprite.png / DexterSprite.png (src/p3_assets.js).
  // A cadência é normalizada pela quantidade de quadros para P1 e P2 andarem/correrem juntos,
  // mesmo com bancos de tamanhos diferentes.
  const pick3 = (k, alt, sp) => {
    const arr = (bank[k] && bank[k].length) ? bank[k] : null;
    if (!arr) return pickF(alt, sp);
    const per = sp * 6 / arr.length;
    return arr[(t / per | 0) % arr.length];
  };
  let im;
  if (state === 'over' || pl.down) im = bank.dead[0];
  else if (state === 'clear') im = pickF('win', 12);
  else if (pl.act === 'dance') im = I.dance[(pl.dt / 7 | 0) % I.dance.length];
  else if (pl.act === 'hurt') im = pickF('hurt', 7);
  else if (pl.act === 'heal') im = pickF('heal', 5);
  else if (pl.act === 'boost') im = bank.agil[Math.min(bank.agil.length - 1, (24 - pl.at) / 3 | 0)];
  else if (pl.act === 'atk' && !pl.mv) im = bank.atk[pl.at > 6 ? 0 : Math.min(1, bank.atk.length - 1)];
  else if (pl.dash > 0) im = bank.jump[Math.min(1, bank.jump.length - 1)];
  else if (pl.mv) im = (pl.run || pl.agil > 0) ? pick3('run3', 'run', 5) : pick3('walk3', 'walk', 7);
  else im = pickF('idle', 34);
  if (!im || !im.width) return;
  if (pl.inv > 0 && t % 8 < 3 && state === 'play' && !pl.down) return;

  const h = pl.act === 'dance' ? im.height * 0.62
    : pl.idx === 1 && I2.idle ? im.height * (92 / 100)
    : im.height * 0.78;
  x.filter = 'brightness(1.2)';
  put(im, pl.x, pl.y + 4, h, pl.f < 0);
  x.filter = 'none';
  if (pl.down && coop) {
    txt('AJUDAR! [E/.]', pl.x, pl.y - 54, 12, '#ff6b57');
  } else {
    x.fillStyle = pl.idx === 1 ? '#ff9f43' : '#ffd23f';
    x.beginPath();
    x.moveTo(pl.x - 8, pl.y - 106);
    x.lineTo(pl.x + 8, pl.y - 106);
    x.lineTo(pl.x, pl.y - 96);
    x.fill();
    if (coop) txt('P' + (pl.idx + 1), pl.x, pl.y - 112, 11, pl.idx ? '#ff9f43' : '#7dff9a');
  }
}

function draw3() {
  const Q = T.s;
  x.save();
  x.beginPath();
  x.rect(0, OY, 480, 270);
  x.clip();
  x.translate(0, OY);
  if (shake > 0.5) x.translate(Math.random() * shake - shake / 2, Math.random() * shake - shake / 2);
  x.scale(Z3, Z3);
  x.translate(-T.cx, -T.cy);

  if (I.map3[0].width) x.drawImage(I.map3[0], 0, 0);
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (const [X, Y] of [[192, 640], [309, 800], [646, 785]]) {
    const g = x.createRadialGradient(X, Y, 4, X, Y, 110);
    g.addColorStop(0, 'rgba(255,225,150,' + (0.17 + 0.02 * Math.sin(t / 9 + X)) + ')');
    g.addColorStop(1, 'rgba(255,225,150,0)');
    x.fillStyle = g;
    x.fillRect(X - 110, Y - 110, 220, 220);
  }
  const sg = x.createRadialGradient(656, 466, 2, 656, 466, 70);
  sg.addColorStop(0, 'rgba(255,60,30,' + (t % 40 < 20 ? 0.5 : 0.12) + ')');
  sg.addColorStop(1, 'rgba(255,60,30,0)');
  x.fillStyle = sg;
  x.fillRect(586, 396, 140, 140);
  x.restore();

  const L = [];
  OCC.forEach((o, i) => L.push([
    o[2][2] - o[2][0] < 30 ? o[2][3] : o[2][3] - (o[2][3] - o[2][1]) * 0.22,
    () => { const im = I.occ[i]; if (im && im.width) x.drawImage(im, o[0], o[1]); }
  ]));
  for (const d of drops) {
    L.push([d.y, () => {
      if (d.t < 150 && t % 10 < 5) return;
      shadow(d.x, d.y, 10);
      x.save();
      x.translate(d.x, d.y - 16 + Math.sin(t / 8) * 3);
      x.scale(1.4, 1.4);
      if (d.k === 'bomb') {
        const bi = I.bomb[0];
        if (bi.width) x.drawImage(bi, -14, -26, 28, 28 * bi.height / bi.width);
      } else (d.k === 'water' ? bottle : cup)(0, 0);
      x.restore();
    }]);
  }
  for (const o of T.bo) {
    L.push([o.y, () => {
      if (o.t < 120) {
        const bi = I.bomb[o.t > 100 ? 2 : (o.t / (o.t > 70 ? 5 : 12) | 0) % 2];
        shadow(o.x, o.y, 14);
        if (bi.width) put(bi, o.x, o.y + 2, 46, false);
      } else {
        const bi = I.bomb[3 + Math.min(4, (o.t - 120) / 8 | 0)];
        if (bi.width) put(bi, o.x, o.y - 20 + 140, 280, false);
      }
    }]);
  }
  for (const m of T.m) {
    L.push([m.y, () => {
      if (m.z !== undefined) { drawZ(m); return; }
      if (m.cart) {
        const dead = m.st === 'die';
        x.globalAlpha = dead ? Math.max(0, 1 - m.t / 60) : 1;
        shadow(m.x, m.y, 36);
        if (m.st === 'aim') {
          const tgt = nearestPlayer3(m.x, m.y);
          x.save();
          x.strokeStyle = 'rgba(255,90,69,0.55)';
          x.lineWidth = 2;
          x.setLineDash([8, 6]);
          x.beginPath();
          x.moveTo(m.x, m.y - 26);
          x.lineTo(tgt.x, tgt.y - 26);
          x.stroke();
          x.restore();
        }
        const sx = m.st === 'aim' ? Math.sin(t * 1.7) * 3 : 0;
        const hop = m.st === 'go' ? Math.abs(Math.sin(t / 5)) * 4 : 0;
        x.filter = (m.st === 'aim' || m.st === 'hit') ? (t % 8 < 4 ? 'brightness(1.9)' : 'brightness(1.2)') : 'brightness(1.2)';
        put(I.tcart[m.k], m.x + sx, m.y + 4 - hop, dead ? Math.max(30, 92 - m.t * 1.5) : 92, m.f < 0, dead ? m.f * Math.min(1.4, m.t / 14) : Math.sin(t / 6) * 0.05);
        x.filter = 'none';
        x.globalAlpha = 1;
        if (m.st === 'aim') txt('!', m.x, m.y - 100, 30, '#ff5a45');
      } else {
        shadow(m.x, m.y, 42);
        const im = m.st === 'go' ? A('mwalk', 7) : m.st === 'atk' ? I.matk[m.t < 16 ? 0 : m.t < 22 ? 1 : 2] : m.st === 'hit' ? I.mhit[(Math.abs(m.t) / 5 | 0) % 2] : I.mdie[Math.min(4, m.t / 9 | 0)];
        if (im.width) put(im, m.x, m.y + 6, im.height * 0.68, m.f < 0);
        if (m.st === 'atk' && m.t < 22) txt('!', m.x, m.y - 112, 30, '#ffd23f');
      }
      if (m.st !== 'die' && m.hp < m.maxHp) {
        r(m.x - 18, m.y - 84, 36, 4, '#300');
        r(m.x - 18, m.y - 84, 36 * clamp(m.hp / m.maxHp, 0, 1), 4, '#7dff9a');
      }
    }]);
  }

  L.push([Q.y, () => {
    shadow(Q.x, Q.y, 22);
    const w = Q.mv ? (t / 8 | 0) % 4 : 0;
    const i = Q.hurtT > 0 ? 16 + Math.min(2, (24 - Q.hurtT) / 8 | 0)
      : state === 'clear' ? 13
      : Q.push > 0 ? 11
      : Q.run ? [8, 14, 9, 15][(t / 6 | 0) % 4]
      : Q.fl > 0 ? 5
      : Q.rel > 0 ? (Q.mv ? (t % 16 < 8 ? 10 : w) : 10)
      : Q.point > 0 && !Q.mv ? 12
      : Q.aim ? [4, 6, 4, 7][w]
      : w;
    put(I.sx[i], Q.x, Q.y + 4, 94, Q.f < 0);
    txt('XERIFE', Q.x, Q.y - 90, 11, '#8fe4ff');
  }]);

  for (const pl of T.players) L.push([pl.y, () => drawPlayer3Sprite(pl)]);
  L.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());

  for (const rg of T.rings) {
    const p = 1 - rg.t / 22;
    x.save();
    x.strokeStyle = rg.col;
    x.globalAlpha = clamp(1 - p, 0, 1);
    x.lineWidth = 4;
    x.beginPath();
    x.arc(rg.x, rg.y, rg.r + p * (rg.max - rg.r), 0, Math.PI * 2);
    x.stroke();
    x.restore();
  }
  for (const s of T.b) {
    x.strokeStyle = s.who ? '#ffe27a' : s.ownerIdx === 1 ? '#ff9f43' : '#ff4a3a';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(s.x - s.vx * 2, s.y - 40 - s.vy * 2);
    x.lineTo(s.x, s.y - 40);
    x.stroke();
    r(s.x - 2, s.y - 42, 4, 4, '#fff');
  }
  parts.forEach(o => r(o.x, o.y, 4, 4, o.col));
  pops.forEach(o => txt(o.s, o.x, o.y, 15, o.col));
  if (state === 'play' && dev === 'kb' && M2.playActive && mode !== 2) {
    const X = M2.x / Z3 + T.cx, Y = (M2.y - OY) / Z3 + T.cy;
    x.strokeStyle = '#fff';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(X, Y, 10, 0, 7);
    x.moveTo(X - 16, Y); x.lineTo(X + 16, Y);
    x.moveTo(X, Y - 16); x.lineTo(X, Y + 16);
    x.stroke();
  }
  x.restore();

  coldLighting();

  if (flash > 0) {
    x.globalAlpha = flash / 50;
    r(0, OY, 480, 270, flashC);
    x.globalAlpha = 1;
  }
  hud3();
  if (state === 'play') {
    if (!coop) txt('BOMBAS (B): ' + INV.bombs + ' · KORG (V): ' + INV.korg, 472, 312, 8.5, INV.bombs ? '#ff9f43' : '#8a8fa8', 'right');
    txt(T.s.rel ? 'XERIFE: RECARREGANDO' : 'XERIFE: BALAS ' + T.s.ammo + '/6', 8, 312, 8.5, T.s.rel ? '#ffd23f' : '#8fe4ff', 'left');
    drawRadioBox(246);
  }

  const panel = (a, col, ...l) => {
    r(0, OY, 480, 270, 'rgba(8,10,22,.78)');
    txt(a, 240, 126, 20, col);
    l.forEach((s, i) => txt(s, 240, 154 + i * 17, 9.5));
  };
  const pad = D() === 'pad';
  if (state === 'ready') {
    panel('FASE 3', '#ffd23f', LV[2].name, 'Derrotem ' + GOAL3 + ' monstros junto com o Xerife!',
      coop ? 'P1: WASD + Shift correr + J + Espaço | P2: Setas + Shift Dir + ;/L' : (pad ? 'Direcional: andar · Shift: correr · □: atirar · ✕: esquiva' : 'WASD: andar · Shift: correr · J/clique: atirar · Espaço: esquiva · B: bomba'));
  }
  if (paused) {
    panel('PAUSA', '#fff',
      'P1: WASD mover · Shift correr · J atirar · Espaço esquiva · Q água · F agil · B bomba · V KORG',
      coop ? 'P2: Setas mover · Shift Dir correr · ;/L atirar · U água · O agil · I bomba · N KORG' : 'P: voltar · ESC: menu principal',
      'P: voltar · ESC: menu principal'
    );
  }
  if (state === 'over') {
    const gi = I.gover[0];
    x.globalAlpha = Math.min(1, endT / 25);
    if (gi.width) x.drawImage(gi, 0, 0, 480, 320);
    r(0, 0, 480, 50, 'rgba(8,10,22,.7)');
    r(0, 250, 480, 70, 'rgba(8,10,22,.82)');
    txt(time <= 0 ? 'TEMPO ESGOTADO' : 'GAME OVER', 240, 36, 26, '#ff6b57');
    txt('Monstros derrotados: ' + kills + '/' + GOAL3, 240, 272, 11);
    txt(pad ? 'START: tentar de novo · SELECT: menu' : 'ENTER: tentar de novo · L: Loja · ESC: menu', 240, 296, 9.5, '#ffd23f');
    x.globalAlpha = 1;
  }
  if (state === 'clear') {
    panel('ESTACIONAMENTO LIMPO!', '#7dff9a',
      'Pontos: ' + score.toLocaleString('pt-BR') + ' · Monstros derrotados: ' + kills,
      pad ? 'START: Loja & Fase 4' : 'ENTER: Loja do Richard & Fase 4 (O Depósito)'
    );
  }
}
