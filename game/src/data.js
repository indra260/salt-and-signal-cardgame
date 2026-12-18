// data.js — every named thing in Salt & Signal: the 54 signal cards, 12 relics,
// 9 rival keepers, 5 lighthouses and the harbour events between them.
// Counts in the title are counted from these tables, never typed by hand twice.

export const SUITS = {
  flare: { id: "flare", name: "Flare", glyph: "▲", colour: "#f5a623", deep: "#8a4b08",
           word: "the light you throw" },
  bell:  { id: "bell",  name: "Bell",  glyph: "●", colour: "#d8b45a", deep: "#7a5c14",
           word: "the sound that carries" },
  tide:  { id: "tide",  name: "Tide",  glyph: "≈", colour: "#2ec4b6", deep: "#0d5c55",
           word: "the water that decides" },
};
export const SUIT_IDS = Object.keys(SUITS);

// Ranks 1..13 in each suit. Court ranks (11-13) are memories: playing one
// burns it out of your deck for the rest of the run.
export const RANK_NAMES = [
  "", "Spark", "Pair of Gulls", "Third Watch", "Four Knots", "Low Water",
  "Six Bells", "Half Tide", "Eight Lanterns", "Ninth Wave", "Full Beam",
  "Keeper's Daughter", "The Drowned Captain", "Mother of Storms",
];
export const RANK_SHORT = ["", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "JD", "DC", "MS"];

function suitCards() {
  const out = [];
  for (const suit of SUIT_IDS) {
    for (let rank = 1; rank <= 13; rank++) {
      out.push({
        id: `${suit}-${rank}`, suit, rank, kind: rank >= 11 ? "court" : "signal",
        name: `${RANK_NAMES[rank]} of ${SUITS[suit].name}s`,
        short: RANK_SHORT[rank], effect: null,
        flavour: rank >= 11 ? "A face you knew. Play her and she is gone."
                            : SUITS[suit].word + ".",
      });
    }
  }
  return out;
}

// The 15 memory cards: a suit and a rank like any signal, plus one rule they
// break exactly once — then they burn, like every memory you spend.
export const MEMORY_CARDS = [
  { id: "mem-first-kiss", suit: "flare", rank: 6, effect: "surge", name: "First Kiss on the Gallery",
    text: "+4 strength this trick.", flavour: "Salt, kerosene, somebody laughing." },
  { id: "mem-wedding-bell", suit: "bell", rank: 7, effect: "shield", name: "The Wedding Bell",
    text: "Forgive one missed bid this duel.", flavour: "It rang through fog for an hour." },
  { id: "mem-low-tide-letter", suit: "tide", rank: 5, effect: "reveal", name: "Letter at Low Tide",
    text: "See the rival's hand for this duel.", flavour: "The ink ran, but the handwriting held." },
  { id: "mem-last-oil", suit: "flare", rank: 4, effect: "oil", name: "The Last Tin of Oil",
    text: "Gain 5 oil at once.", flavour: "You swore you would never open it." },
  { id: "mem-mothers-song", suit: "bell", rank: 8, effect: "calm", name: "Mother's Harbour Song",
    text: "The storm falls back 1 step.", flavour: "Every keeper hums it wrong, the same way." },
  { id: "mem-anchor-oath", suit: "tide", rank: 9, effect: "anchor", name: "The Anchor Oath",
    text: "Trump cannot beat this card.", flavour: "Spoken once, in weather like this." },
  { id: "mem-echo", suit: "bell", rank: 6, effect: "echo", name: "Echo off the Cliff",
    text: "Strength becomes the led card +2.", flavour: "The cliff always answers louder." },
  { id: "mem-salvage", suit: "tide", rank: 7, effect: "salvage", name: "What the Sea Gave Back",
    text: "Return one burned card to your deck.", flavour: "A boot, a ring, a name you can say again." },
  { id: "mem-signal-fire", suit: "flare", rank: 9, effect: "trump", name: "Signal Fire on the Headland",
    text: "Next trick, Flares are trump.", flavour: "Three fires meant: come home." },
  { id: "mem-fog-bell", suit: "bell", rank: 9, effect: "trump", name: "The Fog Bell Tolls Twice",
    text: "Next trick, Bells are trump.", flavour: "Twice meant: stay away from the rocks." },
  { id: "mem-spring-tide", suit: "tide", rank: 10, effect: "trump", name: "Spring Tide, No Moon",
    text: "Next trick, Tides are trump.", flavour: "The harbour emptied like a held breath." },
  { id: "mem-brothers-laugh", suit: "flare", rank: 8, effect: "drain", name: "Your Brother's Laugh",
    text: "The rival's score falls by 3.", flavour: "He could out-laugh any weather." },
  { id: "mem-widows-lamp", suit: "flare", rank: 10, effect: "surge", name: "The Widow's Lamp",
    text: "+4 strength this trick.", flavour: "Lit every night for forty years." },
  { id: "mem-quiet-watch", suit: "bell", rank: 5, effect: "shield", name: "The Quiet Watch",
    text: "Forgive one missed bid this duel.", flavour: "Nothing happened. That was the miracle." },
  { id: "mem-ninth-light", suit: "tide", rank: 12, effect: "surge", name: "Keeper of the Ninth Light",
    text: "+4 strength this trick.", flavour: "There were only ever eight. You counted again." },
].map((c) => ({ ...c, kind: "memory", short: RANK_SHORT[c.rank] }));

