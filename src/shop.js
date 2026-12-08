'use strict';

let shopTab = 0;
let shopSel = 0, shopSel2 = 1; // P1 green cursor, P2 orange cursor
let shopOpenT = 0, shopCloseT = -1;
let shopShk = {}, shopFl = {}, shopPressT = 0, shopPressI = -1;
let coinsP = [], dispC = 0, dispC2 = 0, shopBump = 0, shopBump2 = 0, shopTM = 0;
let shopMsg = '', shopMt = 0, richardSay = '', richardSayT = 0;
let seenShopCut = false, shopEarned = 0;
let activeMouseBuyer = 0; // 0 = P1, 1 = P2 (when clicking with mouse in co-op)
let shopReady1 = false, shopReady2 = false;
const shopSelf = () => (typeof netRole !== 'undefined' && netRole === 'guest') ? 1 : 0;
const shopOnline = () => (typeof netRole !== 'undefined' && !!netRole);

// Online: the host executes the guest's action (it owns the authoritative
// inventory), but the feedback must appear only on the guest's screen. This
// runs the action with a throwaway shop UI state so nothing leaks to the host.
function shopWithRemoteFb(fn) {
  if (!(typeof netRole !== 'undefined' && netRole === 'host')) return fn();
  const saved = {
    shopMsg, shopMt, shopShk, shopFl, shopPressT, shopPressI,
    coinsP, richardSay, richardSayT, shopRemoteMute
  };
  shopMsg = ''; shopMt = 0; shopShk = {}; shopFl = {};
  shopPressT = 0; shopPressI = -1; coinsP = [];
  richardSay = ''; richardSayT = 0; shopRemoteMute = true;
  try {
    return fn();
  } finally {
    shopMsg = saved.shopMsg; shopMt = saved.shopMt;
    shopShk = saved.shopShk; shopFl = saved.shopFl;
    shopPressT = saved.shopPressT; shopPressI = saved.shopPressI;
    coinsP = saved.coinsP; richardSay = saved.richardSay;
    richardSayT = saved.richardSayT; shopRemoteMute = saved.shopRemoteMute;
  }
}

const SHOP_IT = [
  ['BOMBA x1', 80, p => getINV(p).bombs++, null, null, 'F3/F4', 'Uma explosão limpa qualquer corredor. Cuidado para não ficar perto!'],
  ['PACOTE 3 BOMBAS', 200, p => getINV(p).bombs += 3, null, null, 'F3/F4', 'Três bombas pelo preço de duas e meia. Negócio de patrão!'],
  ['REVÓLVER MAGNUM', 400, p => { const iv = getINV(p); iv.mag = 1; iv.eq.mag = 1; }, p => getINV(p).mag, null, 'FASE 4', 'Calibre pesado: dano x2 contra os mímicos e a Fonte do Depósito!'],
  ['ESPINGARDA', 600, p => { const iv = getINV(p); iv.shot = 1; iv.eq.shot = 1; }, p => getINV(p).shot, null, 'FASE 4', '3 tiros abertos + coronhada no botão K. Limpa o caminho na hora!'],
  ['FACÃO', 300, p => { const iv = getINV(p); iv.fac = 1; iv.eq.fac = 1; }, p => getINV(p).fac, null, 'FASE 4', 'Lâmina afiada para golpes corpo a corpo na tecla K sem gastar munição!'],
  ['KORG MINILOGUE', 350, p => getINV(p).korg++, null, null, 'TODAS', 'Meu sintetizador favorito: congela o tempo por 3 segundos!']
];

const SHOP_MUS = [
  ['MÚSICA: IZ US', 500, p => { const iv = getINV(p); iv.sg.iz = 1; iv.sa.iz = 4; }, p => getINV(p).sg.iz, cycTrack('iz'), 'MÚSICA', 'Faixa clássica direto dos meus arquivos. Toca nas fases escolhidas!', 'iz'],
  ['BLACKBOX LIFE REC.', 500, p => { const iv = getINV(p); iv.sg.bb = 1; iv.sa.bb = 4; }, p => getINV(p).sg.bb, cycTrack('bb'), 'MÚSICA', 'Batida eletrônica pesada para enfrentar o depósito com estilo!', 'bb'],
  ['MÚSICA: DEXTER 8-BIT', 500, p => { const iv = getINV(p); iv.sg.dx = 1; iv.sa.dx = 4; }, p => getINV(p).sg.dx, cycTrack('dx'), 'MÚSICA', 'Tema sombrio em 8 bits para deixar o turno mais cirúrgico!', 'dx'],
  ['MÚSICA: TWD THEME', 500, p => { const iv = getINV(p); iv.sg.twd = 1; iv.sa.twd = 4; }, p => getINV(p).sg.twd, cycTrack('twd'), 'MÚSICA', 'Clima de sobrevivência para encarar o depósito sem piscar!', 'twd']
];

const SHOP_CAT = [
  { ic: 'bomb', n: 'BOMBA', d: 'Tecla B/I · fases 3 e 4' },
  { ic: 'bomb3', n: 'PACOTE 3 BOMBAS', d: 'Tecla B/I · fases 3 e 4' },
  { ic: 'mag', n: 'REVÓLVER MAGNUM', d: 'Dano x2 · fase 4' },
  { ic: 'shot', n: 'ESPINGARDA', d: '3 tiros abertos · fase 4' },
  { ic: 'mach', n: 'FACÃO', d: 'Corpo a corpo · K / ]' },
  { ic: 'korg', n: 'KORG', d: 'Para o tempo 3s · V / N' }
];
const SHOP_MUS_CAT = [
  { ic: 'note', pc: '#9b6bff', n: 'IZ US', d: 'Música · clique p/ fase' },
  { ic: 'note', pc: '#35d6c0', n: 'BLACKBOX LIFE REC.', d: 'Música · clique p/ fase' },
  { ic: 'note', pc: '#e8433f', n: 'DEXTER 8-BIT', d: 'Música · clique p/ fase' },
  { ic: 'note', pc: '#9bd46b', n: 'TWD THEME', d: 'Música · clique p/ fase' }
];

