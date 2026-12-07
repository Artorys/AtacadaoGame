'use strict';

const BL4 = [[120, 150], [200, 150], [330, 215], [100, 288]];
const PR4 = [['cr', 24, 116], ['tr', 420, 300], ['fk', 40, 236], ['pl', 255, 222], ['pl', 270, 232], ['ds', 395, 120]];
let Q4 = null;
let BG4 = null;

window.__q = () => Q4;

function hitBL4(X, Y) {
  return BL4.some(([bx, by]) => Math.abs(X - bx) < 30 && Y < by + 4 && Y > by - 14);
}
function move4(e, dx, dy) {
  let ok = false;
  const nx = clamp(e.x + dx, 20, 444);
  if (dx && !hitBL4(nx, e.y)) { e.x = nx; ok = true; }
  const ny = clamp(e.y + dy, 98, 298);
  if (dy && !hitBL4(e.x, ny)) { e.y = ny; ok = true; }
  return ok;
}

function addMon4(t0, X, Y) {
  const hp = (t0 === 'b' ? 40 : t0 === 'p' ? 4 : 3) + (diff >= 3 ? diff - 2 : 0) + (t0 === 'b' ? diff * 6 : 0);
  Q4.mon.push({
    t: t0, x: X, y: Y, hp, maxHp: hp,
    on: t0 === 'b' ? 1 : 0,
    v: (t0 === 'b' ? 0.48 : t0 === 'p' ? 0.95 : 0.65) * (1 + diff * 0.07),
    f: 1, hit: 0, stun: 0, lng: 0, wake: 0, stuck: 0,
    side: Math.random() < 0.5 ? 1 : -1
  });
}

function makePlayer4(idx, x0, y0) {
  return {
    idx, x: x0, y: y0, f: 1, hp: 100, en: 100, agil: 0,
    ax: 1, ay: 0, cd: 0, inv: 0, am: 6, rl: 0,
    mf: 0, ft: 0, mt: 0, mk: 0, c2: 0,
    vx: 0, vy: 0, dash: 0, dc: 0, rc: 0, mvg: 0,
    water: 2, coffee: 1, down: false
  };
}

function init4() {
  const p1 = makePlayer4(0, 70, 195);
  const players = coop ? [p1, makePlayer4(1, 70, 228)] : [p1];
  Q4 = {
    p1,
    p2: players[1] || null,
    players,
    bul: [], mon: [], fx: [], dec: [], rings: [],
    R: { x: 46, y: 210, f: 1, mv: false },
    spots: [{ x: 340, y: 135, p: 0 }, { x: 395, y: 240, p: 0 }, { x: 200, y: 268, p: 0 }],
    t: 0, time: 125 * [1.3, 1, 0.8, 0.65, 0.5][diff],
    i: 0, ct: 0, sp: 120, boss: 0, pz: 0, win: 0, paused: 0, act: -1, shake: 0,
    _c4Beat1: false
  };
  drops = []; pops = []; parts = []; kills = 0; flash = 0; paused = false;
  clearRadio();
  queueRadio('REPOSITOR', 'p2', coop
    ? 'Chegamos no fundo do depósito! P1 e P2, cubram minha retaguarda enquanto armo as 3 C4!'
    : 'Chegamos no fundo do depósito! Cubra minha retaguarda enquanto eu armo as 3 C4!', 240, '#7dff9a');
}

const nB4 = () => Q4.spots.filter(s => s.p >= 100).length;

function aim4(pl) {
  const q = Q4;
  if (pl.idx === 0 && dev === 'kb' && M2.playActive && mode !== 2) {
    const tx = M2.x, ty = M2.y + 16;
    const d = Math.hypot(tx - pl.x, ty - pl.y) || 1;
    return [(tx - pl.x) / d, (ty - pl.y) / d];
  }
  let tg = null, bd = 280, near = null, nd = 420;
  for (const m of q.mon) {
    if (!m.on) continue;
    const dx = m.x - pl.x, dy = m.y - pl.y, d = Math.hypot(dx, dy);
    if (!d) continue;
    const dot = (dx * pl.ax + dy * pl.ay) / d;
    if (d < bd && dot > 0.2) {
      bd = d;
      tg = [dx / d, dy / d];
    }
    if (d < nd) {
      nd = d;
      near = [dx / d, dy / d];
    }
  }
  return tg || near || [pl.ax, pl.ay];
}

