// SKYWARD ARENA — rival AI: plans a full turn as a list of readable steps
// (play a card, cast a spell, attack) that the UI animates one by one.
'use strict';

function allyValue(ally) {
  let v = ally.atk * 1.4 + ally.hp;
  if (ally.kw === 'guard') v += 1.5;
  if (ally.kw === 'drain') v += 1;
  if (ally.kw === 'ward' && ally.wardUp) v += 1;
  return v;
}

// Returns the next single action for the foe, or null when its turn is done.
// The caller applies it, re-renders, then asks again — so every move shows.
function nextAiAction(state) {
  const foe = state.foe, you = state.you;
  const aggression = state.rival.aggression;

  // 1. Lethal check: send everything at the hero if it finishes the duel.
  const readyAtk = foe.board.filter((a) => a.ready).reduce((s, a) => s + a.atk, 0);
  const hasGuard = you.board.some((a) => a.kw === 'guard');
  if (!hasGuard && readyAtk >= you.hp) {
    const attacker = foe.board.find((a) => a.ready && a.atk > 0);
    if (attacker) return { type: 'attack', ally: attacker, target: { side: you, ally: null } };
  }

  // 2. Sweep a crowded board, bolt a big threat.
  const sweepIdx = foe.hand.findIndex((c) => c.kind === 'sweep' && canPlay(foe, c));
  if (sweepIdx >= 0 && you.board.length >= 3) return { type: 'play', index: sweepIdx, target: null };
  const boltIdx = foe.hand.findIndex((c) => c.kind === 'bolt' && canPlay(foe, c));
  if (boltIdx >= 0) {
    const threat = you.board.filter((a) => a.hp <= 3 && allyValue(a) >= 6)
      .sort((a, b) => allyValue(b) - allyValue(a))[0];
    if (threat) return { type: 'play', index: boltIdx, target: { side: you, ally: threat } };
    if (you.hp <= 3) return { type: 'play', index: boltIdx, target: { side: you, ally: null } };
  }

  // 3. Develop: play the most expensive affordable ally, prefer Harmony suits.
  let best = -1, bestScore = -1;
  foe.hand.forEach((card, i) => {
    if (!canPlay(foe, card)) return;
    const kind = card.kind || 'ally';
    let score = -1;
    if (kind === 'ally') score = card.cost * 2 + card.atk + (foe.suitsPlayed.includes(card.suit) ? 2 : 0);
    else if (kind === 'draw' && foe.hand.length <= 4) score = 5;
    else if (kind === 'mend' && foe.hp <= foe.maxHp - 6) score = 4;
    else if (kind === 'buff' && foe.board.length) score = 6;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  if (best >= 0) {
    const card = foe.hand[best];
    const target = card.kind === 'buff'
      ? { side: foe, ally: [...foe.board].sort((a, b) => allyValue(b) - allyValue(a))[0] }
      : null;
    return { type: 'play', index: best, target };
  }

  // 4. Attacks: trade up when profitable, otherwise pressure the hero.
  const attacker = foe.board.find((a) => a.ready && a.atk > 0);
  if (attacker) {
    const targets = legalTargets(state, foe);
    const heroTarget = targets.find((t) => !t.ally);
    let chosen = null, chosenScore = -Infinity;
    for (const t of targets) {
      let score;
      if (!t.ally) score = attacker.atk * aggression + (you.hp <= 14 ? 3 : 0);
      else {
        const kills = attacker.atk >= t.ally.hp && !t.ally.wardUp;
        const dies = t.ally.atk >= attacker.hp && !attacker.wardUp;
        score = (kills ? allyValue(t.ally) : 0) - (dies ? allyValue(attacker) * 0.8 : 0);
        if (t.ally.kw === 'guard') score += 2;
      }
      if (score > chosenScore) { chosenScore = score; chosen = t; }
    }
    if (chosen && (chosenScore > 0 || heroTarget)) {
      return { type: 'attack', ally: attacker, target: chosenScore > 0 ? chosen : heroTarget };
    }
    attacker.ready = false; // hold back rather than suicide
    return nextAiAction(state);
  }

  // 5. Hero power with leftover mana, then end.
  if (!foe.powerUsed && foe.mana >= 2) return { type: 'power' };
  return null;
}

function applyAiAction(state, action) {
  if (action.type === 'play') return playCard(state, state.foe, action.index, action.target);
  if (action.type === 'attack') return attack(state, state.foe, action.ally, action.target);
  if (action.type === 'power') return heroPower(state, state.foe);
  return false;
}