const SHOP_IVL = [
  { k: 'mag', ic: 'mag', n: 'REVÓLVER MAGNUM', d: 'Dano x2 · fase 4' },
  { k: 'shot', ic: 'shot', n: 'ESPINGARDA', d: '3 tiros abertos · fase 4' },
  { k: 'fac', ic: 'mach', n: 'FACÃO', d: 'Corpo a corpo · K / ]' },
  { k: 'bomb', n: 'BOMBAS', d: 'Tecla B (P1) / I (P2)', cnt: p => getINV(p).bombs, use: 'F3 / F4' },
  { k: 'korg', n: 'KORG', d: 'Tecla V (P1) / N (P2)', cnt: p => getINV(p).korg, use: 'TODAS' },
  { k: 'iz', ic: 'note', pc: '#9b6bff', n: 'IZ US', d: 'Música · clique p/ fase' },
  { k: 'bb', ic: 'note', pc: '#35d6c0', n: 'BLACKBOX LIFE REC.', d: 'Música · clique p/ fase' },
  { k: 'dx', ic: 'note', pc: '#e8433f', n: 'DEXTER 8-BIT', d: 'Música · clique p/ fase' },
  { k: 'twd', ic: 'note', pc: '#9bd46b', n: 'TWD THEME', d: 'Música · clique p/ fase' }
];

function cycTrack(k) {
  return p => {
    const iv = getINV(p);
    iv.sa[k] = iv.sa[k] >= 4 ? -1 : iv.sa[k] + 1;
    persistShop();
    beep(660, 0.06, 'square');
  };
}
const SN_LABEL = v => v < 0 ? 'DESLIGADA' : v === 4 ? 'TODAS' : 'FASE ' + (v + 1);

const SHOP_PL = {
  o: '#14121c', k: '#3a3a4a', g: '#6b6f85', w: '#f2f2fa', y: '#ffd23f',
  f: '#ff9f43', r: '#e8433f', b: '#8a4a2b', t: '#c28a4c', c: '#8fe4ff',
  s: '#c9ccd6', h: '#7dff9a', d: '#5a3a1a'
};
const SHOP_BM = {
  bomb: ['.........fy.', '........of..', '.......oo...', '...ooooo....', '..okkkkko...', '.okgwkkkko..', '.okgkkkkko..', '.okkkkkkko..', '.okkkkkkko..', '..okkkkko...', '...ooooo....'],
  mag: ['', '..ooooooooo.', '.osssssssswo', '.osgggggggso', '..ooooooooo.', '...oobbo....', '...obbbo....', '..obbbo.....', '..obbo......', '..ooo.......'],
  shot: ['', '', 'oooooooooooo', 'osssssssssso', 'oggggggggggo', 'oooooobbbboo', '.....obbbbo.', '....obbbbo..', '....oooooo..'],
  mach: ['........ooo.', '.......ossso', '......ossgo.', '.....ossgo..', '....ossgo...', '...ossgo....', '..ossgo.....', '.ooggo......', 'obbo........', 'obbo........', 'ooo.........'],
  korg: ['oooooooooooo', '.occcccccco.', '..occccco...', '...occco....', '....oco.....', '....oco.....', '...oyyyo....', '..oyyyyyo...', '.oyyyyyyyo..', 'oooooooooooo'],
  note: ['..oooooooo..', '..opppppppo.', '..op....opo.', '..op....op..', '..op....op..', '.oop...oop..', 'opppo.opppo.', 'opppo.opppo.', '.ooo...ooo..'],
  coin: ['..oooo..', '.oyyyyo.', 'oyyyfyyo', 'oyyfyyyo', 'oyyyfyyo', 'oyyyfyyo', 'oyyyyyyo', '.oyyyyo.', '..oooo..'],
  coin2: ['...oo...', '..oyo...', '..oyo...', '..oyo...', '..oyo...', '..oyo...', '..oyo...', '..oyo...', '...oo...'],
  lock: ['..oooo..', '.orrrro.', '.or..ro.', 'oooooooo', 'orrrrrro', 'orrooorro', 'orrooorro', 'oooooooo'],
  check: ['......hh', '.....hh.', 'h...hh..', 'hh.hh...', '.hhh....', '..h.....']
};

function drawBM(n, X, Y, s = 1, pc) {
  const rows = SHOP_BM[n];
  if (!rows) return;
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < 12; i++) {
      const ch = rows[j][i];
      if (!ch || ch === '.') continue;
      const col = ch === 'p' ? (pc || '#9b6bff') : SHOP_PL[ch];
      if (col) r(X + i * s, Y + j * s, s, s, col);
    }
  }
}
function drawIconBM(n, X, Y, s, pc) {
  if (n === 'bomb3') {
    drawBM('bomb', X, Y + 10, 1);
    drawBM('bomb', X + 12, Y + 10, 1);
    drawBM('bomb', X + 6, Y + 1, 1);
  } else drawBM(n, X, Y, s, pc);
}
function Tshop(s, X, Y, sz, col, al) {
  x.font = 'bold ' + sz + 'px monospace';
  x.textAlign = al || 'left';
  x.textBaseline = 'alphabetic';
  x.fillStyle = 'rgba(0,0,0,.7)';
  x.fillText(s, X + 1, Y + 1);
  x.fillStyle = col;
  x.fillText(s, X, Y);
}

const canUseMusicShop = () => !(typeof netRole !== 'undefined' && netRole === 'guest');
const shopTabs = () => canUseMusicShop() ? [0, 1, 2] : [0, 1];
const shopN = () => shopTab === 1 ? SHOP_IVL.length : shopTab === 2 ? SHOP_MUS.length : SHOP_IT.length;
const shopKy = i => shopTab + '_' + i;
const shopTwoP = () => (typeof coop !== 'undefined' && coop && !(typeof netRole !== 'undefined' && netRole));
const cardR = i => shopTwoP()
  ? ({ x: 126 + (i % 2) * 116, y: 55 + (i >> 1) * 45, w: 112, h: 44 })
  : ({ x: 138 + (i % 2) * 170, y: 55 + (i >> 1) * 45, w: 164, h: 44 });