function stepOnePlayer4(pl, inp) {
  const q = Q4;
  if (pl.mf > 0) pl.mf--;
  if (pl.rc > 0) pl.rc--;
  if (pl.ft > 0) pl.ft--;
  if (pl.mt > 0) pl.mt--;
  if (pl.c2 > 0) pl.c2--;
  if (pl.cd > 0) pl.cd--;
  if (pl.inv > 0) pl.inv--;
  if (pl.dc > 0) pl.dc--;
  if (pl.agil > 0) pl.agil--;

  if (pl.down) { pl.mvg = 0; return; }

  const { any, once } = inp;
  const IV = getINV(pl.idx);

  const mx = (any('KeyD', 'ArrowRight') ? 1 : 0) - (any('KeyA', 'ArrowLeft') ? 1 : 0);
  const my = (any('KeyS', 'ArrowDown') ? 1 : 0) - (any('KeyW', 'ArrowUp') ? 1 : 0);
  const l = Math.hypot(mx, my) || 1;
  const boostMult = pl.agil > 0 ? 1.38 : 1;
  const sp0 = (pl.dash > 0 ? 4.2 : 1.8) * boostMult;
  const ez = pl.dash > 0 ? 0.5 : 0.24;
  if (pl.dash > 0) pl.dash--;
  pl.vx += (mx / l * sp0 - pl.vx) * ez;
  pl.vy += (my / l * sp0 * 0.85 - pl.vy) * ez;
  move4(pl, pl.vx, pl.vy);
  pl.mvg = Math.hypot(pl.vx, pl.vy);
  if (mx || my) {
    pl.ax = mx / l;
    pl.ay = my / l;
    if (mx) pl.f = mx;
  }

  // Co-op revive with E / . when near downed partner
  if (coop && once('KeyE')) {
    const partner = pl.idx === 0 ? q.p2 : q.p1;
    if (partner && partner.down && Math.hypot(partner.x - pl.x, partner.y - pl.y) < 34) {
      partner.down = false;
      partner.hp = 50;
      partner.inv = 90;
      burst(partner.x, partner.y - 16, '#7dff9a', 16);
      pop('REVIVEU!', partner.x, partner.y - 34, '#7dff9a');
      SFX.dr();
      return;
    }
  }

  if (once('ShiftLeft', 'ShiftRight', 'Space') && pl.dc <= 0 && (mx || my)) {
    pl.dash = 12;
    pl.dc = 50;
    pl.inv = Math.max(pl.inv, 16);
    burst(pl.x, pl.y, '#b0b3c0', 10);
    beep(260, 0.1, 'triangle', 0, 0.05, 520);
  }
  if (pl.mvg > 0.6 && q.t % 9 === 0) burst(pl.x, pl.y, pl.agil > 0 ? '#4ff0d0' : '#8a8d9a', 2);

  if (once('KeyQ')) {
    if (!pl.water) pop('Sem água', pl.x, pl.y - 38, '#ffd23f');
    else if (pl.hp < 100 || pl.en < 100) {
      pl.water--;
      pl.hp = Math.min(100, pl.hp + 30);
      pl.en = Math.min(100, pl.en + 40);
      flash = 12; flashC = '#3f6';
      burst(pl.x, pl.y - 18, '#7dff9a', 14);
      pop('CURA +30', pl.x, pl.y - 38, '#7dff9a');
      SFX.dr();
    }
  }
  if (once('KeyF') && pl.coffee > 0 && pl.agil <= 0) {
    pl.coffee--;
    pl.agil = 420;
    pop('SUPER AGILIDADE!', pl.x, pl.y - 38, '#4ff0d0');
    SFX.bo();
    vzp('b');
  }

  if (pl.rl > 0 && --pl.rl === 0) pl.am = 6;
  if (once('KeyR') && !pl.rl && pl.am < 6) pl.rl = 65;

  const shootKeys = coop ? ['KeyJ'] : ['KeyJ', 'KeyE'];
  if (any(...shootKeys) && pl.cd <= 0 && !pl.rl) {
    if (pl.am <= 0) {
      pl.rl = 65;
      sfxp('s7', 0.8, true);
    } else {
      const [dx, dy] = aim4(pl);
      if (Math.abs(dx) > 0.15) pl.f = dx > 0 ? 1 : -1;
      const ang = Math.atan2(dy, dx);
      const spread = IV.eshot ? [-0.22, 0, 0.22] : [0];
      for (const a of spread) {
        q.bul.push({
          x: pl.x, y: pl.y - 16,
          vx: Math.cos(ang + a) * 5.8, vy: Math.sin(ang + a) * 5.8,
          l: IV.eshot ? 42 : 72,
          d: IV.emag ? 2 : 1,
          mag: !!IV.emag,
          owner: pl.idx
        });
      }
      pl.am--;
      const baseCd = IV.eshot ? 24 : 14;
      pl.cd = pl.agil > 0 ? Math.round(baseCd * 0.72) : baseCd;
      pl.mf = 6; pl.rc = 5; pl.ft = 16;
      burst(pl.x + pl.f * 14, pl.y - 20, IV.emag ? '#ffe27a' : '#ffd23f', 2);
      q.fx.push({ x: pl.x, y: pl.y - 20, vx: -pl.f * (1 + Math.random()), vy: -2.2 - Math.random(), l: 22, c: '#f4c430' });
      try { sfxp('gun', IV.emag ? 0.65 : 0.45, false); } catch (e) { beep(200, 0.05, 'sawtooth'); }
    }
  }

  if (once('KeyB') && IV.bombs > 0) {
    IV.bombs--;
    persistShop();
    sfxp('exp', 0.9);
    q.shake = 16; flash = 12; flashC = '#ffd27a';
    q.rings.push({ x: pl.x, y: pl.y - 10, r: 8, max: 96, t: 18, col: '#ff9f43' });
    burst(pl.x, pl.y - 10, '#ff9f43', 26);
    for (const m of q.mon) {
      if (Math.hypot(m.x - pl.x, m.y - pl.y) < 96) { m.hp -= 6; m.on = 1; m.hit = 8; m.stun = 20; }
    }
  }

  const hasMelee = IV.efac || IV.eshot;
  const rClick = pl.idx === 0 && M2.r;
  if (hasMelee && (once('KeyK') || rClick) && pl.mt <= 0 && pl.c2 <= 0) {
    pl.mt = 18;
    pl.mk ^= 1;
    pl.c2 = 26;
    beep(IV.efac ? 320 : 220, 0.08, 'sawtooth');
  }
  if (pl.mt === 9) {
    const meleeDmg = IV.efac ? 3 : 2;
    for (const m of q.mon) {
      if (Math.abs(m.y - pl.y) < 28 && (m.x - pl.x) * pl.f > -8 && Math.abs(m.x - pl.x) < (m.t === 'b' ? 54 : 42)) {
        m.hp -= meleeDmg; m.on = 1; m.hit = 8;
        move4(m, pl.f * 12, 0);
        if (m.t !== 'b') m.stun = 14;
        burst(m.x, m.y - 14, '#e6e6e6', 8);
        SFX.mh();
      }
    }
  }
}

