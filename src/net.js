'use strict';

// ===== ONLINE MULTIPLAYER (WebRTC P2P via PeerJS) =====
let netRole = null; // null | 'host' | 'guest'
let netPeer = null;
let netConn = null;
let netRoom = '';
let netStatus = '';
let netErr = '';
let netConnected = false;
let remoteKeys2 = {};
let remoteMouse2 = null; // {x,y,active} from guest for P2 mouse aim
let netEvents = [];
let netTick = 0;
let netLobbyMode = 0; // 0 = choose create/join, 1 = host waiting, 2 = guest joining
let netPendingSlot = -1;   // save slot chosen by the host before the guest connects
let netPendingResume = false; // true = load that slot, false = start a new game in it
let netResumed = false;    // true while this session is a loaded save

const PEER_PREFIX = 'heroi-atacadao-';

function genRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.random() * chars.length | 0];
  return out;
}

function netEmit(ev, args) {
  if (netRole === 'host' && netConnected) {
    netEvents.push(args !== undefined ? { e: ev, a: args } : ev);
  }
}

function playNetEvent(ev) {
  // Newer events carry the original arguments (volume, speech length, etc.).
  if (ev && typeof ev === 'object') {
    const name = ev.e, args = Array.isArray(ev.a) ? ev.a : [];
    if (name === 'vz') vzp(...args);
    else if (name === 'sfx') sfxp(...args);
    else if (typeof SFX[name] === 'function') SFX[name](...args);
    return;
  }
  if (ev === 'at') SFX.at();
  else if (ev === 'hu') SFX.hu();
  else if (ev === 'mh') SFX.mh();
  else if (ev === 'md') SFX.md();
  else if (ev === 'dr') SFX.dr();
  else if (ev === 'bo') SFX.bo();
  else if (ev === 'jp') SFX.jp();
  else if (ev === 'mm') SFX.mm();
  else if (ev === 'dlg') SFX.dlg();
  else if (ev === 'sp') SFX.sp();
  else if (ev === 'sg') SFX.sg();
  else if (ev === 'ms') SFX.ms();
  else if (ev === 'buy') { beep(880, 0.1, 'square'); beep(1175, 0.1, 'square', 0.08); }
  else if (ev === 'clear') jingle([523, 659, 784, 1047, 784, 1047], 'square');
  else if (ev === 'over') jingle([392, 330, 262, 196, 131], 'sawtooth');
}

function hideNetOverlay() {
  const el = document.getElementById('net-ui');
  if (el) el.style.display = 'none';
}

function showNetOverlay(modeStr) {
  const el = document.getElementById('net-ui');
  if (!el) return;
  el.style.display = 'flex';
  const hostBox = document.getElementById('net-host-box');
  const joinBox = document.getElementById('net-join-box');
  if (hostBox) hostBox.style.display = modeStr === 'host' ? 'flex' : 'none';
  if (joinBox) joinBox.style.display = modeStr === 'join' ? 'flex' : 'none';
  const codeEl = document.getElementById('net-room-code');
  if (codeEl && netRoom) codeEl.textContent = netRoom;
}

function netClose() {
  hideNetOverlay();
  try { if (netConn) netConn.close(); } catch (e) {}
  try { if (netPeer) netPeer.destroy(); } catch (e) {}
  netConn = null;
  netPeer = null;
  netRole = null;
  netConnected = false;
  coop = false;
  netErr = '';
  netStatus = '';
  remoteKeys2 = {};
  remoteMouse2 = null;
  netEvents = [];
  netPendingSlot = -1;
  netPendingResume = false;
  netResumed = false;
}

function checkPeerAvailable() {
  if (typeof Peer === 'undefined') {
    netErr = 'Biblioteca online (PeerJS) não carregou. Verifique sua internet!';
    return false;
  }
  return true;
}

