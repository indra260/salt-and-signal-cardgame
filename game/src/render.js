// render.js — every screen of Salt & Signal as HTML strings. The cover
// screenshot is the duel table itself: campaign map, relic shelf, both
// hands, bids, scores and meters all visible in one glance.

import { CARD, CATALOG, HARBOURS, LIGHTHOUSES, RELIC, RELICS, RIVALS, STORM_STEPS, SUITS } from "./data.js";
import { STAGES, currentStage, handSize, legalCards, trumpName } from "./engine.js";
import { rivalMood } from "./ai.js";

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function cardHtml(id, opts = {}) {
  const c = CARD[id];
  const suit = SUITS[c.suit];
  const classes = ["card", c.kind, opts.small ? "small" : "",
    opts.legal ? "legal" : "", opts.illegal ? "illegal" : "",
    opts.dealt ? "dealt" : "", opts.extra || ""].join(" ");
  const style = opts.delay ? ` style="animation-delay:${opts.delay}ms"` : "";
  const inner = `
    <span class="band" style="background:${suit.colour}"></span>
    <span class="rank">${esc(c.short)}</span>
    <span class="glyph">${suit.glyph}</span>
    ${opts.trump ? '<span class="trump-tag">TRUMP</span>' : ""}
    <span class="suit-name" style="color:${suit.deep}">${suit.name.toUpperCase()} ${suit.glyph}</span>
    <span class="card-name">${esc(c.name)}</span>
    ${c.text ? `<span class="card-text">${esc(c.text)}</span>`
             : `<span class="card-text">${esc(c.flavour)}</span>`}
    ${c.kind !== "signal" ? '<span class="burn">🔥 BURNS IF PLAYED</span>' : ""}`;
  if (opts.action) {
    return `<button class="${classes}"${style} data-action="${opts.action}"
      data-card="${id}" title="${esc(c.name)} — ${esc(c.text || c.flavour)}">${inner}</button>`;
  }
  return `<div class="${classes}"${style}>${inner}</div>`;
}

export function cardBackHtml(small) {
  return `<div class="card back ${small ? "small" : ""}">
    <span class="back-word">SALT &amp; SIGNAL</span></div>`;
}

function metersHtml(run) {
  const hullPips = "♥".repeat(Math.max(0, run.hull)) + "♡".repeat(Math.max(0, run.maxHull - run.hull));
  const litCount = run.lit.filter(Boolean).length;
  return `<div class="meters">
    <div class="meter oil"><b>◆ ${run.oil}</b><span>OIL</span></div>
    <div class="meter hull"><b class="pips">${hullPips}</b><span>HULL ${run.hull}/${run.maxHull}</span></div>
    <div class="meter storm"><b>${"≋".repeat(run.storm + 1)}</b><span>${esc(STORM_STEPS[run.storm]).toUpperCase()}</span></div>
    <div class="meter score"><b>▲ ${litCount}/5</b><span>LIGHTS LIT</span></div>
  </div>`;
}

export function topbarHtml(ui) {
  return `<header class="topbar">
    <div class="brand">SALT <span class="amp">&amp;</span> SIGNAL
      <small>KEEPERS OF THE NINTH LIGHT</small></div>
    ${ui.run ? metersHtml(ui.run) : ""}
    <button class="iconbtn" data-action="collection" title="Card collection (C)">▦ Collection</button>
    <button class="iconbtn" data-action="help" title="How to play (H)">? Rules</button>
    <button class="iconbtn" data-action="sound" title="Sound on/off">${ui.sound ? "♪ sound" : "♪ muted"}</button>
    <button class="iconbtn" data-action="motion" title="Reduce motion">${ui.reduced ? "◐ calm" : "◑ motion"}</button>
  </header>`;
}

