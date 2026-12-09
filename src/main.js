'use strict';

let korgFxT = 0;
let storySub = false;
let prevRKeys = {};
const rOnce = (...a) => a.some(n => remoteKeys2 && remoteKeys2[n] && !prevRKeys[n]);

function toMenu() {
  if (typeof netClose === 'function' && netRole) netClose();
  p4Start = 0; trophyT = 0; goldMin = 0; loadTop();
  state = 'title';
  sel = 0;
  sub = false;
  storySub = false;
  paused = false;
  clearRadio();
  try { VD.pause(); } catch (e) {}
  try { P4V.pause(); } catch (e) {}
}

function enterChapterFlow() {
  chapT = 0;
  state = 'chapter';
  SFX.mm();
}

function openShop(awardCoins = true) {
  let earned = 0;
  if (awardCoins) {
    const delta = Math.max(0, Math.floor((score - SHOP_ST.ls) / 6));
    const phaseBonus = lv > 0 ? lv * 100 : 0;
    earned = delta + phaseBonus;
    SHOP_ST.c += earned;
    SHOP_ST.ls = score;
    if (coop) {
      SHOP_ST2.c += earned;
      SHOP_ST2.ls = score;
    }
    persistShop();
  }
  window.__fz = 0;
  shopReset(earned);
  if (!seenShopCut) {
    seenShopCut = true;
    state = 'shopcut';
    VD.currentTime = 0;
    VD.muted = !sound;
    VD.volume = sound ? Math.min(1, vol / 10) : 0;
    VD.play().catch(() => {});
  } else {
    state = 'shop';
  }
}

function launchCurrentPhase(withCut = true) {
  takePhaseSnapshot();
  M2.playActive = false;
  window.__fz = 0;
  save({ lv, score });
  if (lv === 0 || lv === 1) {
    initPhase12();
    state = 'ready';
  } else if (lv === 2) {
    init3();
    if (withCut && !cutDone) {
      state = 'cut';
      cutI = 0; cutT = 0;
      cutSfx(0);
    } else state = 'ready';
  } else {
    init4();
    if (withCut && !p4CutDone) {
      state = 'p4cut';
      cutI = 0; cutT = 0;
      try { P4V.currentTime = 0; P4V.muted = !sound; P4V.volume = sound ? Math.min(1, vol / 10) : 0; P4V.play().catch(() => {}); } catch (e) {}
    } else state = 'ready';
  }
}

function stepMenu(once) {
  const n = sub ? 7 : (storySub ? 3 : 4);
  let ov = false;
  if (M2.on) {
    const topY = sub ? 158 : (storySub ? 176 : 176);
    const stepY = sub ? 14 : 15;
    const i = Math.floor((M2.y - 20 - topY + 11) / stepY);
    const left = sub ? 40 : 48;
    const right = sub ? 250 : 232;
    if (M2.x > left && M2.x < right && i >= 0 && i < n) {
      ov = true;
      if (M2.moved && i !== sel) { sel = i; SFX.mm(); }
    }
  }
  if (once('KeyW', 'ArrowUp')) { sel = (sel + n - 1) % n; SFX.mm(); }
  if (once('KeyS', 'ArrowDown')) { sel = (sel + 1) % n; SFX.mm(); }

  const side = (once('KeyD', 'ArrowRight') ? 1 : 0) - (once('KeyA', 'ArrowLeft') ? 1 : 0);
  const ok = once('Enter', 'Space', 'KeyE') || (M2.l && ov);
  const back = once('Escape') || M2.r;

  if (sub) {
    const ch = side || (ok ? 1 : 0);
    if (sel === 0 && ch) { sound = !sound; SFX.tg(); }
    else if (sel === 1 && ch) { vol = (vol + ch + 11) % 11; goAudio(); SFX.mm(); }
    else if (sel === 2 && ch) { diff = (diff + ch + 5) % 5; SFX.tg(); }
    else if (sel === 3 && ch) { mode = (mode + ch + 3) % 3; SFX.tg(); }
    else if (sel === 4 && ok) {
      keycfgSel = 0; keycfgWait = 0; keycfgMsg = ''; keycfgMsgT = 0;
      keyQueue.length = 0;
      state = 'keys'; SFX.mm();
    }
    else if (sel === 5 && ch) { toggleFS(); SFX.tg(); }
    else if (back || (sel === 6 && ok)) { sub = false; sel = 0; SFX.bk(); saveCfg(); }
    return;
  }

  if (storySub) {
    if (back) { storySub = false; sel = 0; SFX.bk(); return; }
    if (!ok) return;
    jingle([660, 990], 'square');
    if (sel === 0) {
      coop = false;
      slotMode = 'new';
      state = 'slots';
      sS = Math.max(0, curSlot);
      slotConfirm = -1;
      storySub = false;
    } else if (sel === 1) {
      coop = false;
      slotMode = 'load';
      state = 'slots';
      sS = Math.max(0, curSlot);
      slotConfirm = -1;
      storySub = false;
    } else {
      storySub = false;
      sel = 0;
      SFX.bk();
    }
    return;
  }

  if (!ok) return;
  jingle([660, 990], 'square');
  if (sel === 0) {
    storySub = true;
    sel = 0;
  } else if (sel === 1) {
    state = 'online';
    netLobbyMode = 0;
    sel = 0;
    netErr = '';
  } else if (sel === 2) {
    sub = true;
    sel = 0;
  } else {
    state = 'exit';
  }
}

