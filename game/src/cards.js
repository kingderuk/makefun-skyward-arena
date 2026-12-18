// SKYWARD ARENA — the card pool, the four wind-suits and the five rivals.
// Every card belongs to a suit; playing a second card of the same suit in
// one turn triggers Harmony (+1/+1), so hands reward planning combos.
'use strict';

const SUITS = {
  sun:   { glyph: '☀', label: 'Sun',   color: '#f59e0b', soft: '#fef3c7' },
  cloud: { glyph: '☁', label: 'Cloud', color: '#0ea5e9', soft: '#e0f2fe' },
  bloom: { glyph: '✿', label: 'Bloom', color: '#ec4899', soft: '#fce7f3' },
  storm: { glyph: '⚡', label: 'Storm', color: '#8b5cf6', soft: '#ede9fe' },
};

const KEYWORDS = {
  guard: 'GUARD — enemies must attack this first',
  swift: 'SWIFT — can attack the turn it lands',
  drain: 'DRAIN — its damage heals your hero',
  ward:  'WARD — shrugs off the first hit',
};

// kind: 'ally' (creature), 'bolt' (damage), 'mend' (heal), 'draw', 'buff'
const CARD_POOL = [
  { name: 'Kite Runner',      suit: 'cloud', cost: 1, atk: 2, hp: 1, kw: 'swift', art: '🪁' },
  { name: 'Puff Sprite',      suit: 'cloud', cost: 1, atk: 1, hp: 3, kw: '',      art: '☁️' },
  { name: 'Dawn Herald',      suit: 'sun',   cost: 2, atk: 2, hp: 3, kw: '',      art: '🌅' },
  { name: 'Petal Dancer',     suit: 'bloom', cost: 2, atk: 3, hp: 2, kw: '',      art: '🌸' },
  { name: 'Static Imp',       suit: 'storm', cost: 2, atk: 3, hp: 1, kw: 'swift', art: '⚡' },
  { name: 'Sky Lantern',      suit: 'sun',   cost: 2, atk: 1, hp: 4, kw: 'guard', art: '🏮' },
  { name: 'Rain Shepherd',    suit: 'cloud', cost: 3, atk: 2, hp: 5, kw: 'guard', art: '🌧️' },
  { name: 'Thorn Archer',     suit: 'bloom', cost: 3, atk: 4, hp: 3, kw: '',      art: '🏹' },
  { name: 'Gale Falcon',      suit: 'cloud', cost: 3, atk: 4, hp: 2, kw: 'swift', art: '🦅' },
  { name: 'Sunforge Knight',  suit: 'sun',   cost: 4, atk: 4, hp: 5, kw: 'ward',  art: '🛡️' },
  { name: 'Bloom Matriarch',  suit: 'bloom', cost: 4, atk: 3, hp: 6, kw: 'drain', art: '🌺' },
  { name: 'Thunder Roc',      suit: 'storm', cost: 5, atk: 6, hp: 4, kw: 'swift', art: '🦉' },
  { name: 'Cloudwhale',       suit: 'cloud', cost: 5, atk: 4, hp: 8, kw: 'guard', art: '🐋' },
  { name: 'Solar Phoenix',    suit: 'sun',   cost: 6, atk: 6, hp: 6, kw: 'drain', art: '🔥' },
  { name: 'Storm Sovereign',  suit: 'storm', cost: 7, atk: 8, hp: 7, kw: 'ward',  art: '👑' },
  { name: 'Aurora Dragon',    suit: 'bloom', cost: 8, atk: 9, hp: 9, kw: '',      art: '🐉' },
  { name: 'Sky Bolt',         suit: 'storm', cost: 2, kind: 'bolt', power: 3, art: '🌩️', text: 'Deal 3 damage to any target' },
  { name: 'Sunbeam',          suit: 'sun',   cost: 1, kind: 'mend', power: 5, art: '✨', text: 'Restore 5 health to your hero' },
  { name: 'Tailwind',         suit: 'cloud', cost: 2, kind: 'draw', power: 2, art: '💨', text: 'Draw 2 cards' },
  { name: 'Bloom Blessing',   suit: 'bloom', cost: 2, kind: 'buff', power: 2, art: '🍀', text: 'Give an ally +2/+2' },
  { name: 'Tempest',          suit: 'storm', cost: 5, kind: 'sweep', power: 3, art: '🌪️', text: 'Deal 3 damage to all enemy allies' },
];

const RIVALS = [
  { name: 'Pip the Kite Kid',    title: 'Rival 1 · Breeze League',  hp: 20, suit: 'cloud', aggression: 0.8, art: '🧒', quote: 'Race you to the clouds!' },
  { name: 'Sister Marigold',     title: 'Rival 2 · Bloom Court',   hp: 24, suit: 'bloom', aggression: 1.0, art: '🌼', quote: 'My garden always wins.' },
  { name: 'Captain Solenne',     title: 'Rival 3 · Sun Guard',     hp: 27, suit: 'sun',   aggression: 1.1, art: '☀️', quote: 'The dawn breaks for me.' },
  { name: 'Vex of the Tempest',  title: 'Rival 4 · Storm Spire',   hp: 30, suit: 'storm', aggression: 1.3, art: '🌩️', quote: 'Hear that? That is you, falling.' },
  { name: 'The Aurora Champion', title: 'Final · Crown of Winds',  hp: 34, suit: null,    aggression: 1.5, art: '👑', quote: 'Five winds. One crown. Mine.' },
];

function buildDeck(rng, favouredSuit) {
  const deck = [];
  for (const card of CARD_POOL) {
    deck.push(card);
    if (card.cost <= 4) deck.push(card);
    if (favouredSuit && card.suit === favouredSuit && card.cost <= 5) deck.push(card);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, 26).map((c) => ({ ...c }));
}
