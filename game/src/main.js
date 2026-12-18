// main.js — controller: input, rival turn timing, synthesized sound, saved
// runs, and the staged states the screenshots are taken from (?shot=...).

import { CARD } from "./data.js";
import {
  createRun, currentStage, enterStage, handStrength, legalCards, playCard,
  setBid, takeHarbour, takeReward,
} from "./engine.js";
import { rivalBid, rivalPlay } from "./ai.js";
import { appHtml } from "./render.js";

const params = new URLSearchParams(location.search);
const ui = {
  run: null, screen: "title", overlay: null, bidChoice: 3, handHint: 3,
  message: "", busy: false, justDealt: false, shake: false,
  sound: true, reduced: false,
  seed: Number(params.get("seed")) || (1 + Math.floor(Math.random() * 99999)),
  saved: false,
};
let audio = null;

function draw() {
  document.getElementById("app").innerHTML = appHtml(ui);
  document.body.classList.toggle("reduced", ui.reduced);
}

function beep(freq, dur = 0.09, type = "sine", gain = 0.05) {
  if (!ui.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; silence is fine */ }
}
const sfx = {
  deal: () => [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.07), i * 55)),
  play: () => beep(392, 0.08, "triangle"),
  rival: () => beep(262, 0.1, "triangle"),
  win: () => [659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 90)),
  lose: () => [330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.16, "sawtooth", 0.03), i * 110)),
  burn: () => beep(140, 0.28, "sawtooth", 0.035),
  coin: () => beep(1180, 0.09, "square", 0.025),
};