function nearestPlayer4(X, Y) {
  const alive = Q4.players.filter(p0 => !p0.down);
  if (!alive.length) return Q4.p1;
  let best = alive[0], bd = Math.hypot(alive[0].x - X, alive[0].y - Y);
  for (const p0 of alive) {
    const d = Math.hypot(p0.x - X, p0.y - Y);
    if (d < bd) { bd = d; best = p0; }
  }
  return best;
}

function step4() {
  const q = Q4, FZ = window.__fz > 0;
  q.t++;
  if (!FZ) q.time -= 1 / 60;
  if (q.time < 10 && q.time > 0 && Math.ceil(q.time) !== Math.ceil(q.time + 1 / 60)) beep(1000, 0.05);

  q.fx.forEach(pt => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.l--; });
  q.fx = q.fx.filter(pt => pt.l > 0);
  q.dec.forEach(d => d.l--);
  q.dec = q.dec.filter(d => d.l > 0);
  q.rings = q.rings.filter(rg => --rg.t > 0);
  pops.forEach(o => { o.y -= 0.5; o.t--; });
  pops = pops.filter(o => o.t > 0);

  stepOnePlayer4(q.p1, makePlayerInput(0));
  if (coop && q.p2) stepOnePlayer4(q.p2, makePlayerInput(1));

  // Bullets vs Monsters & Shelves
  for (const b of q.bul) {
    b.x += b.vx; b.y += b.vy; b.l--;
    if (hitBL4(b.x, b.y + 12)) { b.l = 0; burst(b.x, b.y, '#ffe9a0', 4); continue; }
    for (const m of q.mon) {
      if (m.on && b.l > 0 && Math.hypot(m.x - b.x, m.y - 16 - b.y) < (m.t === 'b' ? 34 : 20)) {
        b.l = 0; m.on = 1; m.hp -= b.d || 1; m.hit = 7;
        m.x = clamp(m.x + b.vx * (m.t === 'b' ? 0.12 : 0.55), 20, 444);
        m.y = clamp(m.y + b.vy * (m.t === 'b' ? 0.12 : 0.55), 98, 298);
        if (m.t !== 'b') m.stun = 7;
        burst(b.x, b.y, b.mag ? '#ffd23f' : '#ffe066', 5);
        beep(300, 0.04, 'square', 0, 0.04);
      }
    }
  }
  q.bul = q.bul.filter(b => b.l > 0);

  // Repositor NPC plants C4 if either P1 or P2 is near an unplanted spot
  let act = -1;
  for (let i = 0; i < q.spots.length; i++) {
    const s = q.spots[i];
    if (s.p < 100 && q.players.some(pl => !pl.down && Math.hypot(s.x - pl.x, s.y - pl.y) < 75)) {
      act = i;
      break;
    }
  }
  q.act = act;
  const follow = q.players.find(pl => !pl.down) || q.p1;
  const rt = act >= 0 ? q.spots[act] : { x: follow.x - 22, y: follow.y + 4 };
  {
    const rdx = rt.x - q.R.x, rdy = rt.y - q.R.y;
    q.R.mv = Math.hypot(rdx, rdy) > 3;
    if (Math.abs(rdx) > 2) q.R.f = rdx < 0 ? -1 : 1;
    q.R.x += rdx * 0.075;
    q.R.y += rdy * 0.075;
  }
  if (act >= 0 && Math.hypot(q.spots[act].x - q.R.x, q.spots[act].y - q.R.y) < 15) {
    const s = q.spots[act];
    s.p = Math.min(100, s.p + 100 / (60 * 3.2));
    if (s.p >= 100) {
      beep(880, 0.15, 'square');
      pop('BOMBA PLANTADA!', s.x, s.y - 30, '#ff6b6b');
      if (nB4() === 1 && !q._c4Beat1) {
        q._c4Beat1 = true;
        queueRadio('REPOSITOR', 'p2', 'Primeira C4 armada! Faltam mais duas!', 200, '#7dff9a');
      }
      if (nB4() === 2 && !q.boss) {
        q.boss = 1;
        addMon4('b', 420, 150);
        SFX.gr(1.2);
        q.shake = 12;
        queueRadio('XERIFE', 'p1', 'CUIDADO! A FONTE DESPERTOU! Descarreguem tudo nela!', 240, '#ff6b57');
      }
    }
  }

  // Monsters
  if (!FZ) {
    if (--q.sp <= 0 && q.mon.length < 7 + nB4() * 2 + diff + (coop ? 2 : 0)) {
      q.sp = Math.max(30, (130 - nB4() * 28) * (1 - diff * 0.12));
      const a = Math.random();
      addMon4(a < 0.5 ? 'c' : 'p', Math.random() < 0.5 ? 30 + Math.random() * 60 : 380 + Math.random() * 60, 105 + Math.random() * 185);
    }
    for (const m of q.mon) {
      if (m.hit > 0) m.hit--;
      const P = nearestPlayer4(m.x, m.y);
      const d = Math.hypot(m.x - P.x, m.y - P.y);
      if (!m.on) {
        if (d < 130 && d >= 105) m.wake = 1;
        else if (d < 105) { m.on = 1; m.wake = 0; SFX.gr(0.5); }
        continue;
      }
      const T2 = (q.act >= 0 && Math.hypot(m.x - q.R.x, m.y - q.R.y) < d + 40) ? q.R : P;
      const dx = T2.x - m.x, dy = T2.y - m.y, len = Math.hypot(dx, dy) || 1;
      if (m.stun > 0) m.stun--;
      else {
        let ang = Math.atan2(dy, dx);
        if (m.stuck > 0) { m.stuck--; ang += m.side * 1.3; }
        const sv = m.v * (m.lng > 0 ? 2.4 : 1);
        const ox = m.x, oy = m.y;
        move4(m, Math.cos(ang) * sv, Math.sin(ang) * sv);
        if (Math.hypot(m.x - ox, m.y - oy) < sv * 0.4 && m.stuck <= 0) { m.stuck = 24; m.side *= -1; }
        if (m.lng > 0) m.lng--;
        else if (len < 48 && len > 20 && !(q.t % (m.t === 'b' ? 55 : 70))) m.lng = 14;
      }
      for (const o of q.mon) if (o !== m && o.on) {
        const ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy);
        if (od < 16 && od > 0) move4(m, ox / od * 0.5, oy / od * 0.5);
      }
      m.f = dx < 0 ? -1 : 1;

      if (T2 === q.R && q.act >= 0 && len < (m.t === 'b' ? 28 : 16)) {
        q.spots[q.act].p = Math.max(0, q.spots[q.act].p - 0.38);
      }
      for (const pl of q.players) {
        if (!pl.down && Math.hypot(pl.x - m.x, pl.y - m.y) < (m.t === 'b' ? 28 : 16) && pl.inv <= 0) {
          const dmg = (m.t === 'b' ? 18 : 9) * DIFF_MULT[diff];
          pl.hp -= dmg;
          pl.inv = 45;
          q.shake = 8;
          flash = 14; flashC = '#f33';
          SFX.hu();
          pop('-' + Math.round(dmg), pl.x, pl.y - 36, '#ff6b57');
          if (pl.hp <= 0 && coop) {
            const partner = pl.idx === 0 ? q.p2 : q.p1;
            if (partner && !partner.down) {
              pl.hp = 0; pl.down = true;
              pop('P' + (pl.idx + 1) + ' CAÍDO!', pl.x, pl.y - 46, '#ff6b57');
            }
          }
        }
      }
    }
  }

  q.mon = q.mon.filter(m => {
    if (m.hp > 0) return 1;
    burst(m.x, m.y - 14, '#5fbf3a', m.t === 'b' ? 30 : 16);
    burst(m.x, m.y - 14, '#8a5a2b', m.t === 'b' ? 16 : 8);
    q.dec.push({ x: m.x, y: m.y, l: 420 });
    const pts = m.t === 'b' ? 800 : 100;
    score += pts; kills++; SFX.md();
    pop('+' + pts, m.x, m.y - 30, '#9fe870');
    if (m.t === 'b') {
      q.shake = 18;
      q.rings.push({ x: m.x, y: m.y - 20, r: 10, max: 110, t: 24, col: '#7dff9a' });
      drops.push({ x: m.x, y: m.y, t: 1200, k: 'water' });
    } else if (Math.random() < 0.25) {
      drops.push({ x: m.x, y: m.y, t: 700, k: Math.random() < 0.65 ? 'water' : 'coffee' });
    }
    return 0;
  });

  for (const d of drops) {
    d.t--;
    for (const pl of q.players) {
      if (d.t > 0 && !pl.down && Math.hypot(d.x - pl.x, d.y - pl.y) < 22) {
        d.t = 0;
        if (d.k === 'water') { pl.water = Math.min(9, pl.water + 1); pop('+1 ÁGUA', pl.x, pl.y - 34, '#7dff9a'); }
        else { pl.coffee = Math.min(9, pl.coffee + 1); pop('+1 AGILIDADE', pl.x, pl.y - 34, '#4ff0d0'); }
        beep(990, 0.15, 'triangle');
      }
    }
  }
  drops = drops.filter(d => d.t > 0);

  const allDead = q.players.every(pl => pl.down || pl.hp <= 0);
  if (nB4() >= 3) {
    q.win = 1;
    score += Math.ceil(q.time) * 10;
    save(null);
    state = 'ending';
    endSeqT = 0; endPage = 0;
    jingle([523, 659, 784, 1047, 784, 1047], 'square');
  } else if (allDead || q.time <= 0) {
    q.time = Math.max(0, q.time);
    q.win = 0;
    state = 'over';
    endT = 0;
    jingle([392, 330, 262, 196, 131], 'sawtooth');
  }
}