function coastMapHtml(run) {
  let rivalSeen = 0;
  const rows = STAGES.map((stage, i) => {
    const state = i < run.stage ? "done" : i === run.stage ? "now" : "";
    if (stage.kind === "harbour") {
      return `<div class="node harbour ${state}"><span class="dot">⚓</span>
        <span><span class="who">Harbour</span><br>
        <span class="where">rest · trade · dive · mend</span></span></div>`;
    }
    const rival = RIVALS[stage.rival];
    const light = LIGHTHOUSES[rival.light];
    rivalSeen++;
    const isBoss = RIVALS.filter((r) => r.light === rival.light).at(-1).id === rival.id;
    return `<div class="node ${state}"><span class="dot">${isBoss ? "🗼" : rival.face}</span>
      <span><span class="who">${esc(rival.name)}</span><br>
      <span class="where">${esc(light.name)} · ${SUITS[light.suit].glyph} trump</span></span></div>`;
  }).join("");
  void rivalSeen;
  return `<h3>THE COAST — 5 LIGHTS, 9 KEEPERS</h3><div class="coast">${rows}</div>`;
}

function relicShelfHtml(run) {
  const owned = run.relics.map((id) =>
    `<span class="relic" title="${esc(RELIC[id].name)} — ${esc(RELIC[id].text)}">${RELIC[id].glyph}</span>`).join("");
  const empty = Array.from({ length: Math.max(0, 6 - run.relics.length) },
    () => '<span class="relic empty">·</span>').join("");
  const names = run.relics.length
    ? run.relics.map((id) => `<div class="hint"><b>${RELIC[id].glyph} ${esc(RELIC[id].name)}</b> — ${esc(RELIC[id].text)}</div>`).join("")
    : '<div class="hint">Win duels to claim relics from the 12 on this coast.</div>';
  return `<h3>RELIC SHELF — ${run.relics.length}/12</h3>
    <div class="relic-shelf">${owned}${empty}</div>${names}`;
}

export function railHtml(run) {
  const burned = run.burned.length
    ? run.burned.map((id) => `<span class="burned-tag">🔥 ${esc(CARD[id].name)}</span>`).join(" ")
    : '<span class="hint">No memories burned yet. Court and memory cards burn when played.</span>';
  return `<aside class="rail">
    ${coastMapHtml(run)}
    ${relicShelfHtml(run)}
    <h3>YOUR DECK — ${run.deck.length} CARDS</h3>
    <div class="hint">Hand of ${handSize(run)} each duel. Collection ${new Set([...run.deck, ...run.burned]).size}/54 signal cards found.</div>
    <h3>BURNED MEMORIES — ${run.burned.length}</h3><div>${burned}</div>
    <h3>KEEPER'S LOG</h3>
    <ul class="log">${run.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  </aside>`;
}

export function titleHtml(ui) {
  return `<main class="hero">
    <div class="beam"></div>
    <div class="lighthouse-art">🗼</div>
    <h1>SALT <span class="amp">&amp;</span> SIGNAL</h1>
    <div class="subtitle">KEEPERS OF THE NINTH LIGHT</div>
    <p class="pitch">You are the last keeper on a coast going dark. Win trick-taking
      duels against <b>nine rival keepers</b> to relight <b>five lighthouses</b> before the
      ninth storm — but every court and memory card you play <b>burns out of your deck
      forever</b>. Bid exactly, and the lamp burns brighter.</p>
    <div class="counts">
      <span class="count-chip"><b>54</b> signal cards</span>
      <span class="count-chip"><b>12</b> relics</span>
      <span class="count-chip"><b>9</b> rival keepers</span>
      <span class="count-chip"><b>5</b> lighthouses</span>
      <span class="count-chip"><b>3</b> suits ▲ ● ≈</span>
    </div>
    <div class="howto">
      <div><b>1 · BID</b>Call how many of the 7 tricks you will take. Exact bids score +6; misses cost 2 a trick.</div>
      <div><b>2 · PLAY</b>Follow the led suit if you can. Trump beats the led suit; the trick winner leads next.</div>
      <div><b>3 · BURN</b>Court and memory cards win tricks with rules they break — then they are gone from your deck.</div>
    </div>
    <button class="big-btn" data-action="start">⚓ LIGHT THE FIRST LAMP</button>
    <div class="seed-row"><label for="seed">Run seed</label>
      <input id="seed" type="number" value="${ui.seed}" min="1" max="999999">
      <span>same seed, same coast — race a friend</span>
      ${ui.saved ? '<button class="iconbtn" data-action="resume">Resume saved run</button>' : ""}
    </div>
  </main>`;
}