const tabR = tb => {
  if (shopTwoP()) {
    if (tb === 0) return { x: 126, y: 37, w: 60, h: 15 };
    if (tb === 1) return { x: 190, y: 37, w: 82, h: 15 };
    return { x: 276, y: 37, w: 70, h: 15 };
  }
  if (tb === 0) return { x: 138, y: 37, w: 70, h: 15 };
  if (tb === 1) return { x: 214, y: 37, w: 92, h: 15 };
  return { x: 312, y: 37, w: 92, h: 15 };
};
const pSwitchR = p => p ? { x: 382, y: 37, w: 42, h: 15 } : { x: 336, y: 37, w: 42, h: 15 };
const startR = { x: 326, y: 289, w: 146, h: 24 };
const inR = (R, a, b) => a >= R.x && a < R.x + R.w && b >= R.y && b < R.y + R.h;

function setRichardLine(txtLine, dur = 180) {
  richardSay = txtLine;
  richardSayT = dur;
}

function shopReset(earned = 0) {
  shopTab = 0;
  shopOpenT = 0;
  shopCloseT = -1;
  shopShk = {};
  shopFl = {};
  shopPressT = 0;
  coinsP = [];
  dispC = Math.max(0, SHOP_ST.c - earned);
  dispC2 = Math.max(0, SHOP_ST2.c - earned);
  shopBump = 0;
  shopBump2 = 0;
  shopSel = 0;
  shopSel2 = 1;
  activeMouseBuyer = 0;
  shopEarned = earned;
  shopMsg = earned > 0 ? '+' + earned + ' MOEDAS PARA ' + (coop ? 'CADA JOGADOR!' : 'VOCÊ!') : '';
  shopMt = earned > 0 ? 120 : 0;
  setRichardLine(
    coop ? 'Dois fregueses hoje! P1 usa WASD+E, P2 usa Setas+Enter. Comprem à vontade!'
      : lv === 0 ? 'Bem-vindo à Loja do Richard! Veja o que temos pro seu turno.'
      : lv === 3 ? 'O Depósito é pesado! Recomendo armas da Fase 4 e KORG!'
      : 'Sobreviveu bem! Hora de reforçar o arsenal.',
    240
  );
}

function setShopTab(tb) {
  if (tb === shopTab) return;
  shopTab = tb;
  shopSel = 0;
  shopSel2 = 1;
  shopFl = {};
  beep(520, 0.05, 'square');
  SFX.mm();
  setRichardLine(tb === 2 ? 'Músicas! Compre uma faixa e escolha em qual fase ela toca.' : tb ? 'Inventário individual de cada jogador!' : 'Dê uma olhada nas ofertas do subsolo!', 150);
}

function spawnCoins(i, pIdx) {
  const R = cardR(i);
  const startX = pIdx === 1 ? 430 : 350;
  for (let j = 0; j < 9; j++) {
    coinsP.push({ t: 0, d: j * 2, sx: startX, sy: 16, tx: R.x + 18 + (Math.random() * 8 - 4), ty: R.y + R.h - 12 });
  }
}

function startFromShop() {
  if (shopCloseT < 0) {
    shopCloseT = 0;
    beep(660, 0.08, 'square');
    beep(990, 0.1, 'square', 0.07);
  }
}

function buyShopItem(idx, pIdx, tabOverride) {
  const tab = (typeof tabOverride === 'number') ? tabOverride : shopTab;
  if (tab === 2 && typeof netRole !== 'undefined' && netRole === 'guest') {
    shopMsg = 'SOMENTE O HOST PODE ESCOLHER MÚSICAS';
    shopMt = 120; beep(150, 0.2, 'sawtooth'); return;
  }
  if (tab === 2 && !canUseMusicShop()) return;
  const it = tab === 2 ? SHOP_MUS[idx] : SHOP_IT[idx];
  const k = shopKy(idx);
  const st = getST(pIdx);
  const tag = coop ? 'P' + (pIdx + 1) + ': ' : '';
  if (it[4] && it[3](pIdx)) {
    it[4](pIdx);
    const tr = it[7];
    shopMsg = (tab === 2 ? '' : tag) + 'MÚSICA ' + SN_LABEL(getINV(pIdx).sa[tr]);
    shopMt = 90;
    shopFl[k] = 14;
    setRichardLine('Track ajustada para ' + SN_LABEL(getINV(pIdx).sa[tr]) + '!', 140);
  } else if (it[3] && it[3](pIdx)) {
    shopMsg = tag + 'JÁ POSSUI ESSE ITEM';
    shopMt = 90;
    beep(150, 0.15, 'sawtooth');
    shopShk[k] = 12;
    setRichardLine((tab === 2 ? 'Essa música já é sua.' : tag + 'já garantiu esse item! Veja na aba INVENTÁRIO.'), 140);
  } else if (st.c < it[1]) {
    shopMsg = tag + 'MOEDAS INSUFICIENTES';
    shopMt = 90;
    beep(150, 0.2, 'sawtooth');
    shopShk[k] = 22;
    shopFl[k] = -12;
    setRichardLine(tag + 'sem moedas suficientes... Derrubem mais monstros!', 150);
  } else {
    st.c -= it[1];
    it[2](pIdx);
    persistShop();
    shopMsg = (tab === 2 ? '' : tag) + 'COMPRADO (' + it[0] + ')!';
    shopMt = 75;
    beep(880, 0.1, 'square');
    beep(1175, 0.1, 'square', 0.08);
    shopFl[k] = 26;
    shopPressT = 8;
    shopPressI = idx;
    spawnCoins(idx, pIdx);
    setRichardLine(it[6] || 'Ótima aquisição! Vai fazer diferença lá dentro.', 180);
  }
}