function pf4(k, fi, X, Y, fl, rot, sx, sy) {
  const im = getSP(k);
  if (!im || !im.width) return;
  const fw = im.width / 8, h = 46, w = fw * h / im.height;
  x.save();
  x.translate(X, Y);
  if (rot) x.rotate(rot);
  x.scale((fl < 0 ? -1 : 1) * (sx || 1), sy || 1);
  x.drawImage(im, fi * fw + 1, 0, fw - 2, im.height, -w / 2, -h, w, h);
  x.restore();
}
function ps4(k, X, Y, h, f, rot, sx, sy) {
  const im = getSP(k);
  if (!im || !im.width) return;
  const w = im.width * h / im.height;
  x.save();
  x.translate(X, Y);
  if (rot) x.rotate(rot);
  x.scale((f < 0 ? -1 : 1) * (sx || 1), sy || 1);
  x.drawImage(im, -w / 2, -h, w, h);
  x.restore();
}
function sp4(k, X, Y, h, f) {
  const im = getSP(k);
  if (im) put(im, X, Y, h || im.height, f < 0);
}

function mkbg4() {
  const req = ['it', 'wl', 'dk', 'cd', 'sg', 'pn', 'ex', 'lt', 'la', 'ck', 'go'];
  if (!req.every(k => SP[k] && SP[k].width > 0)) return null;
  const c2 = document.createElement('canvas');
  c2.width = 480; c2.height = 320;
  const g = c2.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#262936'; g.fillRect(0, 0, 480, 320);
  const it = SP.it, w = it.width - 1, h = it.height - 1;
  let sd = 5; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  for (let rw = 0; rw * h / 2 < 250; rw++) {
    for (let cl = -1; cl * w < 490; cl++) {
      const X = cl * w + (rw % 2) * w / 2, Y = 76 + rw * h / 2;
      g.drawImage(it, X, Y, it.width, it.height);
      g.fillStyle = 'rgba(10,12,22,' + (rnd() * 0.3) + ')';
      g.beginPath(); g.moveTo(X + it.width / 2, Y); g.lineTo(X + it.width, Y + it.height / 2); g.lineTo(X + it.width / 2, Y + it.height); g.lineTo(X, Y + it.height / 2); g.fill();
    }
  }
  g.strokeStyle = '#d9a521'; g.lineWidth = 3; g.setLineDash([16, 9]);
  g.beginPath(); g.moveTo(20, 170); g.lineTo(300, 310); g.moveTo(250, 100); g.lineTo(440, 195); g.stroke();
  g.setLineDash([]);
  const dr = (k, X, Y, hh) => { const im = SP[k], ww = im.width * hh / im.height; g.drawImage(im, X - ww / 2, Y - hh, ww, hh); };
  g.globalAlpha = 0.5; dr('la', 280, 300, 46); dr('ck', 90, 240, 26); dr('ck', 360, 160, 26);
  g.globalAlpha = 0.8; dr('go', 150, 250, 22); dr('go', 410, 215, 22); g.globalAlpha = 1;
  g.fillStyle = '#2b2f3d'; g.fillRect(0, 0, 480, 84);
  const ww = SP.wl.width * 64 / SP.wl.height;
  for (let X = 0; X < 480; X += ww - 1) g.drawImage(SP.wl, X, 22, ww, 64);
  g.fillStyle = '#14161f'; g.fillRect(0, 0, 480, 22);
  g.fillStyle = '#f4c430'; g.fillRect(0, 84, 480, 3);
  g.fillStyle = '#14161f'; g.fillRect(0, 87, 480, 2);
  g.fillStyle = '#303444'; g.beginPath(); g.moveTo(436, 106); g.lineTo(480, 80); g.lineTo(480, 320); g.lineTo(436, 320); g.fill();
  g.fillStyle = '#232633'; for (let i = 0; i < 4; i++) g.fillRect(442 + i * 10, 108 - i * 5, 2, 212);
  g.fillStyle = '#d9a521'; g.fillRect(436, 106, 3, 214);
  dr('dk', 70, 84, 60); dr('cd', 462, 232, 66); dr('sg', 460, 150, 18); dr('pn', 300, 70, 24); dr('ex', 360, 76, 26); dr('lt', 160, 36, 26); dr('lt', 330, 36, 26);
  return c2;
}