function rivalHandHtml(run) {
  const d = run.duel;
  if (d.revealed) {
    return `<div class="hand">${d.rivalHand.map((id) =>
      cardHtml(id, { small: true, trump: CARD[id].suit === d.trump })).join("")}</div>`;
  }
  return `<div class="hand">${d.rivalHand.map(() => cardBackHtml(true)).join("")}</div>`;
}

function portraitHtml(run, who) {
  const d = run.duel;
  if (who === "rival") {
    const bid = d.bidRival === null ? "bidding…"
      : (run.relics.includes("storm-glass") || run.phase !== "bid")
        ? `bid <b>${d.bidRival}</b> tricks` : "bid sealed 🔒";
    return `<div class="portrait">
      <div class="face">${d.rival.face}</div>
      <div class="name">${esc(d.rival.name)}</div>
      <div class="tell">${esc(d.rival.tell)}</div>
      <div class="mood">${esc(rivalMood(run))}</div>
      <span class="bid-chip">${bid} · tricks <b>${d.tricksRival}</b></span></div>`;
  }
  return `<div class="portrait">
    <div class="face">🧑‍✈️</div>
    <div class="name">You, the Keeper</div>
    <div class="tell">Deck ${run.deck.length} cards · ${run.burned.length} memories burned · ${run.relics.length} relics</div>
    <div class="mood">${d.shield ? "🛡 a forgiven miss is banked" : "the lamp is yours to keep"}</div>
    <span class="bid-chip">${d.bidPlayer === null ? "not bid yet" : `bid <b>${d.bidPlayer}</b> tricks`} · tricks <b>${d.tricksPlayer}</b></span></div>`;
}

export function duelHtml(ui) {
  const run = ui.run;
  const d = run.duel;
  const legal = run.phase === "play" && !d.trick.player && !ui.busy
    ? new Set(legalCards(run, "player")) : new Set();
  const myHand = d.playerHand.map((id, i) => cardHtml(id, {
    legal: legal.has(id), illegal: run.phase === "play" && !legal.has(id) && !d.trick.player,
    trump: CARD[id].suit === d.trump, dealt: ui.justDealt, delay: i * 55,
    action: legal.has(id) ? "play" : null,
  })).join("");
  const slot = (id, label) => `<div class="trick-slot">
    <div class="slot-label">${label}</div>
    ${id ? cardHtml(id, { trump: CARD[id].suit === d.trump }) : '<div class="empty-slot">·</div>'}
  </div>`;
  const bidPanel = run.phase === "bid" ? `<div class="bid-panel">
      <h2>How many tricks will you take?</h2>
      <p>${esc(d.rival.taunt)} Trump is <b>${trumpName(d.trump)}</b> at
      ${esc(LIGHTHOUSES[d.rival.light].name)}. Exact bid +6 · each miss −2 ·
      trick +2 · trump trick +1. Your hand whispers about
      <b>${ui.handHint}</b> tricks.</p>
      <div class="bid-row">${Array.from({ length: d.size + 1 }, (_, n) =>
        `<button class="bid-btn ${ui.bidChoice === n ? "chosen" : ""}"
          data-action="bid" data-bid="${n}">${n}</button>`).join("")}</div>
      <button class="big-btn" data-action="confirm-bid">CALL ${ui.bidChoice} TRICK${ui.bidChoice === 1 ? "" : "S"}</button>
    </div>` : "";
  return `<div class="table-wrap ${ui.shake ? "shake" : ""}">
    <div class="rival-row">${portraitHtml(run, "rival")}${rivalHandHtml(run)}</div>
    <div class="trump-banner">🗼 ${esc(LIGHTHOUSES[d.rival.light].name)} — trump <b>${trumpName(d.trump)}</b>
      ${d.nextTrump ? `· next trick ${trumpName(d.nextTrump)}` : ""}</div>
    <div class="trick-zone">
      ${slot(d.trick.rival, esc(d.rival.name).toUpperCase())}
      <div class="vs-badge">TRICKS<b>${d.tricksPlayer} – ${d.tricksRival}</b>
        ${run.phase === "play"
          ? `points ${d.tricksPlayer * 2 + d.trumpTricksPlayer} – ${d.tricksRival * 2 + d.trumpTricksRival}<br>exact bid +6 at the end`
          : "bid to begin"}</div>
      ${slot(d.trick.player, "YOU")}
    </div>
    <div class="message">${esc(ui.message || d.message)}</div>
    ${bidPanel}
    <div class="player-row">${portraitHtml(run, "player")}
      <div class="hand" style="flex:1">${myHand}</div></div>
    <div class="score-strip"><span>Keys <b>1–${d.playerHand.length}</b> play a card</span>
      <span><b>C</b> collection</span><span><b>H</b> rules</span></div>
  </div>`;
}