function startOnlineHost(slotIdx = -1, resume = false) {
  netClose();
  state = 'online';
  if (!checkPeerAvailable()) return;
  netRole = 'host';
  coop = true;
  netPendingSlot = (typeof slotIdx === 'number' && slotIdx >= 0) ? slotIdx : -1;
  netPendingResume = !!resume;
  netRoom = genRoomCode();
  netLobbyMode = 1;
  netStatus = 'Abrindo sala ' + netRoom + '...';
  netErr = '';
  showNetOverlay('host');

  try {
    netPeer = new Peer(PEER_PREFIX + netRoom, { debug: 0 });
  } catch (e) {
    netErr = 'Erro ao iniciar conexão P2P.';
    return;
  }

  netPeer.on('open', () => {
    netStatus = 'Sala aberta! Envie o código ou link para o Jogador 2.';
    SFX.tg();
  });

  netPeer.on('connection', conn => {
    if (netConn && netConn.open) {
      conn.close();
      return;
    }
    netConn = conn;
    netStatus = 'Jogador 2 conectando...';
    conn.on('open', () => {
      netConnected = true;
      netStatus = 'Jogador 2 conectado!';
      hideNetOverlay();
      jingle([523, 659, 784], 'square');
      try { conn.send({ t: 'hello', pid: PID }); } catch (e) {}
      const slot = netPendingSlot;
      if (slot >= 0 && netPendingResume && applySavedSlot(slot, true)) {
        // Continue o save escolhido. O slot guarda tambem o inventario e a
        // carteira do P2, entao qualquer amigo pode assumir o Jogador 2.
        netResumed = true;
        toast = 240;
        toastT = 'JOGO CARREGADO · SLOT ' + (slot + 1);
      } else {
        // Campanha nova. Se um slot foi escolhido, ela ja comeca salva nele.
        netResumed = false;
        curSlot = slot;
        lv = 0;
        score = 0;
        resetSlotInventories();
        cutDone = false;
        p4CutDone = false;
        seenShopCut = false;
        if (slot >= 0) { save({ lv, score }); persistShop(); }
      }
      netPendingSlot = -1;
      netPendingResume = false;
      enterChapterFlow();
    });
    conn.on('data', msg => {
      if (!msg) return;
      if (msg.t === 'hello' && msg.pid) {
        rememberPartner(msg.pid);
        // Num jogo carregado o slot manda: nao sobrescreve o P2 com dados
        // antigos presos ao PID de um parceiro anterior.
        if (netRole === 'host' && !netResumed && typeof loadPartnerInventory === 'function') loadPartnerInventory(msg.pid);
      }
      if (msg.t === 'in') {
        if (msg.k) remoteKeys2 = msg.k;
        if (msg.m && typeof msg.m.x === 'number') remoteMouse2 = msg.m;
      }
      if (msg.t === 'shop' && netRole === 'host') {
        netShopAction(msg, 1);
      }
    });
    conn.on('close', () => {
      netConnected = false;
      toast = 240;
      toastT = 'JOGADOR 2 DESCONECTOU!';
      remoteKeys2 = {};
      remoteMouse2 = null;
    });
    conn.on('error', () => {
      netConnected = false;
    });
  });

  netPeer.on('error', err => {
    netErr = 'Erro P2P: ' + (err && err.type ? err.type : 'falha de rede');
  });
}

function startOnlineGuest(roomInput) {
  const code = String(roomInput || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    netErr = 'Digite o código de 5 letras da sala!';
    return;
  }
  netClose();
  if (!checkPeerAvailable()) return;
  netRole = 'guest';
  coop = true;
  netRoom = code;
  netLobbyMode = 2;
  netStatus = 'Conectando à sala ' + code + '...';
  netErr = '';
  showNetOverlay('join');

  try {
    netPeer = new Peer({ debug: 0 });
  } catch (e) {
    netErr = 'Erro ao iniciar WebRTC.';
    return;
  }

  netPeer.on('open', () => {
    const conn = netPeer.connect(PEER_PREFIX + code, { reliable: true });
    netConn = conn;
    conn.on('open', () => {
      netConnected = true;
      netStatus = 'Conectado! Aguardando Host...';
      hideNetOverlay();
      jingle([523, 784], 'square');
      try { conn.send({ t: 'hello', pid: PID }); } catch (e) {}
    });
    conn.on('data', msg => {
      if (!msg) return;
      if (msg.t === 'hello' && msg.pid) rememberPartner(msg.pid);
      if (msg.t === 'st') applyNetSnapshot(msg.d);
    });
    conn.on('close', () => {
      netConnected = false;
      if (state !== 'title' && state !== 'online') {
        toast = 260;
        toastT = 'CONEXÃO PERDIDA COM O HOST!';
        toMenu();
      }
    });
    conn.on('error', () => {
      netErr = 'Não foi possível conectar à sala ' + code + '.';
      netConnected = false;
    });
  });

  netPeer.on('error', err => {
    if (err && err.type === 'peer-unavailable') {
      netErr = 'Sala "' + code + '" não encontrada!';
    } else {
      netErr = 'Erro P2P: ' + (err && err.type ? err.type : 'falha de conexão');
    }
  });
}