function invShopAct(idx, pIdx) {
  const k = shopKy(idx);
  const iv = getINV(pIdx);
  const tag = coop ? 'P' + (pIdx + 1) + ': ' : '';
  if (idx < 3) {
    const q = ['mag', 'shot', 'fac'][idx];
    if (!iv[q]) {
      shopMsg = tag + 'COMPRE NA LOJA PRIMEIRO';
      shopMt = 90;
      beep(150, 0.15, 'sawtooth');
      shopShk[k] = 14;
    } else {
      iv.eq[q] = iv.eq[q] ? 0 : 1;
      persistShop();
      shopMsg = tag + (iv.eq[q] ? 'EQUIPADO!' : 'GUARDADO');
      shopMt = 70;
      beep(iv.eq[q] ? 880 : 440, 0.08, 'square');
      shopFl[k] = iv.eq[q] ? 22 : -10;
      shopPressT = 8;
      shopPressI = idx;
    }
  } else if (idx === 3) {
    shopMsg = tag + 'BOMBAS: ' + (pIdx ? 'TECLA I / Numpad6' : 'TECLA B') + ' (FASES 3 E 4)';
    shopMt = 90;
    beep(700, 0.05, 'square');
  } else if (idx === 4) {
    shopMsg = tag + 'KORG: ' + (pIdx ? 'TECLA N / Numpad8' : 'TECLA V') + ' (QUALQUER FASE)';
    shopMt = 90;
    beep(700, 0.05, 'square');
  } else {
    const q = SHOP_IVL[idx].k;
    if (typeof netRole !== 'undefined' && netRole === 'guest') {
      shopMsg = 'SOMENTE O HOST PODE ESCOLHER MÚSICAS';
      shopMt = 120;
      beep(150, 0.15, 'sawtooth');
      shopShk[k] = 14;
    } else if (iv.sg[q]) {
      cycTrack(q)(pIdx);
      shopMsg = tag + 'MÚSICA ' + SN_LABEL(iv.sa[q]);
      shopMt = 90;
      shopFl[k] = 14;
      shopPressT = 8;
      shopPressI = idx;
    } else {
      shopMsg = tag + 'COMPRE ESTA MÚSICA NA LOJA';
      shopMt = 90;
      beep(150, 0.15, 'sawtooth');
      shopShk[k] = 14;
    }
  }
}

function btnShop(X, Y, w, h, label, fill, hi, col, pr, ic) {
  const o = pr ? 1 : 0;
  r(X, Y + h, w, 1, 'rgba(0,0,0,.5)');
  r(X, Y + o, w, h, '#0b0710');
  r(X + 1, Y + 1 + o, w - 2, h - 2, hi);
  r(X + 1, Y + 2 + o, w - 2, h - 3, fill);
  x.font = 'bold 6.5px monospace';
  const lw = x.measureText(label).width, cx = X + w / 2 + (ic ? 5 : 0);
  Tshop(label, cx, Y + h - 4 + o, 6.5, col, 'center');
  if (ic) drawBM(ic, Math.round(cx - lw / 2 - 10), Y + 3 + o, 1);
}
function pnlShop(X, Y, w, h, fill, bord) {
  r(X + 2, Y + 3, w, h, 'rgba(0,0,0,.4)');
  r(X, Y, w, h, '#0b0710');
  r(X + 1, Y + 1, w - 2, h - 2, bord || '#4b3d68');
  r(X + 2, Y + 2, w - 4, h - 4, fill || '#241c34');
  r(X + 2, Y + 2, w - 4, 1, 'rgba(255,255,255,.12)');
}