export function mapHtml(ui) {
  const run = ui.run;
  const stage = currentStage(run);
  const next = !stage ? "The coast road ends."
    : stage.kind === "harbour" ? "A harbour: rest, trade, dive, or mend the lamp."
    : `${RIVALS[stage.rival].name} waits at ${LIGHTHOUSES[RIVALS[stage.rival].light].name}. ${RIVALS[stage.rival].taunt}`;
  const lights = LIGHTHOUSES.map((l, i) =>
    `<span class="count-chip">${run.lit[i] ? "🗼" : "🌑"} <b>${esc(l.name)}</b> ${SUITS[l.suit].glyph}</span>`).join("");
  return `<div class="table-wrap">
    <h2 class="screen-title">The coast ahead</h2>
    <p class="screen-sub">${esc(next)}</p>
    <div class="counts" style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap">${lights}</div>
    <div class="howto" style="margin:22px auto 0">
      <div><b>Storm</b>${esc(STORM_STEPS[run.storm])} — each duel lets it climb; at its height it tears 1 hull a duel.</div>
      <div><b>Deck</b>${run.deck.length} cards, ${run.burned.length} burned. Draft after every duel; relics bend the rules.</div>
      <div><b>Goal</b>Beat the Ninth Keeper at the last light. Lose all ${run.maxHull} hull and the coast goes dark.</div>
    </div>
    <div style="text-align:center"><button class="big-btn" data-action="enter">
      ${stage && stage.kind === "harbour" ? "⚓ MAKE HARBOUR" : "🗼 FACE THE KEEPER"}</button></div>
  </div>`;
}