function resetSlotInventories() {
  SHOP_ST = { c: 500, ls: 0 };
  SHOP_ST2 = { c: 500, ls: 0 };
  for (const iv of [INV, INV2]) {
    iv.bombs = iv.mag = iv.shot = iv.korg = iv.fac = 0;
    iv.sg = { iz: 0, bb: 0, dx: 0, twd: 0 };
    iv.sa = { iz: -1, bb: -1, dx: -1, twd: -1 };
    iv.eq = { mag: 1, shot: 1, fac: 1 };
  }
}

// Restaura um slot salvo no estado atual. `online` liga o co-op: o slot
// carrega o inventario/carteira do P1 e tambem os do P2, entao o save nao
// depende de quem seja o Jogador 2.
function applySavedSlot(index, online) {
  const s = SL[index];
  if (!s) return false;
  curSlot = index;
  lv = clamp(s.lv | 0, 0, LV.length - 1);
  score = s.score || 0;
  if (s.diff != null) diff = s.diff;
  coop = !!online;
  resetSlotInventories();
  if (s.ST) SHOP_ST = { ...s.ST };
  else SHOP_ST = { c: 500, ls: score };
  if (s.INV) normalizeInvObj(INV, s.INV);
  if (s.ST2) SHOP_ST2 = { ...s.ST2 };
  else SHOP_ST2 = { c: 500, ls: score };
  if (s.INV2) normalizeInvObj(INV2, s.INV2);
  cutDone = lv > 2;
  p4CutDone = false;
  slotConfirm = -1;
  return true;
}

function stepSlots(once) {
  const onlineMode = slotMode === 'online-new' || slotMode === 'online-load';
  let ov = -1;
  if (M2.on) {
    const i = Math.floor((M2.y - 92) / 38);
    if (M2.x > 50 && M2.x < 430 && i >= 0 && i < 4) {
      ov = i;
      if (M2.moved && i !== sS) { sS = i; slotConfirm = -1; SFX.mm(); }
    }
  }
  if (once('KeyW', 'ArrowUp')) { sS = (sS + 3) % 4; slotConfirm = -1; SFX.mm(); }
  if (once('KeyS', 'ArrowDown')) { sS = (sS + 1) % 4; slotConfirm = -1; SFX.mm(); }
  if (once('Escape') || M2.r) {
    slotConfirm = -1;
    if (onlineMode) { state = 'online'; netLobbyMode = 0; sel = 1; netErr = ''; }
    else state = 'title';
    SFX.bk();
    return;
  }

  if (once('KeyX', 'Delete') && SL[sS]) {
    if (slotConfirm === sS + 10) {
      SL[sS] = null; persistSlots(); slotConfirm = -1; SFX.bk();
      if (curSlot === sS) curSlot = -1;
    } else slotConfirm = sS + 10;
  } else if (once('Enter', 'Space', 'KeyE') || (M2.l && ov === sS)) {
    if (slotMode === 'load' || slotMode === 'online-load') {
      const s = SL[sS];
      if (!s) beep(150, 0.2, 'sawtooth');
      else if (slotMode === 'online-load') {
        slotConfirm = -1;
        startOnlineHost(sS, true);
      } else if (applySavedSlot(sS, false)) {
        enterChapterFlow();
      }
    } else if (SL[sS] && slotConfirm !== sS) {
      slotConfirm = sS;
      beep(300, 0.1);
    } else if (onlineMode) {
      slotConfirm = -1;
      startOnlineHost(sS, false);
    } else {
      curSlot = sS;
      SL[sS] = null;
      lv = 0; score = 0;
      resetSlotInventories();
      cutDone = false; p4CutDone = false; seenShopCut = false;
      persistSlots();
      persistShop();
      slotConfirm = -1;
      enterChapterFlow();
    }
  }
}

function stepEnding(once) {
  endSeqT++;
  if (once('Escape') || rOnce('Escape') || M2.r) { toMenu(); return; }
  if (endSeqT > 30 && (once('Enter', 'Space', 'KeyE') || rOnce('Enter', 'Space') || M2.l)) {
    if (endPage < 2) { endPage++; endSeqT = 0; SFX.mm(); }
    else toMenu();
  }
}