function drawShopCard(i, sx, oy, al) {
  const R = cardR(i), X = R.x + sx, Y = R.y + oy, W = R.w, Hh = R.h;
  const twoP = shopTwoP();
  const online = (typeof netRole !== 'undefined' && !!netRole);
  const me = (typeof netRole !== 'undefined' && netRole === 'guest') ? 1 : 0;
  const s1 = online ? (!me && shopSel === i) : (shopSel === i);
  const s2 = online ? (me === 1 && shopSel === i) : (twoP && shopSel2 === i);
  const buyer = online ? me : (coop ? activeMouseBuyer : 0);
  const iv = getINV(buyer), st = getST(buyer);
  const k = shopKy(i), pu = 0.5 + 0.5 * Math.sin(shopTM / 7);
  let n, d, ic, pc, btnL, btnF, btnH, btnC, bic, price = null, cnt = 0, left = null, leftC = '#fff', own = false, lock = false, okmark = false, badge = '';

  if (shopTab === 0) {
    const it = SHOP_IT[i], m = SHOP_CAT[i];
    n = m.n; d = m.d; ic = m.ic; pc = m.pc; badge = it[5];
    own = !!(it[3] && it[3](buyer));
    const can = st.c >= it[1], mus = false;
    price = it[1];
    cnt = i === 0 || i === 1 ? iv.bombs : i === 5 ? iv.korg : 0;
    if (mus && own) {
      btnL = SN_LABEL(iv.sa[it[7]]);
      btnF = '#1f8f86'; btnH = '#35d6c0'; btnC = '#fff';
      okmark = true; price = null; left = 'TROCAR FASE'; leftC = '#7dff9a';
    } else if (own) {
      btnL = 'COMPRADO'; btnF = '#4a4a5a'; btnH = '#6b6b7d'; btnC = '#c9ccd6';
      okmark = true; price = null; left = 'VER INVENTÁRIO'; leftC = '#9fb0d8';
    } else if (can) {
      btnL = 'COMPRAR'; btnF = '#1d8a45'; btnH = '#4ee08a'; btnC = '#fff';
    } else {
      btnL = 'SEM MOEDAS'; btnF = '#6b2a2a'; btnH = '#a24040'; btnC = '#ffb0a8';
      bic = 'lock'; lock = true;
    }
  } else if (shopTab === 2) {
    const it = SHOP_MUS[i], m = SHOP_MUS_CAT[i];
    n = m.n; d = m.d; ic = m.ic; pc = m.pc; badge = it[5];
    own = !!(it[3] && it[3](buyer));
    const can = st.c >= it[1];
    price = it[1];
    if (own) {
      btnL = SN_LABEL(iv.sa[it[7]]);
      btnF = '#1f8f86'; btnH = '#35d6c0'; btnC = '#fff';
      okmark = true; price = null; left = 'TROCAR FASE'; leftC = '#7dff9a';
    } else if (can) {
      btnL = 'COMPRAR'; btnF = '#1d8a45'; btnH = '#4ee08a'; btnC = '#fff';
    } else {
      btnL = 'SEM MOEDAS'; btnF = '#6b2a2a'; btnH = '#a24040'; btnC = '#ffb0a8';
      bic = 'lock'; lock = true;
    }
  } else {
    const m = SHOP_IVL[i];
    n = m.n; d = m.d; ic = m.ic; pc = m.pc;
    if (m.k && i < 3) {
      own = !!iv[m.k];
      const eq = !!iv.eq[m.k];
      if (!own) {
        btnL = 'NÃO TEM'; btnF = '#3a3a4a'; btnH = '#55556a'; btnC = '#9a9ab0';
        bic = 'lock'; lock = true; left = 'COMPRE NA LOJA'; leftC = '#ff8a80';
      } else if (eq) {
        btnL = 'EQUIPADO'; btnF = '#1d8a45'; btnH = '#4ee08a'; btnC = '#fff';
        okmark = true; left = 'EM USO'; leftC = '#7dff9a';
      } else {
        btnL = 'GUARDADO'; btnF = '#9a6a14'; btnH = '#e0a32a'; btnC = '#fff';
        left = 'NA MOCHILA'; leftC = '#ffd23f';
      }
    } else if (m.cnt) {
      const c0 = m.cnt(buyer);
      cnt = c0;
      own = c0 > 0;
      left = 'QTD: ' + c0;
      leftC = '#8fe4ff';
      if (c0 > 0) { btnL = m.use; btnF = '#2a5fa8'; btnH = '#5aa0f0'; btnC = '#fff'; }
      else { btnL = 'VAZIO'; btnF = '#3a3a4a'; btnH = '#55556a'; btnC = '#9a9ab0'; bic = 'lock'; lock = true; left = 'COMPRE NA LOJA'; leftC = '#ff8a80'; }
    } else {
      own = !!iv.sg[m.k];
      if (own) {
        btnL = 'TROCAR'; btnF = '#1f8f86'; btnH = '#35d6c0'; btnC = '#fff';
        okmark = true; left = 'TOCA: ' + SN_LABEL(iv.sa[m.k]); leftC = '#7dff9a';
      } else {
        btnL = 'NÃO TEM'; btnF = '#3a3a4a'; btnH = '#55556a'; btnC = '#9a9ab0';
        bic = 'lock'; lock = true; left = 'COMPRE NA LOJA'; leftC = '#ff8a80';
      }
    }
  }

  x.globalAlpha = al;
  if (s1 || s2) {
    x.fillStyle = s1 && s2 ? 'rgba(255,210,63,0.16)' : s1 ? 'rgba(125,255,154,' + (0.1 + 0.1 * pu) + ')' : 'rgba(255,159,67,' + (0.1 + 0.1 * pu) + ')';
    x.fillRect(X - 3, Y - 3, W + 6, Hh + 6);
  }
  const borderCol = s1 && s2 ? '#ffd23f' : s1 ? '#7dff9a' : s2 ? '#ff9f43' : '#4b3d68';
  r(X + 2, Y + 3, W, Hh, 'rgba(0,0,0,.45)');
  r(X, Y, W, Hh, '#0b0710');
  r(X + 1, Y + 1, W - 2, Hh - 2, borderCol);
  r(X + 2, Y + 2, W - 4, Hh - 4, (s1 || s2) ? '#4a3a70' : '#2a2236');
  r(X + 2, (Y + Hh / 2) | 0, W - 4, (Hh / 2 | 0) - 2, (s1 || s2) ? '#3b2d5c' : '#231c2e');
  r(X + 2, Y + 2, W - 4, 1, (s1 || s2) ? '#8a72c0' : '#4f4170');

  const bo = Math.round((s1 || s2) ? Math.sin(shopTM / 9) * 1 : 0);
  r(X + 4, Y + 4, 24, 24, '#0b0710');
  r(X + 5, Y + 5, 22, 22, lock ? '#1c1824' : '#1a1426');
  x.globalAlpha = al * (lock ? 0.5 : 1);
  drawIconBM(ic, X + 5, Y + 4 + bo + (ic === 'mag' || ic === 'shot' || ic === 'note' ? 3 : 1), 2, pc);
  x.globalAlpha = al;

  if (lock) drawBM('lock', X + 19, Y + 20, 1);
  else if (okmark) drawBM('check', X + 20, Y + 21, 1);

  Tshop(n, X + 35, Y + 12, 7.5, own && !shopTab && !SHOP_IT[i][4] ? '#c9ccd6' : '#fff');
  if (cnt > 0) Tshop('x' + cnt, X + W - 6, Y + 12, 7.5, '#8fe4ff', 'right');
  else if (badge) {
    const bw = badge.length * 4.5 + 6;
    r(X + W - bw - 4, Y + 4, bw, 9, '#120c1e');
    Tshop(badge, X + W - 7, Y + 11, 5.5, badge === 'TODAS' ? '#7dff9a' : badge === 'MÚSICA' ? '#35d6c0' : '#ffd23f', 'right');
  }

  const ls = wrapText(d, W - 42, 5.6);
  ls.slice(0, 2).forEach((q, j) => Tshop(q, X + 35, Y + 21 + j * 7, 5.6, '#b9b0d4'));

  const by = Y + Hh - 14, pr = shopPressT > 0 && shopPressI === i;
  if (price !== null) {
    drawBM('coin', X + 7, by + 1, 1);
    Tshop(String(price), X + 18, by + 10, 8.5, lock ? '#ff6b6b' : '#ffd23f');
  } else if (left) {
    Tshop(left, X + 7, by + 9, 6.5, leftC);
  }
  btnShop(X + W - 76, by, 70, 12, btnL, btnF, btnH, btnC, pr, bic);

  // Co-op selection tags P1 / P2
  if (coop && s1) {
    r(X + 2, Y - 6, 16, 8, '#1d6b3a');
    Tshop('P1', X + 10, Y + 0.5, 6, '#7dff9a', 'center');
  }
  if (coop && s2) {
    r(X + W - 18, Y - 6, 16, 8, '#8a3e10');
    Tshop('P2', X + W - 10, Y + 0.5, 6, '#ffd23f', 'center');
  }

  if (lock) { x.fillStyle = 'rgba(10,6,20,.3)'; x.fillRect(X + 2, Y + 2, W - 4, Hh - 4); }
  const f = shopFl[k];
  if (f) {
    const a = Math.min(0.55, Math.abs(f) / 26 * 0.6);
    x.fillStyle = f > 0 ? 'rgba(190,255,200,' + a + ')' : 'rgba(255,60,50,' + a + ')';
    x.fillRect(X + 2, Y + 2, W - 4, Hh - 4);
  }
  x.globalAlpha = 1;
}

