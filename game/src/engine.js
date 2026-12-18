// SKYWARD ARENA — duel rules: mana, Harmony combos, combat, hero powers.
'use strict';

let nextUid = 1;

function makeSide(name, art, hp, deck) {
  return {
    name, art, hp, maxHp: hp, mana: 0, maxMana: 0, powerUsed: false,
    deck, hand: [], board: [], fatigue: 0, suitsPlayed: [],
  };
}

function newDuel(rng, rival) {
  const you = makeSide('You · Sky Challenger', '🦸', 30, buildDeck(rng, null));
  const foe = makeSide(rival.name, rival.art, rival.hp, buildDeck(rng, rival.suit));
  const state = { you, foe, rival, turn: 'you', turnNo: 1, log: [], over: null, rng };
  drawCards(state, you, 4);
  drawCards(state, foe, 4);
  startTurn(state, you);
  logLine(state, `The crowd roars — ${rival.name} steps onto the sky arena!`);
  return state;
}

function logLine(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.pop();
}

function drawCards(state, side, n) {
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      side.hp -= side.fatigue;
      logLine(state, `${side.name} is out of cards — fatigue ${side.fatigue}!`);
    } else if (side.hand.length < 9) {
      side.hand.push(side.deck.pop());
    }
  }
  checkOver(state);
}

function startTurn(state, side) {
  side.maxMana = Math.min(10, side.maxMana + 1);
  side.mana = side.maxMana;
  side.powerUsed = false;
  side.suitsPlayed = [];
  for (const ally of side.board) ally.ready = true;
  if (state.turnNo > 1 || side === state.foe) drawCards(state, side, 1);
}

function other(state, side) { return side === state.you ? state.foe : state.you; }

function canPlay(side, card) {
  if (card.cost > side.mana) return false;
  if ((!card.kind || card.kind === 'ally') && side.board.length >= 6) return false;
  return true;
}

// Plays hand[index]; target is {side, ally|null} for bolt/buff, else null.
function playCard(state, side, index, target) {
  const card = side.hand[index];
  if (!card || !canPlay(side, card)) return false;
  side.hand.splice(index, 1);
  side.mana -= card.cost;
  const harmony = side.suitsPlayed.includes(card.suit);
  side.suitsPlayed.push(card.suit);
  const kind = card.kind || 'ally';
  if (kind === 'ally') {
    const ally = {
      uid: nextUid++, name: card.name, suit: card.suit, art: card.art,
      atk: card.atk + (harmony ? 1 : 0), hp: card.hp + (harmony ? 1 : 0),
      maxHp: card.hp + (harmony ? 1 : 0), kw: card.kw || '',
      ready: card.kw === 'swift', wardUp: card.kw === 'ward', justPlayed: true,
    };
    side.board.push(ally);
    logLine(state, `${side.name} plays ${card.name}${harmony ? ' — HARMONY +1/+1!' : ''}`);
  } else if (kind === 'bolt') {
    logLine(state, `${side.name} casts Sky Bolt!`);
    damageTarget(state, side, target, card.power + (harmony ? 1 : 0));
  } else if (kind === 'mend') {
    side.hp = Math.min(side.maxHp, side.hp + card.power + (harmony ? 2 : 0));
    logLine(state, `${side.name} basks in a Sunbeam (+${card.power} health).`);
  } else if (kind === 'draw') {
    drawCards(state, side, card.power);
    logLine(state, `${side.name} rides a Tailwind and draws ${card.power}.`);
  } else if (kind === 'buff' && target && target.ally) {
    target.ally.atk += card.power; target.ally.hp += card.power; target.ally.maxHp += card.power;
    logLine(state, `${target.ally.name} blooms with +${card.power}/+${card.power}!`);
  } else if (kind === 'sweep') {
    const foe = other(state, side);
    logLine(state, `${side.name} unleashes a Tempest!`);
    for (const ally of [...foe.board]) damageAlly(state, ally, card.power);
  }
  cleanup(state);
  checkOver(state);
  return true;
}

function damageAlly(state, ally, amount) {
  if (ally.wardUp && amount > 0) { ally.wardUp = false; logLine(state, `${ally.name}'s Ward shrugs off the hit!`); return; }
  ally.hp -= amount;
}

function damageTarget(state, sourceSide, target, amount) {
  if (!target) return;
  if (target.ally) damageAlly(state, target.ally, amount);
  else target.side.hp -= amount;
  cleanup(state);
}

function legalTargets(state, side) {
  const foe = other(state, side);
  const guards = foe.board.filter((a) => a.kw === 'guard');
  if (guards.length) return guards.map((ally) => ({ side: foe, ally }));
  return [{ side: foe, ally: null }, ...foe.board.map((ally) => ({ side: foe, ally }))];
}

function attack(state, side, ally, target) {
  if (!ally.ready || ally.atk <= 0) return false;
  ally.ready = false;
  if (target.ally) {
    logLine(state, `${ally.name} clashes with ${target.ally.name}!`);
    damageAlly(state, target.ally, ally.atk);
    damageAlly(state, ally, target.ally.atk);
  } else {
    logLine(state, `${ally.name} dives at ${target.side.name} for ${ally.atk}!`);
    target.side.hp -= ally.atk;
  }
  if (ally.kw === 'drain') side.hp = Math.min(side.maxHp, side.hp + ally.atk);
  cleanup(state);
  checkOver(state);
  return true;
}

function heroPower(state, side) {
  if (side.powerUsed || side.mana < 2) return false;
  side.mana -= 2;
  side.powerUsed = true;
  const foe = other(state, side);
  foe.hp -= 1;
  side.hp = Math.min(side.maxHp, side.hp + 1);
  logLine(state, `${side.name} calls a gust: 1 damage, +1 health.`);
  checkOver(state);
  return true;
}

function cleanup(state) {
  for (const side of [state.you, state.foe]) {
    const dead = side.board.filter((a) => a.hp <= 0);
    for (const ally of dead) logLine(state, `${ally.name} spirals down through the clouds.`);
    side.board = side.board.filter((a) => a.hp > 0);
  }
}

function checkOver(state) {
  if (state.over) return;
  if (state.foe.hp <= 0) state.over = 'win';
  else if (state.you.hp <= 0) state.over = 'lose';
}

function endTurn(state) {
  if (state.over) return;
  if (state.turn === 'you') {
    state.turn = 'foe';
    startTurn(state, state.foe);
  } else {
    state.turn = 'you';
    state.turnNo += 1;
    startTurn(state, state.you);
  }
}