function drawSlots() {
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.imageSmoothingEnabled = false;
  r(0, 0, 480, 320, '#14121c');
  const onlineMode = slotMode === 'online-new' || slotMode === 'online-load';
  const title = slotMode === 'online-new' ? 'NOVO JOGO ONLINE: ESCOLHA O SLOT'
    : slotMode === 'online-load' ? 'CARREGAR JOGO ONLINE: ESCOLHA O SLOT'
      : slotMode === 'new' ? 'NOVO JOGO: ESCOLHA O SLOT'
        : 'CONTINUAR: ESCOLHA O SLOT';
  txt(title, 240, 38, 12.5, '#ffd23f');
  if (onlineMode) txt('O save guarda P1 e P2 juntos: qualquer amigo pode jogar como P2.', 240, 56, 8, '#8fe4ff');
  for (let i = 0; i < 4; i++) {
    const y = 92 + i * 38, s = SL[i], o = i === sS;
    r(50, y, 380, 32, o ? '#2a3470' : '#1b2145');
    r(50, y, 380, 2, o ? '#f47b20' : '#0b0710');
    txt('SLOT ' + (i + 1), 62, y + 13, 10, o ? '#ffd23f' : '#fff', 'left');
    const lvIdx = s ? clamp(s.lv | 0, 0, LV.length - 1) : 0;
    const chName = s ? 'CAP.' + (lvIdx + 1) + ' (' + LV[lvIdx].short + ') · ' + (s.score || 0).toLocaleString('pt-BR') + ' pts · ' + DIF[s.diff != null ? s.diff : 1] : '— VAZIO —';
    txt(chName, 62, y + 27, 8, s ? '#9fe870' : '#6b7194', 'left');
    if (s && s.ts) {
      const d = new Date(s.ts);
      txt(d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), 420, y + 13, 7.5, '#9fb0d8', 'right');
    }
    if (slotConfirm === i) txt('ENTER: SOBRESCREVER', 420, y + 27, 8, '#ff6b6b', 'right');
    if (slotConfirm === i + 10) txt('X: APAGAR MESMO?', 420, y + 27, 8, '#ff6b6b', 'right');
  }
  txt('W/S: escolher · ENTER: selecionar · X: apagar · ESC: voltar', 240, 310, 8, '#9fb0d8');
}

function drawMenu() {
  const MO = ['AUTO', 'TECLADO+MOUSE', 'CONTROLE'];
  if (sub) {
    r(40, 140, 210, 112, '#14121c');
    r(42, 142, 206, 108, '#1b2145');
  } else if (storySub) {
    r(48, 158, 186, 62, '#14121c');
    r(50, 160, 182, 58, '#1b2145');
  } else {
    r(48, 158, 186, 78, '#14121c');
    r(50, 160, 182, 74, '#1b2145');
  }
  const l = sub
    ? ['SOM: ' + (sound ? 'SIM' : 'NÃO'), 'VOLUME: ' + '|'.repeat(vol) + '.'.repeat(10 - vol), 'NÍVEL: ' + DIF[diff], 'JOGAR COM: ' + MO[mode], 'EDITAR TECLAS', 'TELA CHEIA: ' + (isFS() ? 'SIM' : 'NÃO'), 'VOLTAR']
    : (storySub
      ? ['NOVO JOGO', 'CARREGAR JOGO', 'VOLTAR']
      : ['JOGAR HISTÓRIA', 'JOGAR ONLINE', 'OPÇÕES', 'SAIR']);
  l.forEach((q, i) => {
    const y = (sub ? 158 : 176) + i * (sub ? 14 : 15), fs = 10;
    const col = i === sel ? '#ffd23f' : (!sub && !storySub && i === 1 ? '#4ff0d0' : '#fff');
    txt(q, sub ? 60 : 72, y, fs, col, 'left');
    if (i === sel) txt('➜', (sub ? 46 : 58) + (t % 30 < 15 ? 1 : 0), y, fs, '#f47b20', 'left');
  });
}

// ===== KEY REBINDING SCREEN (single local player) =====
function keycfgRows() {
  return KEY_ACTIONS.map((a, i) => {
    const col = i < 8 ? 0 : 1, row = i < 8 ? i : i - 8;
    return { x: 24 + col * 224, y: 92 + row * 13, w: 208, h: 12, idx: i };
  });
}
const keycfgResetRect = () => ({ x: 140, y: 204, w: 200, h: 20 });

