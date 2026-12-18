// engine.js — the pure rules of Salt & Signal. No DOM, no timers: given a
// seed and a sequence of choices it always produces the same run, which is
// what the automated playthrough in the build notes proves.

import { CARD, CATALOG, HARBOURS, LIGHTHOUSES, RELICS, RIVALS, STARTER_DECK, SUIT_IDS } from "./data.js";

// --- deterministic randomness (mulberry32, state kept inside the run) ------
export function rand(run) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let t = run.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(run, n) { return Math.floor(rand(run) * n); }
export function shuffle(run, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(run, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function pick(run, list) { return list[randInt(run, list.length)]; }

// --- a run -------------------------------------------------------------------
export function createRun(seed) {
  return {
    seed, rng: (seed * 2654435761) >>> 0,
    deck: [...STARTER_DECK], burned: [], relics: [],
    oil: 14, hull: 8, maxHull: 8, storm: 0, stormTick: 0,
    stage: 0,            // index into STAGES
    lit: [false, false, false, false, false],
    duelsWon: 0, duelsPlayed: 0, tricksWon: 0, exactBids: 0,
    phase: "map",        // map | bid | play | reward | harbour | won | lost
    duel: null, reward: null, harbour: null,
    log: ["The ninth storm is coming. Five lights stand dark."],
    over: null,
  };
}

// The campaign: nine rival duels across five lighthouses, a harbour between
// each pair of lights. Rival order is fixed so a seed is a fair race.
export const STAGES = [
  { kind: "duel", rival: 0 },
  { kind: "harbour" },
  { kind: "duel", rival: 1 }, { kind: "duel", rival: 2 },
  { kind: "harbour" },
  { kind: "duel", rival: 3 }, { kind: "duel", rival: 4 },
  { kind: "harbour" },
  { kind: "duel", rival: 5 }, { kind: "duel", rival: 6 },
  { kind: "harbour" },
  { kind: "duel", rival: 7 }, { kind: "duel", rival: 8 },
];

export function currentStage(run) { return STAGES[run.stage] || null; }
export function hasRelic(run, id) { return run.relics.includes(id); }
export function handSize(run) { return hasRelic(run, "gull-feather") ? 8 : 7; }

function log(run, line) {
  run.log.unshift(line);
  if (run.log.length > 7) run.log.length = 7;
}

// --- duels -------------------------------------------------------------------
// A rival's deck is drawn from the whole catalog, weighted toward their
// lighthouse suit and scaled by skill: later keepers simply hold better cards.
function rivalDeck(run, rival) {
  const home = LIGHTHOUSES[rival.light].suit;
  const pool = CATALOG.filter((c) => c.kind !== "memory" || rand(run) < 0.35);
  const weighted = pool.map((c) => ({
    id: c.id,
    w: (c.suit === home ? 1.7 : 1) * (0.55 + rival.skill * (c.rank / 13)) * (0.6 + rand(run)),
  }));
  weighted.sort((a, b) => b.w - a.w);
  // Skill narrows the pool a keeper draws from; it never hands them the
  // twenty-one best cards on the coast, or no bid could ever be made.
  const poolSize = Math.round(44 - rival.skill * 15);
  return shuffle(run, weighted.slice(0, poolSize).map((x) => x.id)).slice(0, 21);
}

export function startDuel(run) {
  const stage = currentStage(run);
  const rival = RIVALS[stage.rival];
  const size = handSize(run);
  const trump = LIGHTHOUSES[rival.light].suit;
  const myDeck = shuffle(run, run.deck);
  const theirDeck = shuffle(run, rivalDeck(run, rival));
  run.duel = {
    rival, trump, nextTrump: null, size,
    playerHand: myDeck.slice(0, size),
    rivalHand: theirDeck.slice(0, size),
    playerDraw: myDeck.slice(size), rivalDraw: theirDeck.slice(size),
    bidPlayer: null, bidRival: null,
    tricksPlayer: 0, tricksRival: 0, trumpTricksPlayer: 0, trumpTricksRival: 0,
    leader: run.duelsPlayed % 2 === 0 ? "player" : "rival",
    trick: { player: null, rival: null, pBonus: 0, rBonus: 0, pAnchor: false, rAnchor: false },
    shield: 0, revealed: false, scoreAdjustRival: 0,
    burnedThisDuel: [], savedByShawl: false, lastWinner: null,
    history: [], message: `${rival.name} sets the lamp. ${trumpName(trump)} are trump.`,
  };
  run.phase = "bid";
  log(run, `Duel ${run.duelsPlayed + 1}: ${rival.name} at ${LIGHTHOUSES[rival.light].name}.`);
  return run.duel;
}

export function trumpName(suit) {
  return { flare: "Flares ▲", bell: "Bells ●", tide: "Tides ≈" }[suit];
}

// How strong a hand looks, in expected tricks — the shared yardstick both
// the player's hint and the rival's bid are measured with.
export function handStrength(hand, trump) {
  let score = 0;
  for (const id of hand) {
    const c = CARD[id];
    if (c.suit === trump) score += 0.35 + c.rank / 16;
    else if (c.rank >= 11) score += 0.62;
    else if (c.rank >= 9) score += 0.38;
    else if (c.rank >= 6) score += 0.16;
    if (c.kind === "memory") score += 0.18;
  }
  return score;
}

export function setBid(run, bid) {
  const d = run.duel;
  d.bidPlayer = Math.max(0, Math.min(d.size, bid));
  run.phase = "play";
  d.message = d.leader === "player"
    ? `You bid ${d.bidPlayer}. You lead the first trick.`
    : `You bid ${d.bidPlayer}. ${d.rival.name} leads.`;
}

// Cards the player may legally play: follow the led suit if you hold it.
export function legalCards(run, who) {
  const d = run.duel;
  const hand = who === "player" ? d.playerHand : d.rivalHand;
  const led = who === "player" ? d.trick.rival : d.trick.player;
  if (!led) return [...hand];
  const follow = hand.filter((id) => CARD[id].suit === CARD[led].suit);
  return follow.length ? follow : [...hand];
}

function suitBonus(run, who, card) {
  if (who !== "player") return 0;
  if (card.suit === "bell" && hasRelic(run, "second-bell")) return 1;
  if (card.suit === "flare" && hasRelic(run, "flare-pouch")) return 1;
  if (card.suit === "tide" && hasRelic(run, "tide-table")) return 1;
  return 0;
}

// Strength of one card inside the current trick. Trump beats the led suit,
// the led suit beats an off-suit card, rank breaks the rest.
export function cardStrength(run, who, id) {
  const d = run.duel;
  const c = CARD[id];
  const ledId = d.trick.player && who === "rival" ? d.trick.player
              : d.trick.rival && who === "player" ? d.trick.rival : id;
  const ledSuit = CARD[ledId].suit;
  let tier = c.suit === d.trump ? 2 : c.suit === ledSuit ? 1 : 0;
  const anchored = who === "player" ? d.trick.rAnchor : d.trick.pAnchor;
  if (anchored && tier === 2 && CARD[ledId].suit !== d.trump) tier = 0;
  const bonus = (who === "player" ? d.trick.pBonus : d.trick.rBonus) + suitBonus(run, who, c);
  return tier * 100 + c.rank + bonus;
}

function applyEffect(run, who, card) {
  const d = run.duel;
  if (!card.effect) return;
  const mine = who === "player";
  switch (card.effect) {
    case "surge":
      if (mine) d.trick.pBonus += 4; else d.trick.rBonus += 4;
      break;
    case "anchor":
      if (mine) d.trick.pAnchor = true; else d.trick.rAnchor = true;
      break;
    case "echo": {
      const led = mine ? d.trick.rival : d.trick.player;
      const target = led ? CARD[led].rank + 2 : card.rank + 3;
      if (mine) d.trick.pBonus += target - card.rank; else d.trick.rBonus += target - card.rank;
      break;
    }
    case "trump": d.nextTrump = card.suit; break;
    case "shield": if (mine) d.shield += 1; break;
    case "reveal": if (mine) d.revealed = true; break;
    case "oil": if (mine) run.oil += 5; break;
    case "calm": if (mine) run.storm = Math.max(0, run.storm - 1); break;
    case "drain": if (mine) d.scoreAdjustRival -= 3; break;
    case "salvage":
      if (mine && run.burned.length) {
        const back = run.burned.pop();
        run.deck.push(back);
        log(run, `The sea gives back ${CARD[back].name}.`);
      }
      break;
  }
}

// Play one card. Returns "trick" when both cards are down and the trick has
// been resolved, "duel" when that was the last trick, otherwise "played".
export function playCard(run, who, id) {
  const d = run.duel;
  const hand = who === "player" ? d.playerHand : d.rivalHand;
  const at = hand.indexOf(id);
  if (at < 0) throw new Error(`${who} does not hold ${id}`);
  hand.splice(at, 1);
  d.trick[who] = id;
  applyEffect(run, who, CARD[id]);
  if (!d.trick.player || !d.trick.rival) return "played";
  return resolveTrick(run);
}

function resolveTrick(run) {
  const d = run.duel;
  const p = cardStrength(run, "player", d.trick.player);
  const r = cardStrength(run, "rival", d.trick.rival);
  const winner = p >= r ? "player" : "rival";
  const winCard = CARD[d.trick[winner]];
  if (winner === "player") {
    d.tricksPlayer++; run.tricksWon++;
    if (winCard.suit === d.trump) d.trumpTricksPlayer++;
  } else {
    d.tricksRival++;
    if (winCard.suit === d.trump) d.trumpTricksRival++;
  }
  d.history.push({ player: d.trick.player, rival: d.trick.rival, winner });
  d.lastWinner = winner;
  d.leader = winner;
  d.message = winner === "player"
    ? `Your ${CARD[d.trick.player].name} takes the trick. ${d.tricksPlayer}–${d.tricksRival}.`
    : `${d.rival.name}'s ${CARD[d.trick.rival].name} takes it. ${d.tricksPlayer}–${d.tricksRival}.`;
  burnSpent(run, d.trick.player);
  d.trick = { player: null, rival: null, pBonus: 0, rBonus: 0, pAnchor: false, rAnchor: false };
  if (d.nextTrump) { d.trump = d.nextTrump; d.nextTrump = null; }
  if (d.playerHand.length === 0) return finishDuel(run);
  return "trick";
}

// Court and memory cards the player spends are burned out of the deck for
// the rest of the run — the storm remembers every card you burn.
function burnSpent(run, id) {
  const c = CARD[id];
  if (c.kind === "signal") return;
  const d = run.duel;
  if (c.kind === "memory" && hasRelic(run, "widows-shawl") && !d.savedByShawl) {
    d.savedByShawl = true;
    log(run, `The Widow's Shawl keeps ${c.name} from the fire.`);
    return;
  }
  if (c.kind === "court" && hasRelic(run, "brass-key") && rand(run) < 0.5) {
    log(run, `The Brass Key spares ${c.name} — this time.`);
    return;
  }
  const at = run.deck.indexOf(id);
  if (at >= 0) run.deck.splice(at, 1);
  if (!run.burned.includes(id)) run.burned.push(id);
  d.burnedThisDuel.push(id);
}

export function duelScore(run, who) {
  const d = run.duel;
  const tricks = who === "player" ? d.tricksPlayer : d.tricksRival;
  const bid = who === "player" ? d.bidPlayer : d.bidRival;
  const trumpTricks = who === "player" ? d.trumpTricksPlayer : d.trumpTricksRival;
  let score = tricks * 2 + trumpTricks;
  if (who === "player" && hasRelic(run, "ninth-lens")) score += trumpTricks;
  const miss = Math.abs(tricks - bid);
  if (miss === 0) {
    score += 6 + (who === "player" && hasRelic(run, "keepers-log") ? 3 : 0);
  } else if (who === "player" && d.shield > 0) {
    score += 2; // a forgiven miss still steadies the lamp
  } else {
    score -= miss * 2;
  }
  if (who === "rival") score += d.scoreAdjustRival;
  return score;
}

function finishDuel(run) {
  const d = run.duel;
  run.duelsPlayed++;
  const mine = duelScore(run, "player");
  const theirs = duelScore(run, "rival");
  const won = mine > theirs;
  const exact = d.tricksPlayer === d.bidPlayer;
  if (exact) run.exactBids++;
  d.result = { won, mine, theirs, exact };
  if (won) {
    run.duelsWon++;
    run.oil += 4 + (hasRelic(run, "oil-can") ? 2 : 0) + (exact ? 3 : 0);
    const light = d.rival.light;
    const rivalsHere = RIVALS.filter((x) => x.light === light);
    if (rivalsHere[rivalsHere.length - 1].id === d.rival.id) run.lit[light] = true;
    log(run, `${d.rival.name} yields, ${mine} to ${theirs}. The lamp holds.`);
  } else {
    const damage = Math.max(1, (d.rival.id === "ninth-keeper" ? 2 : 1)
      - (hasRelic(run, "iron-hull") ? 1 : 0));
    run.hull -= damage;
    log(run, `${d.rival.name} keeps the light, ${theirs} to ${mine}. Hull −${damage}.`);
  }
  advanceStorm(run);
  if (run.hull <= 0) return endRun(run, false, "The hull gave out under the ninth storm.");
  if (d.rival.id === "ninth-keeper") {
    return won
      ? endRun(run, true, "The Ninth Light burns. The storm turns away.")
      : endRun(run, false, "The Ninth Keeper kept the last light dark.");
  }
  run.phase = "reward";
  run.reward = makeReward(run, won);
  return "duel";
}

function advanceStorm(run) {
  run.stormTick++;
  const every = hasRelic(run, "salt-cellar") ? 2 : 1;
  if (run.stormTick % every === 0) run.storm = Math.min(6, run.storm + 1);
  if (run.storm >= 6) run.hull -= 1;
}

function endRun(run, won, why) {
  run.phase = won ? "won" : "lost";
  run.over = { won, why };
  log(run, why);
  return "duel";
}

// --- rewards and harbours ------------------------------------------------------
function makeReward(run, won) {
  const owned = new Set([...run.deck, ...run.burned]);
  const freshCards = shuffle(run, CATALOG.filter((c) => !owned.has(c.id)).map((c) => c.id));
  const freshRelics = shuffle(run, RELICS.filter((r) => !run.relics.includes(r.id)).map((r) => r.id));
  const options = [];
  if (freshCards.length) options.push({ kind: "card", id: freshCards[0] });
  if (freshRelics.length && (won || rand(run) < 0.5)) options.push({ kind: "relic", id: freshRelics[0] });
  if (freshCards.length > 1) options.push({ kind: "card", id: freshCards[1] });
  options.push({ kind: "oil", id: "oil", amount: won ? 8 : 5 });
  return { won, options: options.slice(0, 3) };
}

export function takeReward(run, index) {
  const opt = run.reward.options[index];
  if (opt.kind === "card") { run.deck.push(opt.id); log(run, `${CARD[opt.id].name} joins your deck.`); }
  if (opt.kind === "relic") {
    run.relics.push(opt.id);
    log(run, `Relic claimed: ${RELICS.find((r) => r.id === opt.id).name}.`);
  }
  if (opt.kind === "oil") { run.oil += opt.amount; log(run, `+${opt.amount} oil, sealed against the weather.`); }
  run.reward = null;
  return advanceStage(run);
}

export function openHarbour(run) {
  run.harbour = { options: HARBOURS.map((h) => h.id) };
  run.phase = "harbour";
  return run.harbour;
}

export function takeHarbour(run, id) {
  if (id === "rest") {
    run.hull = Math.min(run.maxHull, run.hull + 2);
    advanceStorm(run);
    log(run, "You sleep. The lamp dreams for you. Hull +2.");
  } else if (id === "trade") {
    if (run.oil < 6) return false;
    run.oil -= 6;
    const fresh = RELICS.filter((r) => !run.relics.includes(r.id));
    if (fresh.length) {
      const relic = pick(run, fresh);
      run.relics.push(relic.id);
      log(run, `The salt widow parts with ${relic.name}.`);
    } else { run.oil += 10; log(run, "She has no relics left, so she pays in oil."); }
  } else if (id === "dive") {
    run.hull -= 1;
    if (run.burned.length) {
      const back = run.burned.pop();
      run.deck.push(back);
      log(run, `From the wreck: ${CARD[back].name}, cold but yours again.`);
    } else {
      const owned = new Set(run.deck);
      const fresh = CATALOG.filter((c) => c.kind === "memory" && !owned.has(c.id));
      if (fresh.length) { const c = pick(run, fresh); run.deck.push(c.id); log(run, `From the wreck: ${c.name}.`); }
    }
    if (run.hull <= 0) { endRun(run, false, "The wreck kept its keeper."); return true; }
  } else if (id === "mend") {
    run.oil += 7;
    run.storm = Math.max(0, run.storm - 1);
    log(run, "Wick trimmed, glass polished. +7 oil, storm eases.");
  }
  run.harbour = null;
  return advanceStage(run);
}

function advanceStage(run) {
  run.stage++;
  run.duel = null;
  if (run.stage >= STAGES.length) {
    if (run.phase !== "won" && run.phase !== "lost") {
      endRun(run, run.lit.every(Boolean), "The coast road ends where the chart does.");
    }
    return run.phase;
  }
  run.phase = "map";
  return run.phase;
}

export function enterStage(run) {
  const stage = currentStage(run);
  if (!stage) return run.phase;
  if (stage.kind === "duel") startDuel(run);
  else openHarbour(run);
  return run.phase;
}

// A compact fingerprint of a run, for determinism checks.
export function runFingerprint(run) {
  const parts = [
    run.seed, run.stage, run.phase, run.oil, run.hull, run.storm,
    run.deck.join(","), run.burned.join(","), run.relics.join(","),
    run.lit.map(Number).join(""), run.duelsWon, run.tricksWon, run.exactBids,
  ];
  let h = 2166136261;
  const text = parts.join("|");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export { SUIT_IDS };