function netSendInput() {
  if (netRole !== 'guest' || !netConnected || !netConn || !netConn.open) return;
  // Guest uses comfortable standard keys (WASD + Arrows + E/J/K/Q/F/B/V/R/T/Enter/Space/Shift)
  const k = {};
  if (keys.KeyA || keys.ArrowLeft) k.KeyA = 1;
  if (keys.KeyD || keys.ArrowRight) k.KeyD = 1;
  if (keys.KeyW || keys.ArrowUp) k.KeyW = 1;
  if (keys.KeyS || keys.ArrowDown) k.KeyS = 1;
  if (keys.ShiftLeft || keys.ShiftRight) k.ShiftLeft = 1;
  if (keys.Space) k.Space = 1;
  if (keys.KeyE || keys.Enter) k.KeyE = 1;
  if (keys.KeyR) k.KeyR = 1;
  if (keys.KeyJ) k.KeyJ = 1;
  if (keys.KeyK) k.KeyK = 1;
  if (keys.KeyQ) k.KeyQ = 1;
  if (keys.KeyF) k.KeyF = 1;
  if (keys.KeyB) k.KeyB = 1;
  if (keys.KeyV) k.KeyV = 1;
  if (keys.KeyT) k.KeyT = 1;
  // Fase 4 (online): o host usa a mira do mouse do P2 enviada junto das teclas
  if (lv === 3 && M2.playActive) {
    k._mx = Math.round(M2.x);
    k._my = Math.round(M2.y);
  }
  const m = { x: M2.x, y: M2.y, a: M2.playActive ? 1 : 0 };
  try { netConn.send({ t: 'in', k, m }); } catch (e) {}
}

function buildNetSnapshot() {
  const pkt = {
    t, state, lv, score, time, coop, paused,
    chapT, cutI, cutT, endT, endPage,
    fz: window.__fz, korgFxT, flash, flashC, shake,
    ST1: SHOP_ST, ST2: SHOP_ST2,
    INV1: cloneInvData(INV), INV2: cloneInvData(INV2),
    kills, drops, pops,
    ev: netEvents.splice(0),
    radio: radioMsg ? {
      speaker: radioMsg.speaker, portrait: radioMsg.portrait,
      text: radioMsg.text, dur: radioMsg.dur, col: radioMsg.col, tick: radioMsg.tick
    } : null
  };

  if (state === 'shop') {
    // Cursor, tab and feedback are local to each player: never send them.
    // Only the coin counters and the phase-start animation are shared.
    pkt.shop = {
      dispC, dispC2,
      openT: shopOpenT, closeT: shopCloseT
    };
  }

  if (lv < 2 && H) {
    pkt.p12 = {
      H, H2, S, M, shots, shelves,
      pallet, boxes, total, prod, errors, streak
    };
  } else if (lv === 2 && T) {
    pkt.p3 = {
      p: T.p, p2: T.p2, s: T.s, m: T.m, b: T.b, bo: T.bo, rings: T.rings,
      cx: T.cx, cy: T.cy
    };
  } else if (lv === 3 && typeof FPS !== 'undefined' && FPS) {
    pkt.p4fps = {
      p1: FPS.p1, p2: FPS.p2, wave: FPS.wave, waveGoal: FPS.waveGoal,
      waveKills: FPS.waveKills, totalKills: FPS.totalKills, keysFound: FPS.keysFound,
      zombies: FPS.zombies, pickups: FPS.pickups, tracers: FPS.tracers,
      splats: FPS.splats, casings: FPS.casings,
      fenceL: FPS.fenceL, fenceR: FPS.fenceR, tractorHp: FPS.tractorHp,
      tractorDead: FPS.tractorDead, barrelHp: FPS.barrelHp, barrelDead: FPS.barrelDead,
      barrelBoomT: FPS.barrelBoomT, boomT: FPS.boomT, hayBurn: FPS.hayBurn,
      waveClearT: FPS.waveClearT, shake: FPS.shake
    };
  }
  return pkt;
}

