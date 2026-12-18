# Salt & Signal — Keepers of the Ninth Light

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/indra260/salt-and-signal-cardgame/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/indra260/salt-and-signal-cardgame/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

**A roguelike trick-taking deckbuilder with 54 signal cards, 12 relics,
9 rival keepers, 5 lighthouses and a storm that remembers every card you burn.**

You are the last keeper on a coast going dark. Win trick-taking duels against
nine rival keepers to relight five lighthouses before the ninth storm — but
every court and memory card you play burns out of your deck forever.

## How it plays

- **Bid** how many of the 7 tricks you will take. Exact bids score +6, each
  trick of miss costs 2, each trick won scores +2, trump tricks +1 more.
- **Play** tricks in three suits — Flares ▲, Bells ●, Tides ≈. Follow the led
  suit if you can; the lighthouse suit is trump; the trick winner leads next.
- **Burn** court and memory cards to win tricks with rules they break once:
  surge, shield a missed bid, reveal the rival's hand, change trump, salvage
  a burned memory. Then they are gone from your deck for the rest of the run.
- **Draft** a card, a relic, or oil after every duel; make harbour between
  lights to rest, trade, dive a wreck, or mend the lamp.
- **Read the rivals**: Mara bids honestly, Sister Vex hoards trump, Captain
  Rue burns memories early, Mother Fog floods the endgame, and the Ninth
  Keeper adapts. Every tell and mood is printed on the table.

54 signal cards (39 suit cards, 3 × 13 ranks, plus 15 memory cards),
12 relics, 9 rival keepers, 5 lighthouses, deterministic run seeds,
synthesized sound, keyboard play (1–8, arrows, Enter, C, H), and a saved run.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

The game is static files under `game/` and plays offline with no network
request. `main.ts` hands the entry in: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
make.fun library.

## Layout

- `game/src/data.js` — the 54 cards, 12 relics, 9 rivals, 5 lighthouses
- `game/src/engine.js` — pure deterministic rules (seeded runs, duels, burning)
- `game/src/ai.js` — rival personalities: bidding, trick play, readable moods
- `game/src/render.js` — every screen: title, duel table, map, reward, end
- `game/src/main.js` — controller, input, sound, saves, screenshot states
- `game/style.css` — ink-navy sea, salt-white cards, flare/tide/brass suits

MIT licensed. Built for the make.fun best card game bounty:
https://make.fun/c/best-card-game-20261218-0000