function wareLighting() {
  const q = Q4;
  if (!q) return;
  x.save();
  x.beginPath(); x.rect(0, 40, 480, 264); x.clip();
  x.globalCompositeOperation = 'lighter';
  [160, 330].forEach((X, i) => {
    const k = flicker(i + 7);
    L2(X, 48, 22, 6, '255,235,190', 0.14 * k);
    cone(X, 52, 12, 52, 230, '255,230,170', 0.03 * k);
    L2(X, 236, 60, 12, '255,225,160', 0.07 * k);
  });
  L2(462, 215, 26, 52, '200,240,255', 0.1);
  L2(460, 150, 24, 10, '255,60,60', 0.2 + 0.08 * Math.sin(t / 12));
  for (const s of q.spots) if (s.p >= 100) L2(s.x, s.y, 28, 15, '255,40,40', 0.2 + 0.2 * (Math.sin(t / 6) > 0 ? 1 : 0));
  for (const pl of q.players) if (pl.mf > 0) L2(pl.x, pl.y - 20, 50, 32, '255,210,120', 0.28);
  if (window.__fz > 0) L2(q.p1.x, q.p1.y - 20, 90, 60, '110,170,255', 0.1);
  for (const m of q.mon) if (m.t === 'b') L2(m.x, m.y, 42, 18, '210,50,40', 0.14 + 0.05 * Math.sin(t / 10));
  glint(20, 100, 440, 190);
  x.globalCompositeOperation = 'source-over';
  drawDust(20, 90, 460, 300, '255,235,190');
  x.restore();
}