function drawShop() {
  const N = shopN(), op = Math.min(1, shopOpenT / 24), cl = shopCloseT < 0 ? 0 : shopCloseT / 16;
  const twoP = coop && !shopOnline();
  const me = shopSelf();
  const buyer = twoP ? activeMouseBuyer : me;
  const iv = getINV(buyer);

  x.save();
  x.imageSmoothingEnabled = false;
  x.globalAlpha = 1;

  const bg = SP.shopbg;
  if (bg && bg.width) x.drawImage(bg, 0, 26, 480, 268);
  x.fillStyle = 'rgba(12,6,24,.64)';
  x.fillRect(0, 0, 480, 320);

  let g = x.createRadialGradient(240, -10, 6, 240, 40, 300);
  const fk = 0.17 + Math.sin(shopTM / 9) * 0.025 + Math.sin(shopTM / 23) * 0.02;
  g.addColorStop(0, 'rgba(255,176,90,' + fk + ')');
  g.addColorStop(1, 'rgba(255,176,90,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 480, 320);

  for (let i = 0; i < 16; i++) {
    const px = (i * 83 + shopTM * 0.12 * (1 + i % 3)) % 480;
    const py = 44 + ((i * 47) % 230) + Math.sin(shopTM / 40 + i) * 6;
    const a = 0.14 + 0.14 * Math.sin(shopTM / 18 + i * 2);
    x.fillStyle = 'rgba(255,220,150,' + a + ')';
    x.fillRect(px | 0, py | 0, 2, 2);
  }

  // Header
  r(0, 0, 480, 32, '#120c1e');
  for (let i = 0; i < 480; i += 24) r(i, 2, 12, 2, '#1c1430');
  r(0, 32, 480, 2, '#f47b20');
  r(0, 34, 480, 1, '#0b0710');
  Tshop('PRÓXIMA: FASE ' + (lv + 1), 10, 20, 8, '#9fb0d8');
  Tshop('LOJA DO RICHARD', twoP ? 198 : 240, 23, 12.5, '#ffd9a0', 'center');

  if (twoP) {
    pnlShop(296, 5, 84, 22, '#14261c', '#7dff9a');
    Tshop('P1', 302, 19, 7.5, '#7dff9a');
    drawBM('coin', 316, 8, 1.5);
    Tshop(String(dispC), 374, 20, shopBump > 0 ? 10.5 : 9.5, '#ffd23f', 'right');

    pnlShop(386, 5, 86, 22, '#2a1812', '#ff9f43');
    Tshop('P2', 392, 19, 7.5, '#ff9f43');
    drawBM('coin', 406, 8, 1.5);
    Tshop(String(dispC2), 466, 20, shopBump2 > 0 ? 10.5 : 9.5, '#ffd23f', 'right');
  } else {
    const myCoins = me === 1 ? dispC2 : dispC;
    const myBump = me === 1 ? shopBump2 : shopBump;
    pnlShop(364, 5, 108, 22, '#1a1426', me === 1 ? '#ff9f43' : '#8a6a1a');
    if (shopOnline()) Tshop(me === 1 ? 'P2' : 'P1', 370, 19, 7.5, me === 1 ? '#ff9f43' : '#7dff9a');
    drawBM('coin', shopOnline() ? 392 : 370, 8, shopOnline() ? 1.5 : 2);
    Tshop(String(myCoins), 466, 21, myBump > 0 ? 12 : 11, '#ffd23f', 'right');
  }

  // Tabs
  const tabs = shopTabs();
  for (const tb of tabs) {
    const R = tabR(tb), a = tb === shopTab;
    r(R.x, R.y, R.w, R.h, '#0b0710');
    r(R.x + 1, R.y + 1, R.w - 2, R.h - 2, a ? '#ffd23f' : '#3a2d52');
    r(R.x + 2, R.y + 2, R.w - 4, R.h - 3, a ? '#4a3a70' : '#241c34');
    const lab = tb === 2 ? 'MÚSICAS' : (tb ? 'INVENTÁRIO' : 'LOJA');
    Tshop(lab, R.x + R.w / 2, R.y + 11, 7.2, a ? '#fff' : '#8f86ab', 'center');
    if (a) r(R.x + 2, R.y + R.h - 1, R.w - 4, 2, '#4a3a70');
  }

  function drawPlayerPanel(pIdx, px, pw) {
    const ivp = getINV(pIdx);
    const col = pIdx ? '#ff9f43' : '#7dff9a';
    const dark = pIdx ? '#2a1812' : '#14261c';
    const midX = px + pw / 2;
    // weapon preview
    pnlShop(px, 56, pw, 72, '#1c1430', col);
    Tshop('P' + (pIdx + 1) + ' ARMA', midX, 68, 6.5, col, 'center');
    const curSel = pIdx === 1 ? shopSel2 : shopSel;
    const hovShot = !shopTab && curSel === 3;
    const hovFac = !shopTab && curSel === 4;
    const hovMag = !shopTab && curSel === 2;
    const showShot = hovShot || (ivp.eshot && !hovFac && !hovMag);
    const showFac = hovFac || (ivp.efac && !showShot && !hovMag);
    const showMag = hovMag || (ivp.emag && !showShot && !showFac);
    if (pIdx === 1 && I2.atk && I2.atk[0]) {
      const im = showShot ? A2('atk', 10) : showFac ? A2('atk', 8) : showMag ? A2('atk', 12) : I2.idle[0];
      if (im && im.width) put(im, midX, 111, 34, false);
    } else if (showShot || showFac) {
      const k = showShot ? 'wd' : 'wh';
      const im = getSP(k);
      if (im && im.width) {
        const fw = im.width / 8, sc = Math.min(0.65, (pw - 12) / fw, 34 / im.height);
        const fi = Math.floor(shopTM / 10) % 8;
        x.drawImage(im, fi * fw + 1, 0, fw - 2, im.height, midX - fw * sc / 2, 76, fw * sc, im.height * sc);
      }
    } else if (showMag) {
      const im = getSP('xs');
      if (im && im.width) { const h = 32, w = im.width * h / im.height; x.drawImage(im, midX - w / 2, 78, w, h); }
    } else {
      const im = getSP('xe');
      if (im && im.width) { const h = 32, w = im.width * h / im.height; x.drawImage(im, midX - w / 2, 78, w, h); }
    }
    Tshop(showShot ? 'ESPINGARDA' : showFac ? 'FACÃO' : showMag ? 'MAGNUM' : 'REVÓLVER', midX, 124, 5.8, '#fff', 'center');

    // equipment
    pnlShop(px, 132, pw, 96, '#1c1430', col);
    Tshop('P' + (pIdx + 1) + ' EQUIP.', midX, 144, 6.5, col, 'center');
    [['MAGNUM', 'mag'], ['ESPINGARDA', 'shot'], ['FACÃO', 'fac']].forEach((q, j) => {
      const y = 156 + j * 12;
      Tshop(q[0], px + 6, y, 5.8, ivp[q[1]] ? '#fff' : '#6b6585');
      const st = !ivp[q[1]] ? '---' : ivp.eq[q[1]] ? 'ON' : 'OFF';
      Tshop(st, px + pw - 6, y, 5.8, !ivp[q[1]] ? '#6b6585' : ivp.eq[q[1]] ? '#7dff9a' : '#ffd23f', 'right');
    });
    r(px + 6, 192, pw - 12, 1, '#4b3d68');
    Tshop('BOMBAS', px + 6, 204, 6, '#8fe4ff');
    Tshop('x' + ivp.bombs, px + pw - 6, 204, 6, '#8fe4ff', 'right');
    Tshop('KORG', px + 6, 216, 6, '#8fe4ff');
    Tshop('x' + ivp.korg, px + pw - 6, 216, 6, '#8fe4ff', 'right');
  }

  if (twoP) {
    drawPlayerPanel(0, 6, 114);
    drawPlayerPanel(1, 360, 114);
  } else {
    drawPlayerPanel(me, 10, 118);
  }

  for (let i = 0; i < N; i++) {
    const ei = Math.min(1, Math.max(0, (shopOpenT - i * 2) / 16));
    const oy = (1 - ei) * 10, k = shopKy(i);
    const sx = shopShk[k] ? Math.sin(shopShk[k] * 1.7) * 3 : 0;
    drawShopCard(i, sx, oy + (cl * 6), ei * (1 - cl * 0.5));
  }

  r(0, 284, 480, 36, '#120c1e');
  r(0, 284, 480, 2, '#f47b20');
  r(0, 286, 480, 1, '#0b0710');
  if (coop) {
    Tshop('P1: WASD+E · P2: SETAS+ENTER · R/TAB: ABA · ESC: COMEÇAR', 8, 297, 6.5, '#8fe4ff');
  } else {
    const nit = (iv.mag ? 1 : 0) + (iv.shot ? 1 : 0) + (iv.fac ? 1 : 0) + (iv.sg.iz ? 1 : 0) + (iv.sg.bb ? 1 : 0) + (iv.sg.dx ? 1 : 0) + (iv.sg.twd ? 1 : 0) + (iv.bombs > 0 ? 1 : 0) + (iv.korg > 0 ? 1 : 0);
    Tshop('MOCHILA: ' + nit + (nit === 1 ? ' ITEM' : ' ITENS') + ' · R: ABA · ESC: IR P/ FASE', 8, 297, 6.5, '#8fe4ff');
  }
  if (shopMt > 0) {
    Tshop(shopMsg, 8, 311, 7.5, '#ff9f43');
  } else if (richardSayT > 0 && richardSay) {
    Tshop('RICHARD: "' + richardSay.slice(0, 52) + (richardSay.length > 52 ? '...' : '"'), 8, 311, 6.5, '#ffd9a0');
  } else {
    Tshop('ESCOLHER · COMPRAR/EQUIPAR · COMEÇAR FASE', 8, 311, 6.5, '#9fb0d8');
  }

  {
    const s = shopSel === N || (coop && shopSel2 === N), pu = 0.5 + 0.5 * Math.sin(shopTM / 6), R = startR;
    if (s) {
      x.fillStyle = 'rgba(78,224,138,' + (0.12 + 0.14 * pu) + ')';
      x.fillRect(R.x - 3, R.y - 3, R.w + 6, R.h + 6);
    }
    btnShop(R.x, R.y, R.w, R.h, 'COMEÇAR FASE', s ? '#25a857' : '#1d8a45', s ? (pu > 0.5 ? '#a8ffc8' : '#6af0a0') : '#4ee08a', '#fff', shopCloseT >= 0);
    const tx = R.x + R.w - 16, ty = R.y + 8;
    for (let j = 0; j < 4; j++) r(tx + j * 2, ty + j, 2, 8 - 2 * j, '#fff');
  }

  for (const c0 of coinsP) {
    if (c0.t < c0.d) continue;
    const u = (c0.t - c0.d) / 26;
    if (u > 1) continue;
    const px = c0.sx + (c0.tx - c0.sx) * u;
    const py = c0.sy + (c0.ty - c0.sy) * u - Math.sin(Math.PI * u) * 30;
    x.globalAlpha = 1 - u * 0.4;
    drawBM(Math.floor(c0.t / 3) % 2 ? 'coin2' : 'coin', Math.round(px - 4), Math.round(py - 4), 1);
  }
  x.globalAlpha = 1;

  const fo = Math.max(1 - op, cl);
  if (fo > 0) {
    x.fillStyle = 'rgba(8,4,16,' + fo + ')';
    x.fillRect(0, 0, 480, 320);
  }
  x.restore();
}

function moveGridCursor(cur, onFn, N) {
  let c0 = cur;
  if (onFn('KeyW', 'ArrowUp')) { c0 = c0 === N ? N - 1 : c0 < 2 ? N : c0 - 2; SFX.mm(); }
  if (onFn('KeyS', 'ArrowDown')) { c0 = c0 === N ? 0 : c0 + 2 < N ? c0 + 2 : N; SFX.mm(); }
  if (onFn('KeyA', 'ArrowLeft') && c0 < N && c0 % 2 === 1) { c0--; SFX.mm(); }
  if (onFn('KeyD', 'ArrowRight') && c0 < N && c0 % 2 === 0 && c0 + 1 < N) { c0++; SFX.mm(); }
  return c0;
}

function stepShop(on) {
  shopTM++;
  if (shopOpenT < 40) shopOpenT++;
  if (shopPressT > 0) shopPressT--;
  if (shopMt > 0) shopMt--;
  if (richardSayT > 0 && shopMt <= 0) richardSayT--;
  if (shopBump > 0) shopBump--;
  if (shopBump2 > 0) shopBump2--;
  for (const k in shopShk) if (--shopShk[k] <= 0) delete shopShk[k];
  for (const k in shopFl) {
    shopFl[k] += shopFl[k] > 0 ? -1 : 1;
    if (!shopFl[k]) delete shopFl[k];
  }
  coinsP = coinsP.filter(c0 => ++c0.t < c0.d + 28);
  if (dispC !== SHOP_ST.c) {
    const d = SHOP_ST.c - dispC;
    dispC += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) / 8));
    shopBump = 8;
  }
  if (dispC2 !== SHOP_ST2.c) {
    const d = SHOP_ST2.c - dispC2;
    dispC2 += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) / 8));
    shopBump2 = 8;
  }

  const N = shopN();
  if (shopCloseT >= 0) {
    if (shopOnline() && netRole === 'guest') return; // host drives transition
    if (++shopCloseT >= 16) {
      shopCloseT = -1;
      launchCurrentPhase(true);
    }
    return;
  }

  const twoP = coop && !shopOnline();
  const me = shopSelf();
  const guest = shopOnline() && netRole === 'guest';
  const host = shopOnline() && netRole === 'host';
  const inMe = makePlayerInput(0); // local controls on this machine

  let ov = -1, tv = -1, pv = -1;
  if (M2.on) {
    for (let i = 0; i < N; i++) if (inR(cardR(i), M2.x, M2.y)) ov = i;
    if (inR(startR, M2.x, M2.y)) ov = N;
    for (const tb of shopTabs()) if (inR(tabR(tb), M2.x, M2.y)) tv = tb;
    if (twoP) {
      if (M2.x >= 6 && M2.x <= 120 && M2.y >= 56 && M2.y <= 228) pv = 0;
      if (M2.x >= 360 && M2.x <= 474 && M2.y >= 56 && M2.y <= 228) pv = 1;
    }
    if (M2.moved && ov >= 0) {
      if (twoP && activeMouseBuyer === 1) {
        if (ov !== shopSel2) { shopSel2 = ov; SFX.mm(); }
      } else if (ov !== shopSel) {
        shopSel = ov; SFX.mm();
      }
    }
  }

  const doTab = () => {
    // Each player has their own local tab view.
    const tabs = shopTabs();
    const idx = Math.max(0, tabs.indexOf(shopTab));
    setShopTab(tabs[(idx + 1) % tabs.length]);
  };
  const doStart = () => {
    if (guest) { netSendShopAction({ a: 'start' }); shopMsg = 'AGUARDANDO O HOST INICIAR...'; shopMt = 120; SFX.mm(); return; }
    startFromShop();
  };
  const doAct = (idx, pIdx) => {
    if (idx >= N) { doStart(); return; }
    if (guest) {
      // Show this player's own feedback immediately; the host only validates
      // and applies the authoritative result (synced by snapshots).
      if (shopTab === 2) buyShopItem(idx, pIdx, 2);
      else if (shopTab) invShopAct(idx, pIdx);
      else buyShopItem(idx, pIdx);
      netSendShopAction({ a: shopTab ? 'inv' : 'buy', i: idx });
      return;
    }
    if (shopTab === 2) buyShopItem(idx, pIdx, 2);
    else if (shopTab) invShopAct(idx, pIdx);
    else buyShopItem(idx, pIdx);
  };

  if (twoP) {
    const in1 = makePlayerInput(0), in2 = makePlayerInput(1);
    shopSel = moveGridCursor(shopSel, in1.once, N);
    shopSel2 = moveGridCursor(shopSel2, in2.once, N);
    if (in1.once('KeyR', 'Tab') || in2.once('KeyR') || M2.r) doTab();
    if (in1.once('Space', 'KeyE', 'KeyJ')) {
      activeMouseBuyer = 0;
      if (shopSel >= N) startFromShop();
      else if (shopTab === 2) buyShopItem(shopSel, 0, 2);
      else if (shopTab) invShopAct(shopSel, 0);
      else buyShopItem(shopSel, 0);
    }
    if (in2.once('KeyE', 'KeyJ')) {
      activeMouseBuyer = 1;
      if (shopSel2 >= N) startFromShop();
      else if (shopTab === 2) buyShopItem(shopSel2, 1, 2);
      else if (shopTab) invShopAct(shopSel2, 1);
      else buyShopItem(shopSel2, 1);
    }
  } else {
    shopSel = moveGridCursor(shopSel, inMe.once, N);
    if (inMe.once('KeyR', 'Tab') || M2.r) doTab();
    if (inMe.once('Enter', 'Space', 'KeyE', 'KeyJ')) doAct(shopSel, me);
  }

  if (M2.l) {
    if (pv >= 0) { activeMouseBuyer = pv; SFX.mm(); }
    else if (tv >= 0) { if (tv !== shopTab) setShopTab(tv); else doTab(); }
    else if (ov >= 0) {
      if (ov >= N) doStart();
      else {
        const pIdx = twoP ? activeMouseBuyer : me;
        if (twoP && pIdx === 1) shopSel2 = ov;
        else shopSel = ov;
        doAct(ov, pIdx);
      }
    }
  }

  if (on('Escape')) {
    if (shopSel !== N) { shopSel = N; SFX.mm(); }
    else doStart();
  }
}
