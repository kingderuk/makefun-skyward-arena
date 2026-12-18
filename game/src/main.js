// SKYWARD ARENA — screens, input (mouse + keyboard), AI turn animation,
// campaign progress and deterministic screenshot staging (?shot=...).
'use strict';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let state = null;
let rivalIndex = 0;
const beaten = new Set();
const ui = { selectedAlly: null, pendingSpell: null };
let aiTimer = null;

function refresh() { if (state) renderDuel(state, ui); }

function floatDamage(text) {
  const el = document.createElement('div');
  el.className = 'floatdmg';
  el.textContent = text;
  el.style.left = '600px'; el.style.top = '300px';
  $('app').appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function startDuel(index) {
  ensureAudio();
  rivalIndex = index;
  const params = new URLSearchParams(location.search);
  const rng = mulberry32(Number(params.get('seed') || (Date.now() % 100000)));
  state = newDuel(rng, RIVALS[index]);
  ui.selectedAlly = null; ui.pendingSpell = null;
  $('gameover').classList.remove('on');
  showScreen('duel');
  sfx.turn();
  refresh();
}

function afterAction() {
  for (const side of [state.you, state.foe]) for (const a of side.board) a.justPlayed = false;
  refresh();
  if (state.over) showGameOver();
}

function clickHandCard(index) {
  if (!state || state.turn !== 'you' || state.over) return;
  const card = state.you.hand[index];
  if (!canPlay(state.you, card)) return;
  ensureAudio();
  ui.selectedAlly = null;
  if (card.kind === 'bolt') { ui.pendingSpell = { index, kind: 'bolt' }; refresh(); return; }
  if (card.kind === 'buff') {
    if (!state.you.board.length) return;
    ui.pendingSpell = { index, kind: 'buff' }; refresh(); return;
  }
  const harmony = state.you.suitsPlayed.includes(card.suit);
  playCard(state, state.you, index, null);
  ui.pendingSpell = null;
  if (harmony) { sfx.harmony(); floatDamage('HARMONY!'); } else sfx.play();
  afterAction();
}

function clickOwnAlly(ally) {
  if (!state || state.turn !== 'you' || state.over) return;
  ensureAudio();
  if (ui.pendingSpell && ui.pendingSpell.kind === 'buff') {
    playCard(state, state.you, ui.pendingSpell.index, { side: state.you, ally });
    ui.pendingSpell = null; sfx.harmony(); afterAction(); return;
  }
  ui.pendingSpell = null;
  ui.selectedAlly = (ui.selectedAlly === ally) ? null : (ally.ready ? ally : null);
  refresh();
}

function chooseTarget(target) {
  if (!state || state.turn !== 'you' || state.over) return;
  ensureAudio();
  if (ui.pendingSpell && ui.pendingSpell.kind === 'bolt') {
    playCard(state, state.you, ui.pendingSpell.index, target);
    ui.pendingSpell = null; sfx.attack(); afterAction(); return;
  }
  if (ui.selectedAlly) {
    const ally = ui.selectedAlly;
    ui.selectedAlly = null;
    attack(state, state.you, ally, target);
    sfx.attack();
    if (!target.ally) { floatDamage('-' + ally.atk + ' ❤️'); $('foehero').classList.add('shake'); setTimeout(() => $('foehero').classList.remove('shake'), 320); }
    afterAction();
  }
}

function endPlayerTurn() {
  if (!state || state.turn !== 'you' || state.over) return;
  ui.selectedAlly = null; ui.pendingSpell = null;
  endTurn(state);
  sfx.turn();
  refresh();
  runAiTurn();
}

function runAiTurn() {
  clearTimeout(aiTimer);
  const step = () => {
    if (!state || state.over || state.turn !== 'foe') { afterAction(); return; }
    const action = nextAiAction(state);
    if (!action) {
      endTurn(state);
      sfx.turn();
      afterAction();
      return;
    }
    const hpBefore = state.you.hp;
    applyAiAction(state, action);
    if (action.type === 'attack') sfx.attack(); else sfx.play();
    if (state.you.hp < hpBefore) { sfx.hurt(); floatDamage('-' + (hpBefore - state.you.hp) + ' ❤️'); }
    refresh();
    if (state.over) { afterAction(); return; }
    aiTimer = setTimeout(step, 460);
  };
  aiTimer = setTimeout(step, 420);
}

function showGameOver() {
  const won = state.over === 'win';
  if (won) { beaten.add(rivalIndex); sfx.win(); } else sfx.lose();
  $('go-title').textContent = won ? '★ VICTORY ★' : '💔 DEFEAT';
  $('go-text').textContent = won
    ? `You defeated ${state.rival.name} on turn ${state.turnNo} with ${Math.max(0, state.you.hp)} health to spare. The crowd chants your name across the sky!`
    : `${state.rival.name} wins this time. Shuffle up and challenge the winds again!`;
  $('btn-next').style.display = won && rivalIndex < RIVALS.length - 1 ? '' : 'none';
  setTimeout(() => $('gameover').classList.add('on'), 650);
}

// ---- screenshot staging: real game states, seeded, for the hand-in ----
function stageShot(kind) {
  if (kind === 'title') { beaten.add(0); beaten.add(1); renderTitle(beaten); showScreen('title'); return; }
  startDuel(kind === 'late' || kind === 'win' ? 4 : 2);
  const rng = state.rng;
  const give = (side, names) => {
    side.board = names.map((name) => {
      const c = CARD_POOL.find((x) => x.name === name);
      return { uid: nextUid++, name: c.name, suit: c.suit, art: c.art, atk: c.atk, hp: c.hp,
        maxHp: c.hp, kw: c.kw || '', ready: true, wardUp: c.kw === 'ward', justPlayed: false };
    });
  };
  if (kind === 'play') {
    give(state.you, ['Sunforge Knight', 'Gale Falcon', 'Petal Dancer']);
    give(state.foe, ['Rain Shepherd', 'Thorn Archer']);
    state.you.hp = 24; state.foe.hp = 19; state.turnNo = 5;
    state.you.maxMana = 6; state.you.mana = 4;
    state.log = ['Gale Falcon is ready — a Sun card triggers HARMONY!'];
  } else if (kind === 'late') {
    give(state.you, ['Aurora Dragon', 'Solar Phoenix', 'Cloudwhale', 'Bloom Matriarch']);
    give(state.foe, ['Storm Sovereign', 'Thunder Roc', 'Sky Lantern']);
    state.you.hp = 11; state.foe.hp = 8; state.turnNo = 11;
    state.you.maxMana = 10; state.you.mana = 7;
    state.log = ['Turn 11 — the Aurora Dragon dives! One more hit ends the tournament!'];
  } else if (kind === 'win') {
    give(state.you, ['Aurora Dragon', 'Solar Phoenix', 'Gale Falcon']);
    give(state.foe, ['Sky Lantern']);
    state.you.hp = 17; state.foe.hp = 0; state.turnNo = 9; state.over = 'win';
    state.log = ['The Aurora Champion falls — the Crown of Winds is yours!'];
    beaten.add(0); beaten.add(1); beaten.add(2); beaten.add(3); beaten.add(4);
    showGameOver();
    $('gameover').classList.add('on');
  }
  refresh();
}

// ---- wiring ----
$('btn-campaign').onclick = () => startDuel([...Array(RIVALS.length).keys()].find((i) => !beaten.has(i)) ?? 4);
$('btn-free').onclick = () => startDuel(Math.floor(Math.random() * RIVALS.length));
$('btn-collection').onclick = () => { renderCollection(); showScreen('collection'); };
$('btn-back').onclick = () => { renderTitle(beaten); showScreen('title'); };
$('btn-help').onclick = () => $('help').classList.add('on');
$('btn-help-close').onclick = () => $('help').classList.remove('on');
$('endturn').onclick = endPlayerTurn;
$('power').onclick = () => {
  if (state && state.turn === 'you' && heroPower(state, state.you)) { sfx.harmony(); afterAction(); }
};
$('foehero').onclick = () => chooseTarget({ side: state.foe, ally: null });
$('btn-next').onclick = () => startDuel(Math.min(RIVALS.length - 1, rivalIndex + 1));
$('btn-rematch').onclick = () => startDuel(rivalIndex);
$('btn-menu').onclick = () => { $('gameover').classList.remove('on'); renderTitle(beaten); showScreen('title'); };

document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') { muted = !muted; return; }
  if (!state || !$('duel').classList.contains('on')) return;
  if (e.key >= '1' && e.key <= '9') clickHandCard(Number(e.key) - 1);
  else if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); endPlayerTurn(); }
  else if (e.key === 'p' || e.key === 'P') $('power').click();
  else if (e.key === 'Escape') { ui.selectedAlly = null; ui.pendingSpell = null; refresh(); }
});

renderTitle(beaten);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