function drawPlayer4(pl) {
  const q = Q4;
  if (pl.inv > 0 && q.t % 6 < 3 && state === 'play' && !pl.down) return;
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.beginPath(); x.ellipse(pl.x, pl.y + 2, 11, 3.6, 0, 0, Math.PI * 2); x.fill();

  if (pl.agil > 0 && !pl.down) {
    x.strokeStyle = '#4ff0d0'; x.lineWidth = 1.5;
    x.beginPath(); x.ellipse(pl.x, pl.y, 16, 6, t / 8, 0, Math.PI * 2); x.stroke();
  }
  const mv = pl.mvg > 0.6, wb = mv ? Math.abs(Math.sin(q.t / 4)) * 2.5 : 0, dsh = pl.dash > 0;
  const rt = mv ? Math.sin(q.t / 4) * 0.07 : 0;
  const sxx = dsh ? 1.2 : 1 + (mv ? Math.sin(q.t / 2) * 0.04 : 0);
  const syy = dsh ? 0.85 : 1 - (mv ? Math.sin(q.t / 2) * 0.04 : 0);
  const IV = getINV(pl.idx);

  if (pl.idx === 1 && I2.idle) {
    // Player 2 (Repositor 2) in Phase 4 using crisp I2 sprites scaled to 38px!
    const pick2 = (k, sp = 7) => (I2[k] && I2[k].length) ? I2[k][(q.t / sp | 0) % I2[k].length] : I2.idle[0];
    let im = pl.down ? I2.dead[0]
      : pl.mt > 0 ? pick2('atk', 3)
      : pl.ft > 0 ? pick2('atk', 4)
      : pl.agil > 0 ? pick2('agil', 5)
      : dsh ? I2.jump[1]
      : mv ? pick2('run', 5)
      : pick2('idle', 24);
    if (im && im.width) put(im, pl.x, pl.y - wb, im.height * (38 / 100), pl.f < 0, rt, sxx, syy);
    if (pl.mt > 0) {
      // Melee slash arc for P2
      x.save();
      x.strokeStyle = IV.efac ? '#d8e4ff' : '#ffd23f';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(pl.x + pl.f * 10, pl.y - 18, 20, pl.f > 0 ? -1 : 2.1, pl.f > 0 ? 1 : 4.2);
      x.stroke();
      x.restore();
    }
    if (pl.mf > 0) sp4('fl', pl.x + pl.f * 17, pl.y - 22, IV.emag ? 17 : 13, pl.f);
  } else {
    if (pl.down) {
      ps4('xe', pl.x, pl.y, 34, pl.f, pl.f * 1.4, 1, 1);
    } else if (IV.efac || IV.eshot) {
      const m2 = pl.mt > 0;
      const k = m2 ? (IV.efac ? (pl.mk ? 'wv' : 'wh') : 'wm') : IV.eshot ? 'wd' : 'wh';
      const fi = m2 ? Math.min(7, Math.floor((18 - pl.mt) / 18 * 8)) : (pl.ft > 0 && IV.eshot) ? Math.min(7, Math.floor((16 - pl.ft) / 2)) : 0;
      pf4(k, fi, pl.x, pl.y - wb, pl.f, rt, sxx, syy);
    } else {
      ps4(pl.mf > 0 ? 'xs' : 'xe', pl.x - pl.f * (pl.rc > 0 ? pl.rc * 0.5 : 0), pl.y - wb, 36, pl.f, rt, sxx, syy);
    }
    if (pl.mf > 0) sp4('fl', pl.x + pl.f * 17, pl.y - 22, IV.emag ? 17 : 13, pl.f);
  }

  if (coop) {
    txt(pl.down ? 'AJUDAR!' : 'P' + (pl.idx + 1), pl.x, pl.y - 44, 7.5, pl.down ? '#ff6b57' : (pl.idx ? '#ff9f43' : '#7dff9a'));
  }
}