function netSendShopAction(msg) {
  if (typeof netRole === 'undefined' || netRole !== 'guest' || !netConnected || !netConn || !netConn.open) return;
  try { netConn.send(Object.assign({ t: 'shop' }, msg)); } catch (e) {}
}

function netShopAction(msg, pIdx) {
  if (!msg) return;
  const sel = (msg.i | 0);
  // Tab is local-only per player UI (do not sync). Music tab is host-only.
  if (msg.a === 'tab') return;
  const run = () => {
    if (msg.a === 'start') { if (typeof startFromShop === 'function') startFromShop(); return; }
    if (msg.a === 'buy') { if (typeof buyShopItem === 'function') buyShopItem(sel, pIdx, 0); return; }
    if (msg.a === 'inv') { if (typeof invShopAct === 'function') invShopAct(sel, pIdx); return; }
  };
  // Hide the guest's feedback (messages, flashes, sounds, flying coins) on the
  // host's screen: the guest already showed it locally.
  if (typeof shopWithRemoteFb === 'function') shopWithRemoteFb(run);
  else run();
}

function netSendState(force = false) {
  if (netRole !== 'host' || !netConnected || !netConn || !netConn.open) return;
  netTick++;
  if (!force && netTick % 2 !== 0 && netEvents.length === 0) return;
  try {
    netConn.send({ t: 'st', d: buildNetSnapshot() });
  } catch (e) {}
}