function drawKeyConfig() {
  r(0, 0, 480, 320, '#0d1020');
  txt('EDITAR TECLAS', 240, 28, 16, '#ffd23f');

  txt('↑↓ / W S: ESCOLHER   ·   ENTER: DEFINIR TECLA', 240, 62, 8, '#9fb0d8');
  txt('DEL / X: PADRÃO   ·   ESC: SALVAR E VOLTAR', 240, 74, 8, '#9fb0d8');

  keycfgRows().forEach(row => {
    const a = KEY_ACTIONS[row.idx], on = row.idx === keycfgSel;
    r(row.x, row.y, row.w, row.h, on ? '#2a3470' : '#14121c');
    if (on) r(row.x, row.y, row.w, 1, '#f47b20');
    txt(a.label, row.x + 8, row.y + 9, 8, on ? '#ffd23f' : '#eef3ff', 'left');
    const keys = keyBinds[a.id] || [];
    txt(keys.length ? keys.map(keyLabel).join(' / ') : '—', row.x + row.w - 8, row.y + 9, 8, on ? '#4ff0d0' : '#8fe4ff', 'right');
  });

  const rr = keycfgResetRect(), ron = keycfgSel === KEY_ACTIONS.length;
  r(rr.x, rr.y, rr.w, rr.h, ron ? '#f47b20' : '#14121c');
  r(rr.x + 1, rr.y + 1, rr.w - 2, rr.h - 2, ron ? '#2a3470' : '#1b2145');
  txt('RESTAURAR PADRÃO', rr.x + rr.w / 2, rr.y + 14, 9, ron ? '#ffd23f' : '#fff');

  if (keycfgWait) {
    r(0, 0, 480, 320, 'rgba(5,7,14,0.78)');
    r(88, 112, 304, 96, '#14121c');
    r(90, 114, 300, 92, '#2a355c');
    r(92, 116, 296, 88, '#11162a');
    txt('PRESSIONE UMA TECLA', 240, 146, 13, '#ffd23f');
    txt(KEY_ACTIONS[keycfgSel] ? KEY_ACTIONS[keycfgSel].label : '', 240, 168, 10, '#4ff0d0');
    txt('ESC: cancelar', 240, 190, 8, '#9fb0d8');
  } else {
    if (keycfgMsgT > 0 && keycfgMsg) txt(keycfgMsg, 240, 240, 9, '#7dff9a');
    txt('DICA: se a tecla já estiver em uso, as duas ações trocam de lugar.', 240, 262, 7.5, '#6b7194');
    txt('SETAS / WASD continuam funcionando nos menus.', 240, 274, 7.5, '#6b7194');
    txt('RESERVADAS: ESC · P · M · G · TAB · F1-F12', 240, 288, 7.5, '#6b7194');
  }
}

