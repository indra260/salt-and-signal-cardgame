// ai.js — the nine rival keepers think here. Each one bids and plays from
// the personality printed on the table, so a player who reads the tell can
// counter the habit: duck the aggressor, starve the trump-hoarder's endgame,
// call the low bidder's bluff by bidding exactly.

import { CARD } from "./data.js";
import { cardStrength, handStrength, legalCards, rand } from "./engine.js";

// The rival's bid: honest keepers bid their hand, liars shade it, and the
// excited ones reach one trick too far. Storm pressure makes everyone brave.
export function rivalBid(run) {
  const d = run.duel;
  const r = d.rival;
  const expected = handStrength(d.rivalHand, d.trump);
  let bid = Math.round(expected);
  const shade = rand(run);
  if (shade > r.bidHonesty) {
    bid += r.aggression > 0.6 ? 1 : -1;      // braggarts up, schemers down
  }
  if (run.storm >= 4 && rand(run) < 0.4) bid += 1;
  return Math.max(0, Math.min(d.size, bid));
}

function value(run, id) {
  const c = CARD[id];
  let v = c.rank;
  if (c.suit === run.duel.trump) v += 14;
  if (c.kind === "memory") v += 6;
  if (c.kind === "court") v += 3;
  return v;
}

// Does the rival still need tricks to make its bid, or is it protecting one?
function trickNeed(run) {
  const d = run.duel;
  const remaining = d.rivalHand.length + (d.trick.rival ? 1 : 0);
  const needed = d.bidRival - d.tricksRival;
  return { needed, remaining, desperate: needed >= remaining, safe: needed <= 0 };
}

export function rivalPlay(run) {
  const d = run.duel;
  const r = d.rival;
  const legal = legalCards(run, "rival");
  const sorted = [...legal].sort((a, b) => value(run, a) - value(run, b));
  const need = trickNeed(run);
  const leading = !d.trick.player;
  const noise = () => (rand(run) - 0.5) * (1 - r.skill) * 10;

  // A keeper who will not burn memories simply never spends one cheaply.
  const spendable = sorted.filter((id) =>
    CARD[id].kind === "signal" || rand(run) < r.burnWilling || need.desperate);
  const pool = spendable.length ? spendable : sorted;

  if (leading) {
    // Aggressors lead strength, hoarders lead rubbish and keep trump back,
    // the honest lead middle cards and let the hand speak.
    const scored = pool.map((id) => {
      const c = CARD[id];
      let s = value(run, id) * (r.aggression - 0.35);
      if (c.suit === d.trump) s -= r.trumpHoard * 16;
      if (need.desperate) s += value(run, id) * 0.8;
      if (need.safe) s -= value(run, id) * 0.5;
      return { id, s: s + noise() };
    });
    scored.sort((a, b) => b.s - a.s);
    return scored[0].id;
  }

  // Following: work out which legal cards actually take the trick.
  const ledStrength = cardStrength(run, "player", d.trick.player);
  const winners = pool.filter((id) => {
    const wasTrump = d.trump;
    const probe = { ...d.trick, rival: id };
    const saved = d.trick;
    d.trick = probe;
    const s = cardStrength(run, "rival", id);
    d.trick = saved;
    void wasTrump;
    return s > ledStrength;
  });

  const wantsTrick = need.desperate
    || (!need.safe && rand(run) < 0.35 + r.aggression * 0.6)
    || (need.needed === 1 && d.rivalHand.length <= 2);

  if (wantsTrick && winners.length) {
    // Win as cheaply as personality allows; the proud win with flourish.
    const byCost = [...winners].sort((a, b) => value(run, a) - value(run, b));
    const flourish = rand(run) < r.aggression * 0.25;
    return flourish ? byCost[byCost.length - 1] : byCost[0];
  }
  // Duck: shed the least useful card, keeping trump and memories back.
  const byCost = [...pool].sort((a, b) => {
    const keep = (id) => value(run, id)
      + (CARD[id].suit === d.trump ? r.trumpHoard * 12 : 0);
    return keep(a) - keep(b);
  });
  return byCost[0];
}

// A one-line read of the rival's mood, shown under their portrait so their
// choices stay legible — criterion: an opponent you can read and counter.
export function rivalMood(run) {
  const d = run.duel;
  if (!d || d.bidRival === null) return "shuffling, watching you";
  const need = trickNeed(run);
  if (need.desperate) return "must win every trick left — expect trump";
  if (need.safe) return "bid already safe — ducking, shedding low cards";
  if (need.needed === 1) return "one trick from the bid — will fight for it";
  return d.rival.trumpHoard > 0.6
    ? "holding trump back for the endgame"
    : "hunting tricks while the lamp is lit";
}