export const CATALOG = [...suitCards(), ...MEMORY_CARDS]; // 39 + 15 = 54
export const CARD = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

// The deck every run starts with: 18 signals and 3 memories you chose to keep.
export const STARTER_DECK = [
  ...SUIT_IDS.flatMap((s) => [3, 5, 7, 9, 10, 12].map((r) => `${s}-${r}`)),
  "mem-first-kiss", "mem-low-tide-letter", "mem-last-oil",
];

export const RELICS = [
  { id: "brass-key", glyph: "⚿", name: "Brass Gallery Key", text: "Court cards you play burn only half the time." },
  { id: "oil-can", glyph: "⛽", name: "Dented Oil Can", text: "+2 oil after every duel you win." },
  { id: "storm-glass", glyph: "◍", name: "Storm Glass", text: "See the rival's bid before you bid." },
  { id: "second-bell", glyph: "♩", name: "The Second Bell", text: "Bells you play count +1 strength." },
  { id: "flare-pouch", glyph: "✦", name: "Flare Pouch", text: "Flares you play count +1 strength." },
  { id: "tide-table", glyph: "≋", name: "Tide Table, 1897", text: "Tides you play count +1 strength." },
  { id: "iron-hull", glyph: "⚓", name: "Iron Hull Plate", text: "Lose 1 less hull when a duel is lost." },
  { id: "keepers-log", glyph: "✎", name: "Keeper's Logbook", text: "Exact bids score +3 more." },
  { id: "gull-feather", glyph: "🪶", name: "White Gull Feather", text: "Draw a hand of 8 cards instead of 7." },
  { id: "salt-cellar", glyph: "✧", name: "Salt Cellar", text: "The storm advances half as fast." },
  { id: "widows-shawl", glyph: "❀", name: "Widow's Shawl", text: "The first memory you burn each duel returns." },
  { id: "ninth-lens", glyph: "◎", name: "The Ninth Lens", text: "Trump tricks you win score +1 more." },
];
export const RELIC = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// Nine rival keepers. Personality drives the AI: how honestly it bids, how
// hard it fights for a trick, how jealously it hoards trump, and whether it
// will burn a memory to win. The tell is printed on the table — read it.
export const RIVALS = [
  { id: "mara", name: "Mara of the Shallows", face: "♀", light: 0, skill: 0.25,
    aggression: 0.3, bidHonesty: 0.9, trumpHoard: 0.2, burnWilling: 0.2,
    tell: "Mara leads her lowest card and bids exactly what she holds.",
    taunt: "“Mind the shallows, keeper. They mind you.”" },
  { id: "tobin", name: "Tobin, Twice Drowned", face: "♂", light: 1, skill: 0.35,
    aggression: 0.8, bidHonesty: 0.5, trumpHoard: 0.1, burnWilling: 0.7,
    tell: "Tobin slams his highest card first and overbids when excited.",
    taunt: "“Drowned twice. The third time I charge rent.”" },
  { id: "sister-vex", name: "Sister Vex", face: "✠", light: 1, skill: 0.45,
    aggression: 0.45, bidHonesty: 0.2, trumpHoard: 0.6, burnWilling: 0.3,
    tell: "Sister Vex bids low, hoards trump, and strikes on the last tricks.",
    taunt: "“Confess your bid. I shall absolve the difference.”" },
  { id: "old-harrow", name: "Old Harrow", face: "⚒", light: 2, skill: 0.5,
    aggression: 0.5, bidHonesty: 1.0, trumpHoard: 0.5, burnWilling: 0.1,
    tell: "Old Harrow never burns a memory and never bluffs a bid.",
    taunt: "“Forty years I kept this light. Earn it.”" },
  { id: "the-twins", name: "The Gull Twins", face: "⚥", light: 2, skill: 0.55,
    aggression: 0.65, bidHonesty: 0.4, trumpHoard: 0.3, burnWilling: 0.5,
    tell: "The Twins mirror your suit and bid one more than they should.",
    taunt: "“We finish each other's—” “—tricks.”" },
  { id: "captain-rue", name: "Captain Rue", face: "☠", light: 3, skill: 0.65,
    aggression: 0.9, bidHonesty: 0.6, trumpHoard: 0.15, burnWilling: 0.9,
    tell: "Rue burns memories freely to take tricks early and break your bid.",
    taunt: "“Your light or your memories, keeper. Choose.”" },
  { id: "mother-fog", name: "Mother Fog", face: "☁", light: 3, skill: 0.7,
    aggression: 0.35, bidHonesty: 0.3, trumpHoard: 0.85, burnWilling: 0.25,
    tell: "Mother Fog ducks every trick she can, then floods the endgame with trump.",
    taunt: "“Hush. The fog is counting your cards.”" },
  { id: "the-cartographer", name: "The Cartographer", face: "✛", light: 4, skill: 0.8,
    aggression: 0.6, bidHonesty: 0.85, trumpHoard: 0.55, burnWilling: 0.45,
    tell: "The Cartographer counts every card played and bids to the exact trick.",
    taunt: "“I have charted this duel. You are the reef.”" },
  { id: "ninth-keeper", name: "The Ninth Keeper", face: "◉", light: 4, skill: 0.92,
    aggression: 0.75, bidHonesty: 0.75, trumpHoard: 0.5, burnWilling: 0.8,
    tell: "The Ninth Keeper adapts: whatever beat you last trick, expect it again.",
    taunt: "“Eight lights I let go dark. Yours is the ninth.”" },
];