export function rewardHtml(ui) {
  const run = ui.run;
  const d = run.duel;
  const r = d.result;
  const options = run.reward.options.map((opt, i) => {
    if (opt.kind === "card") {
      return `<button class="choice" data-action="reward" data-index="${i}">
        ${cardHtml(opt.id, { trump: false })}
        <h3>Draft this card</h3><p>${esc(CARD[opt.id].text || CARD[opt.id].flavour)}</p></button>`;
    }
    if (opt.kind === "relic") {
      const relic = RELIC[opt.id];
      return `<button class="choice" data-action="reward" data-index="${i}">
        <div class="glyph">${relic.glyph}</div><h3>${esc(relic.name)}</h3>
        <p>${esc(relic.text)}</p></button>`;
    }
    return `<button class="choice" data-action="reward" data-index="${i}">
      <div class="glyph">🛢</div><h3>${opt.amount} oil</h3>
      <p>Sealed tins, enough to trade at the next harbour.</p></button>`;
  }).join("");
  return `<div class="table-wrap">
    <h2 class="screen-title">${r.won ? "🗼 The lamp holds!" : "🌑 The light dims…"}</h2>
    <p class="screen-sub">${esc(d.rival.name)} ${r.won ? "yields" : "keeps the light"} —
      score ${r.mine} to ${r.theirs}, tricks ${d.tricksPlayer}–${d.tricksRival},
      bid ${d.bidPlayer}${r.exact ? " — called exactly! +6" : ""}.
      ${d.burnedThisDuel.length ? `Burned: ${d.burnedThisDuel.map((id) => esc(CARD[id].name)).join(", ")}.` : "No memories burned."}</p>
    <div class="choice-grid">${options}</div>
    <p class="screen-sub">Choose one. The storm does not wait.</p>
  </div>`;
}

export function harbourHtml(ui) {
  const run = ui.run;
  const options = HARBOURS.map((h) => {
    const blocked = h.id === "trade" && run.oil < 6;
    return `<button class="choice" data-action="harbour" data-id="${h.id}" ${blocked ? "disabled style='opacity:.45'" : ""}>
      <div class="glyph">${h.glyph}</div><h3>${esc(h.name)}</h3><p>${esc(h.text)}</p>
      ${blocked ? `<p>Needs 6 oil — you hold ${run.oil}.</p>` : ""}</button>`;
  }).join("");
  return `<div class="table-wrap">
    <h2 class="screen-title">⚓ Harbour</h2>
    <p class="screen-sub">Oil ${run.oil} · hull ${run.hull}/${run.maxHull} · storm: ${esc(STORM_STEPS[run.storm])}.
      One choice, then the coast again.</p>
    <div class="choice-grid">${options}</div>
  </div>`;
}

export function endHtml(ui) {
  const run = ui.run;
  const won = run.over.won;
  const burned = run.burned.length
    ? run.burned.map((id) => `<span class="burned-tag">🔥 ${esc(CARD[id].name)}</span>`).join("")
    : '<span class="burned-tag">no memories burned — a keeper of everything</span>';
  return `<main class="hero">
    <div class="beam"></div>
    <div class="lighthouse-art">${won ? "🗼✨" : "🌑🌊"}</div>
    <h1 style="font-size:52px">${won ? "THE NINTH LIGHT BURNS" : "THE COAST GOES DARK"}</h1>
    <div class="subtitle">${won ? "VICTORY — THE STORM TURNS AWAY" : "DEFEAT — THE STORM REMEMBERS"}</div>
    <p class="pitch">${esc(run.over.why)} You lit ${run.lit.filter(Boolean).length} of 5 lighthouses,
      won ${run.duelsWon} of ${run.duelsPlayed} duels, took ${run.tricksWon} tricks and
      called ${run.exactBids} bids exactly.</p>
    <div class="end-stats">
      <span class="count-chip"><b>${run.lit.filter(Boolean).length}/5</b> lights lit</span>
      <span class="count-chip"><b>${run.duelsWon}/${run.duelsPlayed}</b> duels won</span>
      <span class="count-chip"><b>${run.tricksWon}</b> tricks taken</span>
      <span class="count-chip"><b>${run.exactBids}</b> exact bids</span>
      <span class="count-chip"><b>${run.relics.length}/12</b> relics</span>
      <span class="count-chip"><b>${run.burned.length}</b> memories burned</span>
    </div>
    <div class="burned-row">${burned}</div>
    <div>
      <button class="big-btn" data-action="again">⚓ KEEP THE LIGHT AGAIN</button>
      <button class="big-btn ghost" data-action="title">Title screen</button>
    </div>
    <p class="screen-sub">Seed ${run.seed} — share it and race the same coast.</p>
  </main>`;
}