function applyNetSnapshot(d) {
  if (!d) return;
  const oldSt = state;
  t = d.t;
  state = d.state;
  if (state !== oldSt) {
    if (state === 'clear' || state === 'ending') playNetEvent('clear');
    else if (state === 'over') playNetEvent('over');
    if (state === 'shopcut') {
      try {
        VD.currentTime = 0;
        VD.muted = !sound;
        VD.volume = sound ? Math.min(1, (typeof vol !== 'undefined' ? vol : 10) / 10) : 0;
        const p = VD.play();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    }
    if (state === 'shop') {
      try { VD.pause(); } catch (e) {}
      if (typeof shopReset === 'function') shopReset(0);
      if (typeof seenShopCut !== 'undefined') seenShopCut = true;
    }
  }
  lv = d.lv;
  score = d.score;
  time = d.time;
  coop = d.coop;
  paused = d.paused;
  chapT = d.chapT;
  cutI = d.cutI;
  cutT = d.cutT;
  endT = d.endT;
  endPage = d.endPage;
  window.__fz = d.fz || 0;
  korgFxT = d.korgFxT || 0;
  flash = d.flash || 0;
  flashC = d.flashC || '#fff';
  shake = d.shake || 0;
  kills = d.kills || 0;
  drops = d.drops || [];
  pops = d.pops || [];
  radioMsg = d.radio || null;

  if (d.ST1) SHOP_ST = d.ST1;
  if (d.ST2) SHOP_ST2 = d.ST2;
  if (d.INV1) normalizeInvObj(INV, d.INV1);
  if (d.INV2) normalizeInvObj(INV2, d.INV2);

  if (Array.isArray(d.ev)) d.ev.forEach(playNetEvent);

  if (d.shop) {
    // Cursor, tab, messages and card effects are per-player and stay local.
    // Only shared counters and the shop open/close animation are synced.
    dispC = d.shop.dispC;
    dispC2 = d.shop.dispC2;
    shopOpenT = d.shop.openT;
    shopCloseT = d.shop.closeT;
    shopTM++;
  }

  if (d.p12) {
    H = d.p12.H;
    H2 = d.p12.H2;
    S = d.p12.S;
    M = d.p12.M;
    shots = d.p12.shots;
    shelves = d.p12.shelves;
    pallet = d.p12.pallet;
    boxes = d.p12.boxes;
    total = d.p12.total;
    prod = d.p12.prod;
    errors = d.p12.errors;
    streak = d.p12.streak;
  }
  if (d.p3) {
    if (!T) T = {};
    T.p = d.p3.p;
    T.p2 = d.p3.p2;
    T.players = T.p2 ? [T.p, T.p2] : [T.p];
    T.s = d.p3.s;
    T.m = d.p3.m;
    T.b = d.p3.b;
    T.bo = d.p3.bo;
    T.rings = d.p3.rings;
    T.cx = d.p3.cx;
    T.cy = d.p3.cy;
  }
  if (d.p4fps) {
    if (!FPS) FPS = { embers: [] };
    FPS.t = t;
    FPS.p1 = d.p4fps.p1;
    FPS.p2 = d.p4fps.p2;
    FPS.players = FPS.p2 ? [FPS.p1, FPS.p2] : [FPS.p1];
    FPS.wave = d.p4fps.wave;
    FPS.waveGoal = d.p4fps.waveGoal;
    FPS.waveKills = d.p4fps.waveKills;
    FPS.totalKills = d.p4fps.totalKills;
    FPS.keysFound = d.p4fps.keysFound;
    FPS.zombies = d.p4fps.zombies;
    FPS.pickups = d.p4fps.pickups;
    FPS.tracers = d.p4fps.tracers;
    FPS.splats = d.p4fps.splats || [];
    FPS.casings = d.p4fps.casings || [];
    FPS.fenceL = d.p4fps.fenceL;
    FPS.fenceR = d.p4fps.fenceR;
    FPS.tractorHp = d.p4fps.tractorHp;
    FPS.tractorDead = d.p4fps.tractorDead;
    FPS.barrelHp = d.p4fps.barrelHp;
    FPS.barrelDead = d.p4fps.barrelDead;
    FPS.barrelBoomT = d.p4fps.barrelBoomT;
    FPS.boomT = d.p4fps.boomT;
    FPS.hayBurn = d.p4fps.hayBurn;
    FPS.waveClearT = d.p4fps.waveClearT;
    FPS.shake = d.p4fps.shake;
  }
}

function drawOnlineLobby() {
  r(0, 0, 480, 320, '#0b0f1e');
  r(0, 30, 480, 3, '#1d6b3a');
  r(0, 33, 480, 2, '#f47b20');
  txt('MULTIPLAYER ONLINE (P2P)', 240, 24, 14, '#ffd23f');

  r(40, 52, 400, 175, '#12182d');
  r(41, 53, 398, 173, '#2d3966');
  r(42, 54, 396, 171, '#141b30');

  if (netLobbyMode === 0) {
    txt('Jogue os 4 capítulos e compre na Loja com um amigo pela internet!', 240, 76, 8.5, '#9fb0d8');
    txt('O host pode continuar um save de onde parou — o P2 do save vai junto.', 240, 89, 7.5, '#8fe4ff');
    const opts = [
      'CRIAR SALA · NOVO JOGO (SER P1)',
      'CRIAR SALA · CARREGAR JOGO (SER P1)',
      'ENTRAR NUMA SALA (SER P2)',
      'VOLTAR AO MENU'
    ];
    opts.forEach((lbl, i) => {
      const y = 112 + i * 26, on = sel === i;
      r(84, y - 16, 312, 21, on ? '#1d6b3a' : '#1b2145');
      r(85, y - 15, 310, 19, on ? '#247f46' : '#192042');
      txt((on ? '➜ ' : '') + lbl, 240, y, 9.5, on ? '#ffd23f' : '#eef3ff');
    });
  } else if (netLobbyMode === 1) {
    txt('VOCÊ É O JOGADOR 1 (HOST)', 240, 78, 11, '#7dff9a');
    txt('CÓDIGO DA SALA:', 240, 104, 9, '#9fb0d8');
    txt(netRoom || '-----', 240, 134, 24, '#ffd23f');
    txt(netStatus, 240, 164, 8.5, '#8fe4ff');
    const slotInfo = netPendingSlot >= 0
      ? 'SLOT ' + (netPendingSlot + 1) + (netPendingResume ? ' · CONTINUANDO SAVE' : ' · NOVO JOGO')
      : '';
    txt(slotInfo || 'Use os botões abaixo do canvas para copiar o link!', 240, 186, 8, slotInfo ? '#ffd23f' : '#ffe9b0');
    txt('ESC: cancelar sala', 240, 212, 8.5, '#ff8a75');
  } else {
    txt('ENTRAR COMO JOGADOR 2', 240, 78, 11, '#ff9f43');
    txt('Digite o código da sala na caixinha abaixo do jogo e clique Conectar.', 240, 110, 8.5, '#eef3ff');
    txt(netStatus || 'Aguardando código...', 240, 146, 9.5, '#8fe4ff');
    txt('ESC: voltar', 240, 212, 8.5, '#ff8a75');
  }

  if (netErr) {
    r(40, 236, 400, 26, '#3a1418');
    txt(netErr, 240, 253, 8.5, '#ff8a80');
  }
  txt('Dica: o jogo precisa estar hospedado online (ou com internet) para o P2P conectar.', 240, 294, 7.5, '#8a95b8');
}

function stepOnlineLobby(once) {
  if (once('Escape') || M2.r) {
    if (netLobbyMode !== 0) {
      netClose();
      netLobbyMode = 0;
      sel = 0;
      SFX.bk();
    } else {
      netClose();
      toMenu();
      SFX.bk();
    }
    return;
  }

  if (netLobbyMode === 0) {
    let ov = -1;
    if (M2.on) {
      for (let i = 0; i < 4; i++) {
        const y = 112 + i * 26;
        if (M2.x > 84 && M2.x < 396 && M2.y >= y - 16 && M2.y <= y + 6) ov = i;
      }
      if (M2.moved && ov >= 0 && ov !== sel) { sel = ov; SFX.mm(); }
    }
    if (once('KeyW', 'ArrowUp')) { sel = (sel + 3) % 4; SFX.mm(); }
    if (once('KeyS', 'ArrowDown')) { sel = (sel + 1) % 4; SFX.mm(); }
    const ok = once('Enter', 'Space', 'KeyE') || (M2.l && ov >= 0);
    if (ok) {
      if (sel === 0 || sel === 1) {
        slotMode = sel === 0 ? 'online-new' : 'online-load';
        state = 'slots';
        sS = Math.max(0, curSlot);
        slotConfirm = -1;
        SFX.mm();
      } else if (sel === 2) {
        netLobbyMode = 2;
        netErr = '';
        netStatus = 'Digite o código da sala abaixo!';
        showNetOverlay('join');
        const inp = document.getElementById('net-code-input');
        if (inp) setTimeout(() => inp.focus(), 50);
      } else {
        netClose();
        toMenu();
      }
    }
  }
}

function initNetDomHandlers() {
  // Effects the host simulates must also be heard by the guest, including NPC
  // speech, radio chatter, footsteps and monster sounds.
  for (const ev of ['at', 'hu', 'mh', 'md', 'dr', 'bo', 'jp', 'dlg', 'sp', 'sg', 'ss', 'mst', 'gr', 'ms']) {
    const orig = SFX[ev];
    SFX[ev] = (...a) => { netEmit(ev, a); return orig(...a); };
  }
  const copyBtn = document.getElementById('net-copy-btn');
  if (copyBtn) {
    copyBtn.onclick = () => {
      const base = location.href.split('?')[0];
      const url = base + '?sala=' + netRoom;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          toast = 160; toastT = 'LINK COPIADO!';
        }).catch(() => {});
      }
      netStatus = 'Link: ?sala=' + netRoom;
    };
  }
  const joinBtn = document.getElementById('net-join-btn');
  const joinInp = document.getElementById('net-code-input');
  if (joinBtn && joinInp) {
    joinBtn.onclick = () => startOnlineGuest(joinInp.value);
    joinInp.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') startOnlineGuest(joinInp.value);
    });
  }
  const cancelBtn = document.getElementById('net-cancel-btn');
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      netClose();
      netLobbyMode = 0;
      sel = 0;
    };
  }

  // Auto-join if ?sala=XXXXX is present in URL!
  try {
    const params = new URLSearchParams(location.search);
    const sala = params.get('sala');
    if (sala && sala.trim().length >= 4) {
      state = 'online';
      netLobbyMode = 2;
      if (joinInp) joinInp.value = sala.trim().toUpperCase();
      setTimeout(() => startOnlineGuest(sala), 350);
    }
  } catch (e) {}
}
