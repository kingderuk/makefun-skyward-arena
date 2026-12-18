// SKYWARD ARENA — rendering: title/campaign, collection, duel table, cards.
'use strict';

const $ = (id) => document.getElementById(id);

function showScreen(name) {
  for (const id of ['title', 'collection', 'duel']) $(id).classList.toggle('on', id === name);
}

function cardEl(card, opts) {
  const o = opts || {};
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card' + (o.ally ? ' ally' : '') + (o.cls ? ' ' + o.cls : '');
  el.style.borderColor = suit.color;
  el.style.background = `linear-gradient(180deg, ${suit.soft}, #ffffff 55%)`;
  const atk = o.ally ? card.atk : card.atk;
  const hp = o.ally ? card.hp : card.hp;
  el.innerHTML =
    (o.ally ? '' : `<div class="cost">${card.cost}</div>`) +
    `<div class="suit" style="color:${suit.color}">${suit.glyph}</div>` +
    `<div class="art">${card.art}</div>` +
    `<div class="cname">${card.name}</div>` +
    (card.text ? `<div class="ctext">${card.text}</div>` : '') +
    (card.kw ? `<div class="kw">${card.kw.toUpperCase()}</div>` : '') +
    (atk !== undefined
      ? `<div class="stats"><div class="atk">${atk}</div>` +
        `<div class="chp${o.ally && card.hp < card.maxHp ? ' hurt' : ''}">${hp}</div></div>`
      : '');
  if (o.title) el.title = o.title;
  return el;
}

function renderTitle(beaten) {
  const wrap = $('rivals');
  wrap.innerHTML = '';
  RIVALS.forEach((rival, i) => {
    const el = document.createElement('div');
    el.className = 'rival' + (beaten.has(i) ? ' beaten' : '');
    el.innerHTML =
      `<div class="face">${rival.art}</div>` +
      `<div class="rname">${rival.name}</div>` +
      `<div class="rtitle">${rival.title}</div>` +
      `<div class="rhp">❤️ ${rival.hp} health</div>` +
      `<div class="rquote">“${rival.quote}”</div>` +
      (beaten.has(i) ? '<div class="crown">👑 BEATEN</div>' : '<div class="crown">⚔️ DUEL</div>');
    el.onclick = () => startDuel(i);
    wrap.appendChild(el);
  });
}

function renderCollection() {
  const grid = $('collection-grid');
  grid.innerHTML = '';
  for (const card of CARD_POOL) {
    const el = cardEl(card, { title: card.kw ? KEYWORDS[card.kw] : (card.text || '') });
    grid.appendChild(el);
  }
}

function heroEl(el, side, isFoe, state) {
  const pct = Math.max(0, Math.round(100 * side.hp / side.maxHp));
  let gems = '';
  for (let i = 0; i < side.maxMana; i++) gems += `<span class="${i < side.mana ? 'gem' : 'spent'}">◆</span>`;
  el.innerHTML =
    `<div class="face">${side.art}</div>` +
    `<div><div class="hname">${side.name}</div><div class="hsub">${isFoe ? state.rival.title : 'Sky Challenger · Harmony duelist'}</div></div>` +
    `<div class="hpbar"><div class="hpfill${pct <= 30 ? ' low' : ''}" style="width:${pct}%"></div></div>` +
    `<div class="hpnum">❤️ ${Math.max(0, side.hp)}</div>` +
    `<div class="mana">💎 ${side.mana}/${side.maxMana} ${gems}</div>` +
    `<div class="deckcount">🂠 ${side.deck.length} in deck</div>` +
    (isFoe ? `<div id="foehand">${'<div class="back">☁</div>'.repeat(Math.min(5, side.hand.length))}</div>` : '');
  el.classList.toggle('targetable-hero', false);
}

function renderDuel(state, ui) {
  heroEl($('foehero'), state.foe, true, state);
  heroEl($('youhero'), state.you, false, state);

  const foeBoard = $('foeboard'), youBoard = $('youboard');
  foeBoard.querySelectorAll('.card').forEach((n) => n.remove());
  youBoard.querySelectorAll('.card').forEach((n) => n.remove());

  const targeting = ui.selectedAlly || ui.pendingSpell;
  for (const ally of state.foe.board) {
    const legal = targeting && legalTargets(state, state.you).some((t) => t.ally === ally);
    const el = cardEl(ally, { ally: true, cls: (legal ? 'targetable ' : '') + (ally.wardUp ? 'warded' : '') });
    if (legal) el.onclick = () => chooseTarget({ side: state.foe, ally });
    foeBoard.appendChild(el);
  }
  for (const ally of state.you.board) {
    const buffTarget = ui.pendingSpell && ui.pendingSpell.kind === 'buff';
    const cls = [
      ally.ready && state.turn === 'you' && !state.over ? 'ready' : '',
      ui.selectedAlly === ally ? 'selected' : '',
      buffTarget ? 'targetable' : '',
      ally.wardUp ? 'warded' : '',
      ally.justPlayed ? 'justplayed' : '',
    ].join(' ');
    const el = cardEl(ally, { ally: true, cls });
    el.onclick = () => clickOwnAlly(ally);
    youBoard.appendChild(el);
  }

  const hand = $('hand');
  hand.innerHTML = '';
  state.you.hand.forEach((card, i) => {
    const playable = state.turn === 'you' && !state.over && canPlay(state.you, card);
    const el = cardEl(card, {
      cls: playable ? 'playable' : 'unplayable',
      title: card.kw ? KEYWORDS[card.kw] : (card.text || ''),
    });
    if (ui.pendingSpell && ui.pendingSpell.index === i) el.classList.add('selected');
    el.onclick = () => clickHandCard(i);
    hand.appendChild(el);
  });

  const pill = $('turnpill');
  pill.textContent = state.over
    ? (state.over === 'win' ? '★ VICTORY ★' : '💔 DEFEAT')
    : state.turn === 'you' ? `⚔️ Your turn ${state.turnNo}` : `🌩️ ${state.rival.name} is thinking…`;
  pill.classList.toggle('foe', state.turn !== 'you' && !state.over);
  $('log').textContent = state.log[0] || '';
  $('endturn').disabled = state.turn !== 'you' || !!state.over;
  $('power').disabled = state.turn !== 'you' || !!state.over || state.you.powerUsed || state.you.mana < 2;
  $('power').textContent = state.you.powerUsed ? '💨 Gust used' : '💨 Gust Power · 2 mana';

  const foeHeroLegal = targeting && legalTargets(state, state.you).some((t) => !t.ally);
  $('foehero').style.outline = foeHeroLegal ? '5px solid #ef4444' : '';
  $('foehero').style.cursor = foeHeroLegal ? 'crosshair' : '';
}