export function collectionHtml(ui) {
  const run = ui.run;
  const owned = new Set(run ? run.deck : []);
  const burned = new Set(run ? run.burned : []);
  const cells = CATALOG.map((c) => {
    const state = burned.has(c.id) ? "burned-card" : owned.has(c.id) ? "" : "missing";
    return cardHtml(c.id, { extra: state });
  }).join("");
  const relics = RELICS.map((r) =>
    `<span class="relic ${run && run.relics.includes(r.id) ? "" : "empty"}"
      title="${esc(r.name)} — ${esc(r.text)}">${r.glyph}</span>`).join("");
  return `<div class="overlay"><div class="sheet">
    <div class="close-row"><h2>🂡 The 54 signal cards</h2>
      <button class="iconbtn" data-action="close-overlay">✕ Close</button></div>
    <p class="hint" style="color:var(--salt-dim)">Bright cards are in your deck, embered cards are
      burned memories, dark cards still wait on the coast. 39 suit signals (3 suits × 13 ranks)
      and 15 memory cards that break one rule, then burn.</p>
    <div class="collection">${cells}</div>
    <h2 style="margin-top:20px">Relics — ${run ? run.relics.length : 0}/12</h2>
    <div class="relic-shelf" style="margin-top:10px">${relics}</div>
  </div></div>`;
}

export function helpHtml() {
  return `<div class="overlay"><div class="sheet">
    <div class="close-row"><h2>? How to keep the light</h2>
      <button class="iconbtn" data-action="close-overlay">✕ Close</button></div>
    <div class="help-cols">
      <p><b>The run.</b> Nine rival keepers guard five lighthouses. Beat the Ninth Keeper
        to win; lose all hull and the coast goes dark. Harbours between lights let you
        rest, trade oil for relics, dive wrecks, or mend the lamp.</p>
      <p><b>The bid.</b> Each duel you are dealt 7 cards and call how many tricks you will
        take. Exact bid +6, each trick of miss −2, each trick won +2, trump tricks +1 more.
        Outscore the rival to take the duel.</p>
      <p><b>Tricks.</b> The leader plays any card; the other must follow that suit if able.
        Trump (the lighthouse suit ▲ ● ≈) beats the led suit. Highest card of the winning
        suit takes the trick and leads the next.</p>
      <p><b>Burning.</b> Court cards (JD, DC, MS) and the 15 memory cards burn out of your
        deck forever when played. Memory cards break a rule once — surge, shield, reveal,
        change trump — so spend them like the memories they are.</p>
      <p><b>Reading rivals.</b> Every keeper's tell is printed beside their portrait and
        their mood updates as the duel turns. Aggressors slam high cards, hoarders flood
        the endgame with trump, liars shade their bids.</p>
      <p><b>Keys.</b> 1–8 play a card, ←/→ adjust the bid, Enter confirms, C collection,
        H rules, Esc closes panels. Seed on the title screen makes the same coast again.</p>
    </div>
  </div></div>`;
}

export function appHtml(ui) {
  let body;
  if (ui.screen === "title" || !ui.run) body = titleHtml(ui);
  else if (ui.run.phase === "won" || ui.run.phase === "lost") body = endHtml(ui);
  else {
    const main = ui.run.phase === "map" ? mapHtml(ui)
      : ui.run.phase === "reward" ? rewardHtml(ui)
      : ui.run.phase === "harbour" ? harbourHtml(ui)
      : duelHtml(ui);
    body = `<div class="stage">${railHtml(ui.run)}${main}</div>`;
  }
  const overlay = ui.overlay === "collection" ? collectionHtml(ui)
    : ui.overlay === "help" ? helpHtml() : "";
  return `${topbarHtml(ui)}${body}${overlay}`;
}