function floater(text, colour) {
  if (ui.reduced) return;
  const el = document.createElement("div");
  el.className = "floater";
  el.textContent = text;
  if (colour) el.style.color = colour;
  el.style.left = `${44 + Math.random() * 12}%`;
  el.style.top = "38%";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function save() {
  try {
    if (ui.run && !ui.run.over) localStorage.setItem("salt-signal-run", JSON.stringify(ui.run));
    else localStorage.removeItem("salt-signal-run");
  } catch { /* private mode: the run simply is not saved */ }
}
function loadSaved() {
  try {
    const raw = localStorage.getItem("salt-signal-run");
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function startRun(seed) {
  ui.run = createRun(seed);
  ui.screen = "run";
  ui.overlay = null;
  ui.message = "";
  enterStage(ui.run);
  afterEnter();
}

function afterEnter() {
  const run = ui.run;
  ui.justDealt = run.phase === "bid";
  if (run.phase === "bid") {
    run.duel.bidRival = rivalBid(run);
    ui.handHint = Math.max(0, Math.min(run.duel.size,
      Math.round(handStrength(run.duel.playerHand, run.duel.trump))));
    ui.bidChoice = ui.handHint;
    sfx.deal();
  }
  ui.message = "";
  save();
  draw();
  ui.justDealt = false;
}

function rivalTurn() {
  const run = ui.run;
  if (!run || run.phase !== "play" || run.over) return;
  const d = run.duel;
  if (d.trick.rival || d.rivalHand.length === 0) return;
  ui.busy = true;
  draw();
  setTimeout(() => {
    ui.busy = false;
    const id = rivalPlay(run);
    const result = playCard(run, "rival", id);
    sfx.rival();
    ui.message = d.message;
    if (result === "trick" || result === "duel") trickSettled(result);
    else draw();
    save();
  }, ui.reduced ? 60 : 620);
}

function trickSettled(result) {
  const run = ui.run;
  const d = run.duel;
  if (d.lastWinner === "player") { sfx.win(); floater("TRICK WON +2"); }
  else { sfx.lose(); ui.shake = !ui.reduced; floater("trick lost", "#e4572e"); }
  if (d.burnedThisDuel.length) sfx.burn();
  draw();
  ui.shake = false;
  if (result === "duel") {
    if (run.over) sfx[run.over.won ? "win" : "lose"]();
    save();
    setTimeout(draw, ui.reduced ? 60 : 900);
    return;
  }
  if (d.leader === "rival") setTimeout(rivalTurn, ui.reduced ? 60 : 780);
}

function playerPlay(id) {
  const run = ui.run;
  if (!run || run.phase !== "play" || ui.busy) return;
  if (!legalCards(run, "player").includes(id)) return;
  const wasBurn = CARD[id].kind !== "signal";
  const result = playCard(run, "player", id);
  sfx.play();
  if (wasBurn) floater(`🔥 ${CARD[id].name} burns`, "#ffb59d");
  ui.message = run.duel.message;
  if (result === "played") { draw(); setTimeout(rivalTurn, ui.reduced ? 60 : 420); }
  else trickSettled(result);
  save();
}

const actions = {
  start() {
    const input = document.getElementById("seed");
    const seed = Math.max(1, Math.min(999999, Number(input && input.value) || ui.seed));
    ui.seed = seed;
    startRun(seed);
  },
  resume() {
    const saved = loadSaved();
    if (saved) { ui.run = saved; ui.screen = "run"; ui.seed = saved.seed; draw(); }
  },
  again() { startRun(1 + Math.floor(Math.random() * 99999)); },
  title() { ui.screen = "title"; ui.run = null; ui.saved = !!loadSaved(); draw(); },
  enter() { enterStage(ui.run); afterEnter(); },
  bid(el) { ui.bidChoice = Number(el.dataset.bid); beep(660, 0.05); draw(); },
  "confirm-bid"() {
    setBid(ui.run, ui.bidChoice);
    ui.message = ui.run.duel.message;
    sfx.coin();
    draw();
    if (ui.run.duel.leader === "rival") setTimeout(rivalTurn, ui.reduced ? 60 : 650);
    save();
  },
  play(el) { playerPlay(el.dataset.card); },
  reward(el) { takeReward(ui.run, Number(el.dataset.index)); sfx.coin(); afterStage(); },
  harbour(el) {
    if (takeHarbour(ui.run, el.dataset.id) === false) {
      ui.message = "The salt widow shakes her head: 6 oil, keeper.";
      draw();
      return;
    }
    sfx.coin();
    afterStage();
  },
  collection() { ui.overlay = "collection"; draw(); },
  help() { ui.overlay = "help"; draw(); },
  "close-overlay"() { ui.overlay = null; draw(); },
  sound() { ui.sound = !ui.sound; draw(); },
  motion() { ui.reduced = !ui.reduced; draw(); },
};

function afterStage() {
  const run = ui.run;
  if (run.over || run.phase === "won" || run.phase === "lost") { save(); draw(); return; }
  if (run.phase === "map") {
    const stage = currentStage(run);
    if (stage && stage.kind === "harbour") { enterStage(run); }
  }
  afterEnter();
}

document.getElementById("app").addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { ui.overlay = null; draw(); return; }
  if (event.key.toLowerCase() === "c") { ui.overlay = "collection"; draw(); return; }
  if (event.key.toLowerCase() === "h") { ui.overlay = "help"; draw(); return; }
  const run = ui.run;
  if (!run || ui.overlay) return;
  if (run.phase === "bid") {
    if (event.key === "ArrowLeft") ui.bidChoice = Math.max(0, ui.bidChoice - 1);
    if (event.key === "ArrowRight") ui.bidChoice = Math.min(run.duel.size, ui.bidChoice + 1);
    if (event.key === "Enter") { actions["confirm-bid"](); return; }
    draw();
  }
  if (run.phase === "play" && /^[1-8]$/.test(event.key)) {
    const legal = legalCards(run, "player");
    const id = run.duel.playerHand[Number(event.key) - 1];
    if (id && legal.includes(id)) playerPlay(id);
  }
});

// --- staged states for screenshots: real renders of this game's own code ---
function stageCover() {
  const run = createRun(ui.seed);
  run.stage = 8;                       // Captain Rue at Rue's Anchorage
  run.lit = [true, true, true, false, false];
  run.relics = ["storm-glass", "flare-pouch", "keepers-log", "iron-hull"];
  run.oil = 19; run.hull = 6; run.storm = 3;
  run.duelsWon = 4; run.duelsPlayed = 5; run.tricksWon = 21; run.exactBids = 3;
  run.deck.push("flare-13", "bell-11", "mem-widows-lamp", "tide-13");
  run.burned = ["mem-first-kiss", "flare-12"];
  run.log = [
    "Duel 6: Captain Rue at Rue's Anchorage.",
    "The Gull Twins yield, 15 to 9. The lamp holds.",
    "Relic claimed: Keeper's Logbook.",
    "The sea gives back Letter at Low Tide.",
  ];
  enterStage(run);
  const d = run.duel;
  d.bidRival = 4;
  setBid(run, 4);
  d.tricksPlayer = 2; d.tricksRival = 1; d.trumpTricksPlayer = 1;
  d.playerHand = ["flare-13", "tide-10", "bell-9", "mem-widows-lamp", "tide-7", "flare-5"];
  d.rivalHand = ["tide-12", "bell-13", "flare-8", "tide-4", "bell-6"];
  d.leader = "rival";
  playCard(run, "rival", "tide-12");
  d.message = "Rue burns a memory to lead the Drowned Captain of Tides. Follow suit — or trump her.";
  ui.run = run; ui.screen = "run"; ui.message = d.message;
}

function stageEnd(won) {
  const run = createRun(ui.seed);
  run.lit = won ? [true, true, true, true, true] : [true, true, false, false, false];
  run.relics = ["storm-glass", "flare-pouch", "keepers-log", "iron-hull", "oil-can", "widows-shawl"];
  run.duelsWon = won ? 7 : 3; run.duelsPlayed = won ? 9 : 6;
  run.hull = won ? 5 : 0; run.oil = won ? 23 : 4; run.storm = won ? 5 : 6;
  run.tricksWon = won ? 41 : 19; run.exactBids = won ? 5 : 2;
  run.burned = ["mem-first-kiss", "flare-12", "mem-wedding-bell", "tide-11", "mem-anchor-oath"];
  run.phase = won ? "won" : "lost";
  run.over = {
    won,
    why: won ? "The Ninth Light burns. The storm turns away."
             : "The hull gave out under the ninth storm.",
  };
  ui.run = run; ui.screen = "run";
}

const shot = params.get("shot");
if (shot === "cover") stageCover();
else if (shot === "win") stageEnd(true);
else if (shot === "loss") stageEnd(false);
else if (shot === "title") { ui.screen = "title"; }
else ui.saved = !!loadSaved();
draw();