function stepKeyConfig(once) {
  if (keycfgMsgT > 0) keycfgMsgT--;
  if (keycfgWait) {
    while (keyQueue.length) {
      const code = keyQueue.shift();
      if (code === 'Escape') { keycfgWait = 0; SFX.bk(); return; }
      if (/^F\d+$/.test(code) || ['KeyP', 'KeyM', 'KeyG', 'Tab'].includes(code)) {
        keycfgWait = 0;
        keycfgMsg = keyLabel(code) + ' É RESERVADA'; keycfgMsgT = 120;
        SFX.bk();
        return;
      }
      if (['ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(code)) continue;
      bindKey(keycfgSel, code);
      keycfgWait = 0;
      SFX.tg();
      return;
    }
    return;
  }

  const total = KEY_ACTIONS.length + 1;
  if (once('KeyW', 'ArrowUp')) { keycfgSel = (keycfgSel + total - 1) % total; SFX.mm(); }
  if (once('KeyS', 'ArrowDown')) { keycfgSel = (keycfgSel + 1) % total; SFX.mm(); }

  if (M2.on) {
    keycfgRows().forEach(row => {
      if (M2.x >= row.x && M2.x <= row.x + row.w && M2.y >= row.y && M2.y <= row.y + row.h) {
        if (M2.moved && keycfgSel !== row.idx) { keycfgSel = row.idx; SFX.mm(); }
        if (M2.l) {
          keycfgSel = row.idx; keycfgWait = 1; keyQueue.length = 0; keycfgMsgT = 0;
          SFX.mm();
        }
      }
    });
    const rr = keycfgResetRect();
    if (M2.x >= rr.x && M2.x <= rr.x + rr.w && M2.y >= rr.y && M2.y <= rr.y + rr.h) {
      if (M2.moved && keycfgSel !== KEY_ACTIONS.length) { keycfgSel = KEY_ACTIONS.length; SFX.mm(); }
      if (M2.l) {
        keyBinds = defaultKeyBinds();
        saveKeys();
        keycfgMsg = 'PADRÕES RESTAURADOS'; keycfgMsgT = 120; SFX.tg();
      }
    }
  }

  if (once('Delete', 'Backspace', 'KeyX')) {
    if (keycfgSel >= KEY_ACTIONS.length) {
      keyBinds = defaultKeyBinds();
      saveKeys();
      keycfgMsg = 'PADRÕES RESTAURADOS'; keycfgMsgT = 120;
    } else resetKeyBinding(keycfgSel);
    SFX.bk();
  }
  if (once('Enter', 'Space', 'KeyE')) {
    if (keycfgSel >= KEY_ACTIONS.length) {
      keyBinds = defaultKeyBinds();
      saveKeys();
      keycfgMsg = 'PADRÕES RESTAURADOS'; keycfgMsgT = 120;
    } else {
      keycfgWait = 1; keyQueue.length = 0; keycfgMsgT = 0;
    }
    SFX.mm();
  }
  if (once('Escape') || M2.r) {
    saveKeys();
    sub = true; sel = 4; state = 'title'; SFX.bk();
  }
}

function drawCutscene(arr, totalFrames, maxT, label) {
  r(0, 0, 480, 320, '#05070e');
  const im = arr[Math.min(cutI, arr.length - 1)];
  if (im && im.width) {
    x.save();
    x.imageSmoothingEnabled = true;
    const zoom = 1 + Math.min(0.03, cutT / maxT * 0.03);
    const dw = label === 'CAPÍTULO 4' ? 360 : 432;
    const dh = label === 'CAPÍTULO 4' ? 270 : 306;
    const dx = (480 - dw * zoom) / 2;
    const dy = (302 - dh * zoom) / 2;
    x.globalAlpha = Math.min(1, cutT / 14);
    x.drawImage(im, dx, dy, dw * zoom, dh * zoom);
    x.restore();
  }
  r(0, 0, 480, 18, 'rgba(8,10,20,0.82)');
  txt(label + ' · CENA ' + (cutI + 1) + '/' + totalFrames, 12, 12, 8, '#8fe4ff', 'left');
  txt(D() === 'pad' ? 'A: próxima · B: pular' : 'ENTER / CLIQUE: próxima · ESC: pular', 468, 12, 8, '#ffd23f', 'right');
  r(0, 315, 480, 5, '#141b2e');
  r(0, 315, Math.round(480 * clamp(cutT / maxT, 0, 1)), 5, '#f47b20');
}

function drawEnding() {
  r(0, 0, 480, 320, '#070a14');
  for (let i = 0; i < 18; i++) {
    const px = (i * 97 + t * (0.4 + (i % 3) * 0.2)) % 480;
    const py = 20 + ((i * 61 + Math.sin(t / 15 + i) * 14 + 260) % 260);
    r(px, py, 2, 2, i % 3 === 0 ? '#ffd23f' : i % 3 === 1 ? '#7dff9a' : '#8fe4ff');
  }
  r(0, 26, 480, 3, '#1d6b3a'); r(0, 29, 480, 2, '#f47b20');
  r(0, 286, 480, 2, '#f47b20'); r(0, 288, 480, 3, '#1d6b3a');

  if (endPage === 0) {
    txt('EPÍLOGO · AMANHECER NO CELEIRO', 240, 58, 14, '#ff9f43');
    r(40, 74, 400, 128, '#11162a'); r(41, 75, 398, 126, '#2a355c'); r(42, 76, 396, 124, '#151c33');
    spr(A('win', 12), coop ? 150 : 185, 192, 0, false);
    if (coop && I2.win) sprP2(A2('win', 12), 235, 192, false);
    const sxWin = I.sx[13];
    if (sxWin && sxWin.width) put(sxWin, coop ? 320 : 295, 192, 92, true);
    const story = 'Com as 3 Chaves Caveira recuperadas e o Colosso derrotado no celeiro, a horda recuou ao amanhecer. O Atacadão está a salvo!';
    wrapText(story, 370, 9).forEach((ln, i) => txt(ln, 240, 224 + i * 14, 9, '#eef3ff'));
  } else if (endPage === 1) {
    txt('RELATÓRIO FINAL DA MISSÃO', 240, 58, 14, '#7dff9a');
    r(54, 74, 372, 174, '#0b0e18'); r(55, 75, 370, 172, '#f47b20'); r(56, 76, 368, 170, '#141b2e');
    const rank = score >= 12000 ? 'S' : score >= 8000 ? 'A' : score >= 5000 ? 'B' : 'C';
    const rankCol = rank === 'S' ? '#ffd23f' : rank === 'A' ? '#7dff9a' : rank === 'B' ? '#8fe4ff' : '#ff9f43';
    txt('RANK FINAL', 345, 114, 9, '#9fb0d8');
    txt(rank, 345, 172, 54, rankCol);
    txt('PONTUAÇÃO: ' + score.toLocaleString('pt-BR'), 76, 112, 10, '#ffd23f', 'left');
    txt('MODO: ' + (coop ? '2 JOGADORES CO-OP' : '1 JOGADOR'), 76, 132, 9, '#7dff9a', 'left');
    txt('DIFICULDADE: ' + DIF[diff], 76, 152, 9, '#eef3ff', 'left');
    txt('MOEDAS P1: ' + SHOP_ST.c + (coop ? ' · P2: ' + SHOP_ST2.c : ''), 76, 172, 9, '#8fe4ff', 'left');
    txt('SUPERVISOR: "Até que enfim... ótimo turno!"', 240, 220, 8.5, '#ffe9b0');
  } else {
    txt('HERÓI DA REPOSIÇÃO', 240, 74, 18, '#ffd23f');
    txt('OBRIGADO POR JOGAR!', 240, 104, 12, '#7dff9a');
    txt('Uma aventura 8-bit de ação, reposição e sobrevivência.', 240, 136, 9, '#eef3ff');
    txt('Personagens: Repositor 1 · Repositor 2 · Supervisor · Xerife · Richard', 240, 160, 8, '#8fe4ff');
    txt('Trilha & Easter Eggs: Loja do Richard & Korg Minilogue', 240, 182, 8.5, '#b9b0d4');
    txt('Projeto de fã · Todos os 4 capítulos concluídos!', 240, 214, 9, '#ffd23f');
    spr(A('dance', 7), coop ? 205 : 240, 276, 3, false);
    if (coop && I2.win) sprP2(A2('win', 10), 275, 276, false);
  }
  txt(endPage < 2 ? 'ENTER / CLIQUE: continuar' : 'ENTER / CLIQUE: voltar ao menu', 240, 306, 9, '#ffd23f');
}

function triggerKorg(pIdx) {
  const iv = getINV(pIdx);
  if (iv.korg <= 0 || window.__fz > 0) return;
  iv.korg--;
  window.__fz = 180;
  korgFxT = 28;
  persistShop();
  SFXK.currentTime = 0;
  SFXK.volume = sound ? Math.min(1, vol / 10) : 0;
  SFXK.play().catch(() => {});
  pop('KORG P' + (pIdx + 1) + '! TEMPO CONGELADO!', 240, 76, '#9fe7ff');
}

function step() {
  poll();
  const p = n => keys[n] && !prev[n];
  const any = (...a) => a.some(n => keys[n]);
  const once = (...a) => a.some(p);
  const prevState = state;
  const done = () => {
    prev = { ...keys }; prev2 = { ...keys2 }; prevRKeys = { ...(remoteKeys2 || {}) }; M2.l = M2.r = 0; M2.moved = 0; pu = {};
    if (netRole === 'host') netSendState(prevState !== state);
  };

  t++;
  if (once('KeyM')) { sound = !sound; saveCfg(); }
  musicStep();

  if (netRole === 'guest' && netConnected) {
    netSendInput();
    // Guest: host is authoritative for game flow, but shop UI is local/separate.
    if (state === 'shop') { stepShop(once); return done(); }
    if (state === 'shopcut') {
      try {
        VD.muted = !sound;
        VD.volume = sound ? Math.min(1, vol / 10) : 0;
        if (VD.ended) { VD.currentTime = 0; }
        if (VD.paused) { const p = VD.play(); if (p && p.catch) p.catch(() => {}); }
      } catch (e) {}
      // Host controls transition; P2 just watches.
      if (once('Escape')) { try { VD.pause(); } catch (e) {} toMenu(); }
      return done();
    }
    if (once('Escape')) toMenu();
    return done();
  }

  if (fadeTarget > fadeAlpha) {
    fadeAlpha = Math.min(1, fadeAlpha + fadeSpeed);
    if (fadeAlpha >= 1 && fadeCb) { const cb = fadeCb; fadeCb = null; fadeTarget = 0; cb(); }
    return done();
  } else if (fadeAlpha > 0) {
    fadeAlpha = Math.max(0, fadeAlpha - fadeSpeed);
  }

  if (state === 'title') { stepMenu(once); return done(); }
  if (state === 'keys') { stepKeyConfig(once); return done(); }
  if (state === 'online') { stepOnlineLobby(once); return done(); }
  if (state === 'slots') { stepSlots(once); return done(); }
  if (state === 'exit') { if (once('Enter', 'Space', 'KeyE', 'Escape') || M2.l || M2.r) toMenu(); return done(); }

  if (state === 'chapter') {
    chapT++;
    if (once('Enter', 'Space', 'KeyE', 'Escape') || rOnce('Enter', 'Space', 'Escape') || M2.l || M2.r) openShop(lv > 0);
    return done();
  }

  if (state === 'shopcut') {
    const sk = once('Enter', 'Space', 'Escape') || rOnce('Enter', 'Space', 'Escape') || M2.l || VD.ended;
    if (sk) { try { VD.pause(); } catch (e) {} state = 'shop'; shopReset(shopEarned); }
    return done();
  }

  if (state === 'shop') { stepShop(once); return done(); }

  if (state === 'cut') {
    cutT++;
    const nx = cutT > 20 && (once('Enter', 'Space', 'KeyE') || rOnce('Enter', 'Space') || M2.l);
    const sk = once('Escape', 'KeyP') || rOnce('Escape') || M2.r;
    if (sk || nx || cutT > 190) {
      if (sk || cutI >= I.cut.length - 1) { cutDone = true; state = 'ready'; wait = 100; SFX.mm(); }
      else { cutI++; cutT = 0; cutSfx(cutI); }
    }
    return done();
  }

  if (state === 'p4cut') {
    // CUTSCENE EM VÍDEO: roda o mp4 do usuário com áudio até o fim; ENTER/ESC/clique pula
    const sk = once('Enter', 'Space', 'KeyE', 'Escape') || M2.l || M2.r || P4V.ended;
    if (sk) { try { P4V.pause(); } catch (e) {} p4CutDone = true; state = 'ready'; wait = 100; SFX.mm(); }
    return done();
  }

  if (state === 'ending') { stepEnding(once); return done(); }

  if (state === 'over' || state === 'clear') {
    endT++;
    if (once('Escape') || rOnce('Escape') || M2.r) toMenu();
    else if (state === 'over' && kb.KeyL && !prev._kl) { restorePhaseSnapshot(); openShop(false); }
    else if (endT > 30 && (once('Enter', 'Space', 'KeyE') || rOnce('Enter', 'Space') || M2.l)) {
      if (state === 'clear') {
        if (lv === 3 && p4Start) { submitTopTime(Date.now() - p4Start); p4Start = 0; }
        if (lv >= LV.length - 1) { state = 'ending'; endSeqT = 0; endPage = 0; SFX.mm(); }
        else { lv++; enterChapterFlow(); }
      } else { restorePhaseSnapshot(); launchCurrentPhase(false); }
    }
    prev._kl = !!kb.KeyL;
    return done();
  }

  if (paused && (M2.l || M2.r)) {
    if (M2.l) doResume(); else toMenu();
    return done();
  }
  if (once('KeyP')) { if (paused) doResume(); else doPause(); SFX.tg(); }
  if (once('Escape')) { if (paused) toMenu(); else doPause(); return done(); }
  if (paused) return done();

  shake *= 0.85;
  if (S && S.st > 0) S.st--;
  if (flash > 0) flash--;
  if (trophyT > 0) trophyT--;

  if (state === 'ready') {
    if (--wait <= 0) { state = 'play'; if (lv === 3) { p4Start = Date.now(); goldMin = 0; } jingle([659, 880], 'square'); }
    return done();
  }

  if (state === 'play') {
    if (once('KeyV')) triggerKorg(0);
    if (coop && makePlayerInput(1).once('KeyV')) triggerKorg(1);
    if (lv === 3 && p4Start) {
      const mins = Math.floor((Date.now() - p4Start) / GOLD_TIME);
      if (mins >= 1 && mins > goldMin) {
        goldMin = mins; trophyT = 300;
        jingle([392, 523, 659, 784, 1047, 1319], 'square');
        toast = 200; toastT = 'TROFÉU DE OURO! ' + mins + (mins === 1 ? ' MINUTO' : ' MINUTOS') + ' VIVO NA FASE 4!';
      }
    }
  }
  if (window.__fz > 0) window.__fz--;
  if (korgFxT > 0) korgFxT--;

  stepRadio();

  if (lv < 2) step12();
  else if (lv === 2) step3();
  else step4();

  return done();
}

function draw() {
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.imageSmoothingEnabled = false;

  if (state === 'title') {
    r(0, 0, 480, 320, '#0d1020');
    x.save();
    x.translate(0, 20);
    x.imageSmoothingEnabled = true;
    if (I.title[0].width) x.drawImage(I.title[0], 59, 0, 362, 270);
    x.imageSmoothingEnabled = false;
    r(59, 228, 362, 42, '#0d1020');
    drawMenu();
    txt(
      D() === 'pad'
        ? (sub ? '↕ ESCOLHER · ◀▶ MUDAR · B VOLTA' : '↕ ESCOLHER · A: OK')
        : (sub ? 'W/S: ESCOLHER · A/D: MUDAR · MOUSE' : 'W/S/MOUSE: ESCOLHER · ENTER/CLIQUE: OK'),
      240, 260, 10, '#4ff0d0'
    );
    if (sub) txt(gp ? 'CONTROLE: ' + gp.id.slice(0, 30) : 'NENHUM CONTROLE DETECTADO', 240, 271, 7, gp ? '#7dff9a' : '#ff8a75');
    if (!ac || ac.state !== 'running') txt('CLIQUE OU TECLE PARA ATIVAR O SOM', 240, 12, 8, '#ffd23f');
    txt('PROJETO DE FÃ · EDIÇÃO HISTÓRIA & CO-OP 2P', 240, 280, 8);
    x.restore();
  } else if (state === 'online') {
    drawOnlineLobby();
  } else if (state === 'slots') {
    drawSlots();
  } else if (state === 'keys') {
    drawKeyConfig();
  } else if (state === 'exit') {
    r(0, 0, 480, 320, '#0d1020');
    txt('OBRIGADO POR JOGAR!', 240, 150, 20, '#ffd23f');
    txt('Feche a aba ou aperte ENTER para voltar', 240, 180, 11);
  } else if (state === 'chapter') {
    drawChapterCard();
  } else if (state === 'shopcut') {
    r(0, 0, 480, 320, '#0d1020');
    x.imageSmoothingEnabled = true;
    if (VD.videoWidth) x.drawImage(VD, 0, 27, 480, 266);
    x.imageSmoothingEnabled = false;
    txt('LOJA DO RICHARD · ENTER / CLIQUE: pular', 240, 312, 8, '#ffd23f');
  } else if (state === 'shop') {
    drawShop();
  } else if (state === 'cut') {
    drawCutscene(I.cut, I.cut.length, 190, 'CAPÍTULO 3');
  } else if (state === 'p4cut') {
    // CUTSCENE EM VÍDEO: mp4 do usuário com áudio; se o vídeo não carregar, volta pros frames
    if (P4V.videoWidth) {
      r(0, 0, 480, 320, '#0d1020');
      x.imageSmoothingEnabled = true;
      x.drawImage(P4V, 0, 27, 480, 266);
      x.imageSmoothingEnabled = false;
      txt('CAPÍTULO 4 · ENTER / CLIQUE: pular', 240, 312, 8, '#ffd23f');
    } else {
      drawCutscene(P4C_IMG, P4C_IMG.length, 310, 'CAPÍTULO 4');
    }
  } else if (state === 'ending') {
    drawEnding();
  } else {
    if (lv < 2) draw12();
    else if (lv === 2) draw3();
    else draw4();

    if (window.__fz > 0 || korgFxT > 0) {
      if (window.__fz > 0) {
        x.fillStyle = 'rgba(40,110,255,.16)';
        x.fillRect(0, 0, 480, 320);
        txt('KORG TEMPO: ' + (window.__fz / 60).toFixed(2) + 's', 240, 62, 13, '#9fe7ff');
      }
      if (korgFxT > 0) {
        const f = SP['fx' + (1 + Math.floor((28 - korgFxT) / 10) % 3)];
        if (f && f.width) {
          x.globalAlpha = Math.min(1, korgFxT / 10);
          x.drawImage(f, 240 - f.width / 2, 160 - f.height / 2);
          x.globalAlpha = 1;
        }
      }
    }
  }

  drawTrophy();
  if (toast > 0) { toast--; txt(toastT, 240, 12, 9, '#4ff0d0'); }
  if (fadeAlpha > 0) { x.fillStyle = 'rgba(0,0,0,' + fadeAlpha + ')'; x.fillRect(0, 0, 480, 320); }
}

// ===== EVENT LISTENERS =====
const pl2 = () => (state === 'play' || state === 'ready') && !paused;
const cp = e => {
  const q = c.getBoundingClientRect(), k = Math.min(q.width / 480, q.height / 320);
  return [(e.clientX - q.left - (q.width - 480 * k) / 2) / k, (e.clientY - q.top - (q.height - 320 * k) / 2) / k];
};

c.addEventListener('mousemove', e => {
  if (mode === 2 && gp) return;
  [M2.x, M2.y] = cp(e);
  M2.on = 1; M2.moved = 1; dev = 'kb';
  if (state === 'play') M2.playActive = true;
  c.style.cursor = pl2() ? 'crosshair' : 'pointer';
});

c.addEventListener('mousedown', e => {
  e.preventDefault();
  goAudio();
  if (mode === 2 && gp) return;
  dev = 'kb';
  [M2.x, M2.y] = cp(e);
  const b = e.button;
  if (pl2()) {
    if (M2.y < OY && lv < 2 && !coop) {
      if (state !== 'play') return;
      const i = Math.floor((M2.x - 214) / 16.5);
      if (i >= 0 && i < 3 && inv[i] !== undefined) { H.sel_i = sel_i = i; SFX.mm(); }
      else if (i === 3) pu.KeyQ = 1;
      else if (i === 4) pu.KeyF = 1;
      else if (i === 5) pu.KeyJ = 1;
      return;
    }
    if (state === 'play') M2.playActive = true;
    if (b === 0) ms.KeyJ = 1;
    else if (b === 2) { if (lv === 3 && coop) M2.r = 1; else ms.KeyE = 1; }
    else if (b === 3) ms.KeyQ = 1;
    else if (b === 4) ms.KeyF = 1;
  } else {
    if (b === 0) M2.l = 1;
    else if (b === 2) M2.r = 1;
  }
});

addEventListener('mouseup', () => { ms = {}; });
c.addEventListener('contextmenu', e => e.preventDefault());
c.addEventListener('wheel', e => {
  e.preventDefault(); goAudio();
  if (mode === 2 && gp) return;
  pu.KeyR = 1;
}, { passive: false });

addEventListener('gamepadconnected', e => {
  toast = 200;
  toastT = 'CONTROLE CONECTADO: ' + e.gamepad.id.slice(0, 24);
  goAudio();
});
addEventListener('gamepaddisconnected', () => {
  toast = 200;
  toastT = 'CONTROLE DESCONECTADO';
  if (state === 'play') paused = true;
});

addEventListener('keydown', e => {
  if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  goAudio();
  dev = 'kb';
  if (!e.repeat) {
    keyQueue.push(e.code);
    if (keyQueue.length > 8) keyQueue.shift();
  }
  if (e.code === 'KeyG' && !e.repeat) toggleFS();
  if (e.code === 'KeyJ' && !ms.KeyJ) M2.playActive = false;
  kb[e.code] = true;
});
addEventListener('keyup', e => { kb[e.code] = false; });
addEventListener('blur', () => { kb = {}; ms = {}; });

document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.onpointerdown = e => {
    e.preventDefault(); goAudio();
    if (k === 'FS') { toggleFS(); return; }
    if (k === 'KeyM') { sound = !sound; saveCfg(); return; }
    tc[k] = true;
  };
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => { tc[k] = false; };
  b.oncontextmenu = e => e.preventDefault();
});

if (typeof initNetDomHandlers === 'function') initNetDomHandlers();
let lastTime = performance.now(), acc = 0;
requestAnimationFrame(function loop(now) {
  acc += Math.min(100, now - lastTime);
  lastTime = now;
  while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(loop);
});