export const LIGHTHOUSES = [
  { name: "Shallows Light", suit: "tide", place: "where the gulls stand on water" },
  { name: "Bell Rock", suit: "bell", place: "where the fog bell never stops" },
  { name: "Harrow Point", suit: "flare", place: "where the gallery key still turns" },
  { name: "Rue's Anchorage", suit: "tide", place: "where no ship anchors twice" },
  { name: "The Ninth Light", suit: "flare", place: "that was never on any chart" },
];

// Harbour choices between lighthouses: rest, trade, or risk.
export const HARBOURS = [
  { id: "rest", glyph: "☾", name: "Sleep in the oil store",
    text: "Restore 2 hull. The storm advances while you dream." },
  { id: "trade", glyph: "⚖", name: "Trade with the salt widow",
    text: "Pay 6 oil: take a relic she swears she found, not stole." },
  { id: "dive", glyph: "≈", name: "Dive the wreck at slack water",
    text: "Risk 1 hull to recover a burned memory — or find a new one." },
  { id: "mend", glyph: "✂", name: "Mend the lamp, trim the wick",
    text: "Gain 7 oil and push the storm back 1 step." },
];

export const STORM_STEPS = [
  "a clear night", "a freshening wind", "white horses", "the glass falling",
  "rain like thrown gravel", "the sea standing up", "the ninth storm",
];