function draw4() {
  const q = Q4;
  r(0, 0, 480, 320, '#1c1f2b');
  if (!BG4) BG4 = mkbg4();
  if (BG4) x.drawImage(BG4, 0, 0);

  x.save();
  if (q.shake > 0) { q.shake--; x.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3); }
  for (const d of q.dec) { x.globalAlpha = Math.min(1, d.l / 200) * 0.8; sp4('go', d.x, d.y + 4, 16); x.globalAlpha = 1; }
  const sh = (X, Y, w) => { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(X, Y, w, w / 3, 0, 0, Math.PI * 2); x.fill(); };
  const L = [];
  for (const [bx, by] of BL4) L.push([by, () => { sp4('sh2', bx, by, 62); sp4('bx', bx - 8, by - 44, 16); sp4('bx', bx + 8, by - 48, 14); }]);
  for (const [k, X, Y] of PR4) L.push([Y, () => sp4(k, X, Y, { ds: 30, cr: 26, tr: 26, fk: 44, pl: 16 }[k])]);
  q.spots.forEach(s => L.push([s.y, () => {
    if (s.p >= 100) {
      sh(s.x, s.y + 4, 12); sp4('c4p', s.x, s.y + 6, 24);
      if (q.t % 40 < 20) r(s.x - 1, s.y - 13, 3, 3, '#ff3030');
      txt('C4', s.x, s.y - 18, 7, '#ff8a8a');
    } else {
      x.strokeStyle = q.t % 30 < 15 ? '#ff4b4b' : '#a02a2a';
      x.setLineDash([3, 3]); x.strokeRect(s.x - 14, s.y - 12, 28, 18); x.setLineDash([]);
      x.globalAlpha = 0.75; sp4('c4', s.x, s.y + 4, 15); x.globalAlpha = 1;
    }
  }]));

  for (const d of drops) {
    L.push([d.y, () => {
      if (d.t < 150 && t % 10 < 5) return;
      sh(d.x, d.y, 8);
      x.save(); x.translate(d.x, d.y - 10 + Math.sin(t / 8) * 2);
      (d.k === 'water' ? bottle : cup)(0, 0);
      x.restore();
    }]);
  }

  let bossRef = null;
  for (const m of q.mon) {
    if (m.t === 'b') bossRef = m;
    L.push([m.y, () => {
      const k = !m.on ? (m.t === 'p' ? 'pal' : 'box')
        : m.t === 'b' ? (q.t % 36 < 18 ? 'boss' : 'bossa')
        : m.t === 'p' ? 'mmv' : (q.t % 26 < 13 ? 'mrev' : 'matk');
      const bob = m.on ? Math.sin(q.t / 5 + m.x) * 1.6 : (m.wake ? Math.sin(q.t * 1.4) * 1.5 : Math.sin(q.t / 20) * 0.6);
      sh(m.x, m.y + 2, m.t === 'b' ? 30 : 13);
      x.save();
      if (m.hit > 0) x.filter = 'brightness(2.2)';
      ps4(k, m.x, m.y + bob, m.t === 'b' ? 62 : m.on ? (m.t === 'p' ? 30 : 34) : 26, m.f,
        m.on ? Math.sin(q.t / 6 + m.x) * 0.07 : 0, 1 + (m.lng > 0 ? 0.22 : 0), 1 - (m.lng > 0 ? 0.14 : 0));
      x.restore();
      if (m.wake && !m.on) txt('?', m.x, m.y - 32, 11, '#ffd23f');
      if (m.lng > 0) txt('!', m.x, m.y - (m.t === 'b' ? 74 : 44), 12, '#ff5a45');
      if (m.on && m.t !== 'b' && m.hp < m.maxHp) {
        r(m.x - 12, m.y - 38, 24, 3, '#300');
        r(m.x - 12, m.y - 38, 24 * clamp(m.hp / m.maxHp, 0, 1), 3, '#e33');
      }
    }]);
  }

  L.push([q.R.y, () => {
    sh(q.R.x, q.R.y + 2, 10);
    const pl = q.act >= 0 && q.spots[q.act].p < 100 && !q.R.mv;
    ps4(pl ? 'rp' : 'rep', q.R.x, q.R.y - (pl ? Math.abs(Math.sin(q.t / 3)) * 1.2 : q.R.mv ? Math.abs(Math.sin(q.t / 4)) * 2 : 0),
      pl ? 26 : 32, q.R.f || 1, q.R.mv ? Math.sin(q.t / 4) * 0.07 : 0, 1, 1);
  }]);

  for (const pl of q.players) L.push([pl.y, () => drawPlayer4(pl)]);
  L.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());

  for (const rg of q.rings) {
    const p = 1 - rg.t / 24;
    x.save(); x.strokeStyle = rg.col; x.globalAlpha = clamp(1 - p, 0, 1); x.lineWidth = 3;
    x.beginPath(); x.arc(rg.x, rg.y, rg.r + p * (rg.max - rg.r), 0, Math.PI * 2); x.stroke(); x.restore();
  }
  for (const b of q.bul) {
    x.strokeStyle = b.mag ? '#ffd23f' : b.owner === 1 ? '#ff9f43' : '#fff6a0';
    x.lineWidth = b.mag ? 3 : 2;
    x.beginPath(); x.moveTo(b.x, b.y); x.lineTo(b.x - b.vx * 1.3, b.y - b.vy * 1.3); x.stroke();
    x.lineWidth = 1;
  }
  for (const pt of q.fx) { x.globalAlpha = Math.min(1, pt.l / 12); r(pt.x, pt.y, 3, 3, pt.c); x.globalAlpha = 1; }
  parts.forEach(o => r(o.x, o.y, 3, 3, o.col));
  pops.forEach(o => txt(o.s, clamp(o.x, 40, 440), o.y, 10, o.col));

  if (state === 'play' && dev === 'kb' && M2.playActive && mode !== 2) {
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(M2.x, M2.y, 7, 0, Math.PI * 2);
    x.moveTo(M2.x - 11, M2.y); x.lineTo(M2.x + 11, M2.y);
    x.moveTo(M2.x, M2.y - 11); x.lineTo(M2.x, M2.y + 11); x.stroke();
  }
  x.restore();

  wareLighting();

  const gr = x.createRadialGradient(q.p1.x, q.p1.y - 20, 55, q.p1.x, q.p1.y - 20, 260);
  gr.addColorStop(0, 'rgba(8,8,20,0)'); gr.addColorStop(1, 'rgba(8,8,20,.58)');
  x.fillStyle = gr; x.fillRect(0, 40, 480, 264);

  if (flash > 0) { x.globalAlpha = flash / 50; r(0, 40, 480, 264, flashC); x.globalAlpha = 1; }
  if (q.p1.hp < 40 && state === 'play') {
    x.fillStyle = 'rgba(200,0,0,' + (0.08 + Math.abs(Math.sin(q.t / 12)) * 0.1) + ')';
    x.fillRect(0, 40, 480, 264);
  } else if (nB4() >= 1 && state === 'play') {
    x.fillStyle = 'rgba(255,0,0,' + Math.abs(Math.sin(q.t / 30)) * 0.05 + ')';
    x.fillRect(0, 40, 480, 264);
  }

  // HUD
  r(0, 0, 480, 42, 'rgba(10,10,20,.9)');
  r(0, 42, 480, 2, '#f47b20');
  const p1Pic = getSP('p1'), p2Pic = coop ? getPortraitImg('hface2') : getSP('p2');

  if (!coop) {
    if (p1Pic) x.drawImage(p1Pic, 6, 5, 26, 30);
    r(35, 7, 84, 9, '#0b0710'); r(36, 8, Math.max(0, q.p1.hp) * 0.82, 7, q.p1.hp < 40 ? '#ff3030' : '#e0383a');
    const wName = INV.emag && INV.eshot ? 'MAG+ESPING.' : INV.emag ? 'MAGNUM x2' : INV.eshot ? 'ESPINGARDA' : 'REVÓLVER';
    txt(q.p1.rl ? 'RECARREGANDO...' : wName + ' ' + q.p1.am + '/6', 36, 28, 7.5, q.p1.rl ? '#ffd23f' : '#8fe4ff', 'left');
    for (let i = 0; i < 6; i++) r(36 + i * 7, 32, 4, 6, i < q.p1.am ? (INV.emag ? '#ffd23f' : '#ffe9a0') : '#2c3042');
    if (p2Pic) x.drawImage(p2Pic, 130, 5, 26, 30);
    bottle(168, 22); txt('x' + q.p1.water, 176, 27, 8, '#7dff9a', 'left');
    cup(168, 36); txt('x' + q.p1.coffee, 178, 39, 7.5, '#4ff0d0', 'left');
    txt('BOMBAS: ' + nB4() + ' / 3', 284, 15, 9, '#ffd23f');
    for (let i = 0; i < 3; i++) { r(240 + i * 30, 21, 24, 12, i < nB4() ? '#b3262a' : '#2b2b35'); txt('C4', 252 + i * 30, 31, 8, i < nB4() ? '#fff' : '#777'); }
    const tm = Math.max(0, q.time), mm = Math.floor(tm / 60), ss = Math.floor(tm % 60);
    txt('TEMPO PARA A EXPLOSÃO', 472, 11, 7, '#ffb4b4', 'right');
    txt(String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'), 472, 30, 17, tm < 20 && q.t % 30 < 15 ? '#fff' : '#ff3b3b', 'right');
    txt('PTS: ' + score.toLocaleString('pt-BR'), 378, 38, 8, '#ffe2a8', 'right');
    r(0, 304, 480, 16, 'rgba(10,10,20,.86)');
    txt('B:BOMBA x' + INV.bombs + ' · V:KORG x' + INV.korg + (INV.efac ? ' · K:FACÃO' : INV.eshot ? ' · K:CORONHADA' : '') + ' · Q:ÁGUA · F:AGIL · SHIFT:ESQUIVA', 240, 315, 7, '#9fb0d8');
  } else {
    // 2P HUD Phase 4
    if (p1Pic) x.drawImage(p1Pic, 4, 6, 22, 26);
    txt('P1', 15, 40, 7, '#7dff9a');
    r(30, 6, 82, 7, '#0b0710'); r(31, 7, 80 * clamp(q.p1.hp, 0, 100) / 100, 5, '#e0383a');
    for (let i = 0; i < 6; i++) r(30 + i * 7, 16, 4, 5, i < q.p1.am ? (INV.emag ? '#ffd23f' : '#ffe9a0') : '#2c3042');
    bottle(84, 24); txt(q.p1.water, 92, 28, 7, '#7dff9a', 'left');
    cup(106, 24); txt(q.p1.coffee, 114, 28, 7, '#4ff0d0', 'left');
    txt('B:' + INV.bombs + ' V:' + INV.korg, 30, 39, 7, '#ff9f43', 'left');

    const tm = Math.max(0, q.time), mm = Math.floor(tm / 60), ss = Math.floor(tm % 60);
    txt('C4: ' + nB4() + '/3', 208, 14, 8.5, '#ffd23f');
    txt(String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'), 272, 16, 12, tm < 20 && q.t % 30 < 15 ? '#fff' : '#ff3b3b');
    for (let i = 0; i < 3; i++) { r(198 + i * 30, 20, 24, 11, i < nB4() ? '#b3262a' : '#2b2b35'); txt('C4', 210 + i * 30, 29, 7.5, i < nB4() ? '#fff' : '#777'); }
    txt('PTS: ' + score.toLocaleString('pt-BR'), 240, 40, 7.5, '#ffe2a8');

    if (p2Pic) x.drawImage(p2Pic, 454, 6, 22, 26);
    txt('P2', 465, 40, 7, '#ff9f43');
    r(368, 6, 82, 7, '#0b0710'); r(369, 7, 80 * clamp(q.p2.hp, 0, 100) / 100, 5, '#e0383a');
    for (let i = 0; i < 6; i++) r(408 + i * 7, 16, 4, 5, i < q.p2.am ? (INV2.emag ? '#ffd23f' : '#ffe9a0') : '#2c3042');
    bottle(354, 24); txt(q.p2.water, 362, 28, 7, '#7dff9a', 'left');
    cup(376, 24); txt(q.p2.coffee, 384, 28, 7, '#4ff0d0', 'left');
    txt('I:' + INV2.bombs + ' N:' + INV2.korg, 450, 39, 7, '#ff9f43', 'right');

    r(0, 304, 480, 16, 'rgba(10,10,20,.86)');
    txt('P1: WASD+J+K+Shift  |  P2: Setas+;/L+]+ShiftDir  |  PROTEJAM O COLEGA NAS C4!', 240, 315, 7, '#ffe9b0');
  }

  if (bossRef) {
    r(120, 48, 240, 12, '#0b0710');
    r(121, 49, 238 * clamp(bossRef.hp / bossRef.maxHp, 0, 1), 10, '#d8352f');
    txt('FONTE DO DEPÓSITO', 240, 57, 7.5, '#fff');
  }

  if (q.act >= 0 && state === 'play') {
    const s = q.spots[q.act];
    r(150, 66, 180, 14, '#0b0710');
    r(151, 67, s.p * 1.78, 12, '#6fdc3a');
    r(151, 67, s.p * 1.78, 4, '#a8f27e');
    txt('PLANTANDO C4... ' + (s.p | 0) + '%', 240, 64, 9, '#9fe870');
  }

  if (state === 'play') drawRadioBox(254);

  const panel = (a, col, ...l) => {
    r(0, 42, 480, 262, 'rgba(8,10,22,.8)');
    txt(a, 240, 122, 20, col);
    l.forEach((s, i) => txt(s, 240, 150 + i * 17, 9.5));
  };
  if (state === 'ready') {
    panel('FASE 4', '#ffd23f', LV[3].name, 'Fiquem perto dos pontos vermelhos para plantar as 3 C4!',
      coop ? 'P1 (Xerife): WASD+J+K | P2 (Colega): Setas+;/L+]' : 'WASD/Setas: mover · J/clique: atirar · K: golpe · Shift/Espaço: esquiva');
  }
  if (paused) {
    panel('PAUSA', '#fff',
      'P1: WASD mover · J atirar · K golpe · Q água · F agil · B bomba · V KORG',
      coop ? 'P2: Setas mover · ;/L atirar · ] golpe · U água · O agil · I bomba · N KORG' : 'P: voltar · ESC: menu principal',
      'P: voltar · ESC: menu principal'
    );
  }
  if (state === 'over') {
    panel(q.time <= 0 ? 'TEMPO ESGOTADO' : 'O DEPÓSITO CAIU...', '#ff6b57',
      'Bombas plantadas: ' + nB4() + '/3 · Pontos: ' + score.toLocaleString('pt-BR'),
      'ENTER: tentar de novo · L: Loja do Richard · ESC: menu'
    );
  }
}
