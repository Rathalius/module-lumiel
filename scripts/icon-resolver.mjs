import {
  MODULE_ID,
  ICON_CACHE_VERSION,
  DEFAULT_TITLES,
  TITLE_EFFECT_PRESETS
} from "./constants.mjs";

const FALLBACK_ICON = "icons/svg/d20-highlight.svg";

const TROLL_CLASS_ICON_SPECS = {
  "rodeur-restes-froids": {
    dirs: ["icons/tools/cooking", "icons/weapons/daggers", "icons/consumables/food"],
    keywords: ["fork", "knife", "cleaver", "cutlery", "dagger", "meat", "cheese", "pie"]
  },
  "kleptomane-de-cuilleres": {
    dirs: ["icons/tools/cooking", "icons/commodities/treasure", "icons/tools/hand"],
    keywords: ["spoon", "ladle", "goblet", "chalice", "silver", "utensil"],
    avoid: ["fork"]
  },
  "marchand-de-navets": {
    dirs: ["icons/consumables/vegetable", "icons/consumables/food"],
    keywords: ["turnip", "radish", "carrot", "onion", "beet", "potato", "cabbage", "vegetable"]
  },
  "stagiaire-non-remunere": {
    dirs: ["icons/consumables/drinks", "icons/sundries/documents", "icons/tools/scribal"],
    keywords: ["coffee", "tea", "cup", "mug", "stein", "ink", "scroll"]
  },
  "victime-truck-kun": {
    dirs: ["icons/environment/settlement", "icons/tools/navigation", "icons/skills/melee"],
    keywords: ["wagon", "cart", "wheel", "carriage", "crash", "smash", "impact"]
  },
  "bricoleur-du-dimanche": {
    dirs: ["icons/commodities/tech", "icons/tools/hand", "icons/tools/smithing"],
    keywords: ["wrench", "cog", "gear", "pliers", "hammer", "screw", "tinker"]
  },
  "influenceur-taverne": {
    dirs: ["icons/tools/instruments", "icons/skills/social", "icons/magic/light"],
    keywords: ["lute", "harp", "flute", "horn", "sing", "charm", "star"]
  },
  "garde-fleche-genou": {
    dirs: ["icons/weapons/ammunition", "icons/equipment/feet", "icons/equipment/shield"],
    keywords: ["arrow", "arrows", "bolt", "boot", "greaves", "knee"]
  },
  "chomeur-arcanique": {
    dirs: ["icons/sundries/books", "icons/equipment/head", "icons/sundries/scrolls"],
    keywords: ["book", "tome", "grimoire", "hat", "wizard", "scroll"]
  },
  "coach-bien-etre": {
    dirs: ["icons/magic/life", "icons/magic/holy", "icons/magic/symbols"],
    keywords: ["lotus", "heart", "orb", "crystal", "meditation", "beam", "circle"]
  },
  "inspecteur-impots": {
    dirs: ["icons/sundries/documents", "icons/tools/scribal", "icons/sundries/scrolls"],
    keywords: ["seal", "stamp", "document", "contract", "ledger", "envelope", "quill"]
  },
  "dormeur-professionnel": {
    dirs: ["icons/magic/control", "icons/magic/time", "icons/magic/air"],
    keywords: ["sleep", "moon", "night", "dream", "cloud", "slumber"]
  },
  "complotiste-du-canard": {
    dirs: ["icons/magic/perception", "icons/tools/scribal", "icons/tools/navigation"],
    keywords: ["eye", "spyglass", "lens", "magnifying", "vision", "watch"]
  },
  "heretique-du-lait": {
    dirs: ["icons/consumables/drinks", "icons/consumables/food", "icons/tools/cooking"],
    keywords: ["milk", "pitcher", "jug", "bowl", "soup", "stew", "pot"]
  },
  "diplomate-canards": {
    dirs: ["icons/creatures/birds", "icons/commodities/biological"],
    keywords: ["duck", "goose", "chicken", "swan", "bird", "owl", "feather"]
  },
  "fondateur-startup": {
    dirs: ["icons/commodities/currency", "icons/commodities/treasure"],
    keywords: ["coins", "coin", "gold", "pouch", "bag", "chest", "crown"]
  }
};

const TITLE_ICON_SPECS = {
  // Titres d'origine & système par défaut
  "rescape-truck-kun": {
    dirs: ["icons/tools/navigation", "icons/equipment/shield", "icons/magic/movement"],
    keywords: ["wheel", "cart", "road", "dash", "run", "shield"]
  },
  "survivant-burnout": {
    dirs: ["icons/tools/scribal", "icons/sundries/lights", "icons/sundries/documents"],
    keywords: ["candle", "hourglass", "parchment", "ink", "quill", "torch"]
  },
  "heritier-dechu": {
    dirs: ["icons/equipment/head", "icons/commodities/currency", "icons/equipment/finger"],
    keywords: ["crown", "ring", "gold", "coin", "jewel", "signet"]
  },
  "noctambule-gamer": {
    dirs: ["icons/sundries/gaming", "icons/magic/perception", "icons/consumables/potions"],
    keywords: ["dice", "die", "gaming", "eye", "potion", "rune"]
  },
  "etudiant-surmene": {
    dirs: ["icons/sundries/books", "icons/tools/scribal"],
    keywords: ["book", "quill", "inkwell", "study", "tome", "page"]
  },
  "revenant-du-pont": {
    dirs: ["icons/magic/water", "icons/magic/holy", "icons/magic/life"],
    keywords: ["water", "wave", "bridge", "phoenix", "revive", "wing", "light"]
  },
  "reveur-pyjama": {
    dirs: ["icons/magic/air", "icons/equipment/back", "icons/magic/control"],
    keywords: ["moon", "star", "cloak", "cloud", "night", "sleep"]
  },
  "eveille-entrepot": {
    dirs: ["icons/magic/symbols", "icons/magic/light", "icons/commodities/gems"],
    keywords: ["rune", "sigil", "portal", "awakening", "star", "crystal"]
  },
  "prodige-academie": {
    dirs: ["icons/weapons/wands", "icons/commodities/gems", "icons/magic/fire"],
    keywords: ["wand", "crystal", "diamond", "arcane", "spark", "aura"]
  },
  "anomalie-etherique": {
    dirs: ["icons/magic/lightning", "icons/magic/arcane", "icons/magic/symbols"],
    keywords: ["lightning", "bolt", "vortex", "orb", "nova", "energy"]
  },
  "erreur-404": {
    dirs: ["icons/magic/unholy", "icons/magic/symbols", "icons/sundries/flags"],
    keywords: ["skull", "hazard", "alert", "broken", "chaos", "runed"]
  },
  "chouchou-directeur": {
    dirs: ["icons/sundries/documents", "icons/equipment/neck", "icons/commodities/treasure"],
    keywords: ["medal", "pendant", "ribbon", "seal", "gold", "key"]
  },

  // 16 Titres maudits des Classes Débiles
  "troll-stagiaire-cafe": {
    dirs: ["icons/consumables/drinks", "icons/tools/cooking"],
    keywords: ["mug", "tankard", "tea", "kettle", "cup", "pitcher"]
  },
  "troll-aimant-parechocs": {
    dirs: ["icons/equipment/shield", "icons/skills/melee", "icons/magic/earth"],
    keywords: ["cracked", "bulwark", "bash", "stone", "shield", "impact"]
  },
  "troll-kilo-navets": {
    dirs: ["icons/consumables/vegetable", "icons/tools/hand"],
    keywords: ["radish", "onion", "carrot", "sack", "scale", "basket"]
  },
  "troll-trois-vis": {
    dirs: ["icons/commodities/tech", "icons/tools/hand", "icons/tools/smithing"],
    keywords: ["gear", "cogs", "nail", "bolt", "wrench", "anvil"]
  },
  "troll-pouce-bleu": {
    dirs: ["icons/magic/light", "icons/skills/social", "icons/commodities/gems"],
    keywords: ["spark", "blue", "star", "flare", "applause", "glow"]
  },
  "troll-fleche-genou": {
    dirs: ["icons/weapons/ammunition", "icons/equipment/feet"],
    keywords: ["arrow", "quiver", "bolt", "leather", "boot"]
  },
  "troll-bac8-vide": {
    dirs: ["icons/sundries/scrolls", "icons/sundries/books"],
    keywords: ["scroll", "diploma", "tome", "library", "tied", "paper"]
  },
  "troll-couverts": {
    dirs: ["icons/commodities/treasure", "icons/tools/cooking"],
    keywords: ["goblet", "plate", "spoon", "silver", "cutlery", "cup"]
  },
  "troll-chakras": {
    dirs: ["icons/magic/symbols", "icons/commodities/gems", "icons/magic/life"],
    keywords: ["chakra", "lotus", "rainbow", "crystal", "meditation", "mandala"]
  },
  "troll-cerfa": {
    dirs: ["icons/sundries/documents", "icons/tools/scribal"],
    keywords: ["wax", "seal", "red", "stamp", "contract", "ledger"]
  },
  "troll-encore-5-min": {
    dirs: ["icons/magic/time", "icons/consumables/drinks"],
    keywords: ["hourglass", "clock", "moon", "night", "dream"]
  },
  "troll-canard-sait-tout": {
    dirs: ["icons/magic/perception", "icons/creatures/birds"],
    keywords: ["eye", "watching", "bird", "owl", "lens"]
  },
  "troll-danger-petit-dej": {
    dirs: ["icons/consumables/food", "icons/consumables/drinks"],
    keywords: ["bowl", "milk", "bread", "cheese", "cake", "pie"]
  },
  "troll-murmureur": {
    dirs: ["icons/creatures/birds", "icons/magic/nature"],
    keywords: ["feather", "wing", "bird", "nest", "leaf"]
  },
  "troll-levee-fonds": {
    dirs: ["icons/commodities/currency", "icons/sundries/misc"],
    keywords: ["pouch", "bag", "coins", "gem", "chest", "scale"]
  },
  "troll-predateur-cuisine": {
    dirs: ["icons/consumables/food", "icons/tools/cooking"],
    keywords: ["cheese", "meat", "ham", "steak", "bread", "slice"]
  }
};

const SHARED_FEATURE_ICON_SPECS = {
  "lv1-chance": {
    dirs: ["icons/sundries/gaming", "icons/magic/light"],
    keywords: ["dice", "die", "lucky", "clover", "star"]
  },
  "lv3-martial": {
    dirs: ["icons/skills/melee", "icons/equipment/chest"],
    keywords: ["armor", "strike", "smash", "shoulder", "berserk", "bash"]
  },
  "lv3-skirmisher": {
    dirs: ["icons/skills/movement", "icons/equipment/feet", "icons/magic/movement"],
    keywords: ["dash", "sprint", "boot", "dodge", "leap", "wind"]
  },
  "lv3-support": {
    dirs: ["icons/skills/social", "icons/magic/holy"],
    keywords: ["assist", "handshake", "ally", "inspire", "banner", "bless"]
  },
  "lv3-controller": {
    dirs: ["icons/magic/control", "icons/magic/sonic"],
    keywords: ["mind", "confusion", "scream", "wave", "debuff", "hypnotic"]
  },
  "lv5-extra-attack": {
    dirs: ["icons/skills/melee", "icons/weapons/swords"],
    keywords: ["crossed", "blades", "combo", "twin", "cleave", "slash"]
  },
  "lv5-double-cadence": {
    dirs: ["icons/magic/lightning", "icons/magic/light", "icons/skills/ranged"],
    keywords: ["surge", "spark", "burst", "beam", "bolt"]
  },
  "lv7-resilience": {
    dirs: ["icons/magic/defensive", "icons/equipment/shield"],
    keywords: ["barrier", "ward", "aegis", "protection", "armor"]
  },
  "lv9-strike": {
    dirs: ["icons/magic/fire", "icons/weapons/swords", "icons/skills/melee"],
    keywords: ["flame", "burn", "edge", "strike", "blade"]
  },
  "lv11-surge": {
    dirs: ["icons/magic/movement", "icons/magic/time"],
    keywords: ["haste", "wings", "speed", "flash", "surge"]
  },
  "lv15-refusal": {
    dirs: ["icons/magic/life", "icons/magic/holy"],
    keywords: ["revive", "heart", "ankh", "chalice", "resurrection"]
  },
  "lv17-overcharge": {
    dirs: ["icons/magic/symbols", "icons/magic/fire", "icons/magic/lightning"],
    keywords: ["nova", "crown", "sun", "sigil", "crit"]
  }
};

const UNIQUE_FEATURE_THEMES = {
  "stagiaire-non-remunere": {
    dirs: ["icons/consumables/drinks", "icons/sundries/documents", "icons/tools/scribal"],
    levels: {
      1: ["coffee", "mug", "tea", "cup"],
      2: ["cloak", "shadow", "mask", "stealth"],
      5: ["scroll", "letter", "document", "contract"],
      10: ["handshake", "ally", "contract", "network"],
      14: ["seal", "shield", "book", "law"],
      20: ["crown", "sun", "gold", "banner"]
    }
  },
  "victime-truck-kun": {
    dirs: ["icons/skills/melee", "icons/equipment/shield", "icons/magic/earth"],
    levels: {
      1: ["horn", "alarm", "impact", "alert"],
      2: ["roll", "dodge", "acrobatics", "dash"],
      5: ["guard", "intercept", "shield", "defender"],
      10: ["smash", "charge", "ram", "wreck"],
      14: ["plate", "steel", "fortress", "bulwark"],
      20: ["titan", "meteor", "colossus", "hammer"]
    }
  },
  "marchand-de-navets": {
    dirs: ["icons/consumables/vegetable", "icons/consumables/food", "icons/commodities/currency"],
    levels: {
      1: ["turnip", "radish", "potato", "beet"],
      2: ["speech", "talk", "chat", "mask"],
      5: ["cart", "wagon", "crate", "barrel"],
      10: ["carrot", "soup", "herbs", "heal"],
      14: ["shadow", "cloak", "escape", "evasion"],
      20: ["crown", "chest", "gold", "scales"]
    }
  },
  "bricoleur-du-dimanche": {
    dirs: ["icons/commodities/tech", "icons/tools/hand", "icons/tools/smithing"],
    levels: {
      1: ["rope", "band", "glue", "tape", "wrench"],
      2: ["hammer", "mallet", "bash", "key"],
      5: ["bolt", "screw", "nut", "cog"],
      10: ["bomb", "explosion", "spark", "lightning"],
      14: ["shield", "gear", "iron", "smoke"],
      20: ["reactor", "crystal", "beam", "engine"]
    }
  },
  "influenceur-taverne": {
    dirs: ["icons/magic/light", "icons/skills/social", "icons/tools/instruments"],
    levels: {
      1: ["potion", "chalice", "bottle", "gold"],
      2: ["halo", "ring", "glow", "spotlight"],
      5: ["scroll", "horn", "shout", "megaphone"],
      10: ["star", "charm", "music", "sparkle"],
      14: ["eye", "magic", "sigil", "crown"],
      20: ["sunburst", "wings", "diamond", "radiant"]
    }
  },
  "garde-fleche-genou": {
    dirs: ["icons/weapons/ammunition", "icons/equipment/shield", "icons/skills/melee"],
    levels: {
      1: ["cloud", "rain", "lightning", "arrow"],
      2: ["torch", "lantern", "campfire", "watch"],
      5: ["boot", "run", "dash", "sprint"],
      10: ["tower", "wall", "shield", "stance"],
      14: ["eye", "vision", "reflex", "counter"],
      20: ["sword", "lion", "crown", "plate"]
    }
  },
  "chomeur-arcanique": {
    dirs: ["icons/sundries/books", "icons/sundries/scrolls", "icons/magic/arcane"],
    levels: {
      1: ["quill", "pen", "edit", "glasses"],
      2: ["page", "bookmark", "note", "paper"],
      5: ["tome", "grimoire", "heavy", "stack"],
      10: ["counter", "shatter", "dispel", "arcane"],
      14: ["runes", "matrix", "glyph", "diagram"],
      20: ["astral", "cosmos", "library", "owl"]
    }
  },
  "kleptomane-de-cuilleres": {
    dirs: ["icons/tools/cooking", "icons/weapons/daggers", "icons/skills/ranged"],
    levels: {
      1: ["bell", "chime", "ring", "coin"],
      2: ["lockpick", "key", "tools", "thief"],
      5: ["silver", "scatter", "spikes", "caltrops"],
      10: ["glove", "steal", "sleight", "pouch"],
      14: ["invisibility", "smoke", "shadow", "mist"],
      20: ["blade", "dagger", "phantom", "teleport"]
    }
  },
  "coach-bien-etre": {
    dirs: ["icons/magic/life", "icons/magic/holy", "icons/magic/symbols"],
    levels: {
      1: ["chakra", "symbol", "spiral", "orb"],
      2: ["wind", "breath", "air", "heal"],
      5: ["shout", "sun", "courage", "bell"],
      10: ["crystal", "leaf", "tea", "cleanse"],
      14: ["aura", "sanctuary", "circle", "barrier"],
      20: ["angel", "lotus", "bloom", "radiance"]
    }
  },
  "inspecteur-impots": {
    dirs: ["icons/sundries/documents", "icons/tools/scribal", "icons/commodities/currency"],
    levels: {
      1: ["paper", "form", "list", "clipboard"],
      2: ["stamp", "red", "seal", "wax"],
      5: ["scales", "coins", "audit", "balance"],
      10: ["lock", "padlock", "chains", "bind"],
      14: ["gold", "percent", "debt", "dagger"],
      20: ["justice", "edict", "crown", "sun"]
    }
  },
  "dormeur-professionnel": {
    dirs: ["icons/magic/time", "icons/magic/control", "icons/magic/air"],
    levels: {
      1: ["moon", "crescent", "night", "eye"],
      2: ["campfire", "tent", "rest", "herb"],
      5: ["cloak", "cape", "hood", "wrap"],
      10: ["fist", "zen", "sleep", "stance"],
      14: ["mind", "ward", "armor", "dream"],
      20: ["nebula", "star", "astral", "awakened"]
    }
  },
  "complotiste-du-canard": {
    dirs: ["icons/magic/perception", "icons/tools/scribal", "icons/tools/navigation"],
    levels: {
      1: ["pin", "map", "board", "thread"],
      2: ["string", "red", "compass", "search"],
      5: ["trap", "alert", "danger", "sense"],
      10: ["step", "arrow", "dodge", "reposition"],
      14: ["goggles", "glasses", "lens", "truesight"],
      20: ["eye", "pierce", "target", "critical"]
    }
  },
  "heretique-du-lait": {
    dirs: ["icons/magic/unholy", "icons/consumables/drinks", "icons/skills/intimidation"],
    levels: {
      1: ["eye", "glare", "intimidate", "dark"],
      2: ["spoon", "bowl", "splash", "poison"],
      5: ["wave", "psychic", "fear", "horrify"],
      10: ["smite", "necrotic", "shadow", "blade"],
      14: ["mind", "barrier", "demon", "skull"],
      20: ["chaos", "vortex", "void", "flame"]
    }
  },
  "diplomate-canards": {
    dirs: ["icons/creatures/birds", "icons/magic/nature", "icons/skills/social"],
    levels: {
      1: ["scroll", "peace", "olive", "bird"],
      2: ["egg", "nest", "heart", "heal"],
      5: ["flock", "feathers", "wings", "swarm"],
      10: ["arrow", "formation", "wind", "haste"],
      14: ["treaty", "seal", "ribbon", "harmony"],
      20: ["phoenix", "eagle", "golden", "avatar"]
    }
  },
  "fondateur-startup": {
    dirs: ["icons/commodities/currency", "icons/commodities/gems", "icons/skills/social"],
    levels: {
      1: ["bag", "pouch", "coins", "trade"],
      2: ["gem", "talk", "diamond", "gloss"],
      5: ["flag", "arrows", "banner", "rally"],
      10: ["chest", "treasure", "gold", "crown"],
      14: ["dagger", "break", "shatter", "counter"],
      20: ["unicorn", "crystal", "palace", "empire"]
    }
  },
  "rodeur-restes-froids": {
    dirs: ["icons/consumables/food", "icons/weapons/daggers", "icons/tools/cooking"],
    levels: {
      1: ["cheese", "bread", "apple", "ration"],
      2: ["potion", "antidote", "bottle", "stew"],
      5: ["pie", "ham", "steak", "cake"],
      10: ["dagger", "shadow", "ambush", "stealth"],
      14: ["green", "leaf", "flask", "immunity"],
      20: ["feast", "roast", "dragon", "crown"]
    }
  }
};

const PRESET_ICON_SPECS = {
  none: { dirs: ["icons/sundries/misc", "icons/sundries/scrolls"], keywords: ["ribbon", "scroll"] },
  ac_1: { dirs: ["icons/equipment/shield", "icons/magic/defensive"], keywords: ["shield", "plate"] },
  init_2: { dirs: ["icons/magic/lightning", "icons/skills/movement"], keywords: ["bolt", "spark", "dash"] },
  atk_1: { dirs: ["icons/weapons/swords", "icons/skills/melee"], keywords: ["sword", "strike"] },
  dmg_1: { dirs: ["icons/magic/fire", "icons/weapons/axes"], keywords: ["flame", "axe", "rage"] },
  saves_1: { dirs: ["icons/magic/holy", "icons/magic/defensive"], keywords: ["aura", "ward", "star"] },
  skills_1: { dirs: ["icons/tools/hand", "icons/sundries/books"], keywords: ["compass", "tool", "kit"] },
  hp_5: { dirs: ["icons/consumables/potions", "icons/magic/life"], keywords: ["heart", "red", "potion"] },
  hp_10: { dirs: ["icons/magic/life", "icons/consumables/potions"], keywords: ["vitality", "greater", "ruby"] },
  speed_20: { dirs: ["icons/equipment/feet", "icons/magic/movement"], keywords: ["boot", "wings", "speed"] },
  conc_2: { dirs: ["icons/magic/control", "icons/magic/symbols"], keywords: ["mind", "focus", "orb"] },
  death_2: { dirs: ["icons/magic/life", "icons/magic/holy"], keywords: ["ankh", "revive", "wing"] },
  prc_2: { dirs: ["icons/magic/perception"], keywords: ["eye", "sight", "vision"] },
  ste_2: { dirs: ["icons/equipment/back", "icons/magic/unholy"], keywords: ["cloak", "hood", "shadow"] },
  per_2: { dirs: ["icons/skills/social"], keywords: ["diplomacy", "handshake", "charm"] },
  itm_2: { dirs: ["icons/skills/intimidation", "icons/magic/fire"], keywords: ["glare", "skull", "intimidate"] },
  inv_2: { dirs: ["icons/tools/navigation", "icons/magic/perception"], keywords: ["magnifying", "spyglass", "lens"] },
  arc_2: { dirs: ["icons/magic/arcane", "icons/sundries/books"], keywords: ["rune", "arcane", "tome"] },
  ath_2: { dirs: ["icons/skills/melee", "icons/magic/earth"], keywords: ["muscle", "strength", "fist"] },
  acr_2: { dirs: ["icons/skills/movement", "icons/magic/air"], keywords: ["acrobat", "feather", "wind"] },
  ins_2: { dirs: ["icons/magic/perception", "icons/magic/light"], keywords: ["third", "insight", "candle"] },
  dec_2: { dirs: ["icons/equipment/head", "icons/skills/social"], keywords: ["mask", "hood", "trick"] },
  custom: { dirs: ["icons/commodities/gems", "icons/magic/symbols"], keywords: ["crystal", "gem", "sigil"] }
};

const ADV_ICON_SPECS = {
  hp: { dirs: ["icons/magic/life", "icons/consumables/potions"], keywords: ["heart", "health", "red"] },
  scale: { dirs: ["icons/sundries/gaming", "icons/commodities/gems"], keywords: ["dice", "die", "d20"] },
  saves: { dirs: ["icons/magic/defensive", "icons/equipment/shield"], keywords: ["ward", "protection", "shield"] },
  armor: { dirs: ["icons/equipment/chest", "icons/equipment/shield"], keywords: ["breastplate", "chain", "armor"] },
  weapon: { dirs: ["icons/weapons/swords", "icons/weapons/hammers"], keywords: ["longsword", "weapons", "blade"] },
  asi: { dirs: ["icons/magic/light", "icons/magic/holy"], keywords: ["upgrade", "up", "star", "glow"] },
  lv1: { dirs: ["icons/magic/symbols"], keywords: ["rune", "circle"] },
  lv2: { dirs: ["icons/sundries/gaming"], keywords: ["dice", "token"] },
  lv3: { dirs: ["icons/skills/melee"], keywords: ["strike", "combat"] },
  lv5: { dirs: ["icons/weapons/swords"], keywords: ["twin", "crossed", "sword"] },
  lv7: { dirs: ["icons/magic/defensive"], keywords: ["barrier", "shield"] },
  lv9: { dirs: ["icons/magic/fire"], keywords: ["flame", "burn"] },
  lv10: { dirs: ["icons/skills/ranged"], keywords: ["target", "bulls", "aim"] },
  lv11: { dirs: ["icons/magic/lightning"], keywords: ["bolt", "surge"] },
  lv14: { dirs: ["icons/magic/arcane"], keywords: ["orb", "aura"] },
  lv15: { dirs: ["icons/magic/holy"], keywords: ["ankh", "saint"] },
  lv17: { dirs: ["icons/magic/symbols"], keywords: ["sigil", "power"] },
  lv20: { dirs: ["icons/equipment/head", "icons/magic/light"], keywords: ["crown", "sun", "gold"] }
};

const CUSTOM_POOL_SPECS = [
  { dirs: ["icons/equipment/head"], keywords: ["crown", "circlet", "tiara"] },
  { dirs: ["icons/commodities/gems"], keywords: ["emerald", "sapphire", "ruby"] },
  { dirs: ["icons/sundries/lights"], keywords: ["lantern", "torch", "candle"] },
  { dirs: ["icons/tools/navigation"], keywords: ["compass", "astrolabe", "map"] },
  { dirs: ["icons/sundries/misc"], keywords: ["key", "bell", "scale"] },
  { dirs: ["icons/magic/time"], keywords: ["hourglass", "clock"] },
  { dirs: ["icons/consumables/drinks"], keywords: ["chalice", "goblet", "potion"] },
  { dirs: ["icons/equipment/finger"], keywords: ["ring", "band", "signet"] },
  { dirs: ["icons/sundries/flags"], keywords: ["banner", "pennant", "flag"] },
  { dirs: ["icons/weapons/wands"], keywords: ["wand", "rod", "scepter"] },
  { dirs: ["icons/equipment/neck"], keywords: ["amulet", "pendant", "necklace"] },
  { dirs: ["icons/commodities/treasure"], keywords: ["trophy", "medal", "idol"] }
];

let memoryCache = null;

function isColorRasterIcon(path) {
  return typeof path === "string" && /\.(webp|png|jpe?g)$/i.test(path) && !path.startsWith("icons/svg/");
}

function hashString(str) {
  let h = 2166136261;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizePath(p) {
  return String(p ?? "").replace(/\\/g, "/");
}

async function browsePublicDir(dir) {
  const FilePickerImpl = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  if (!FilePickerImpl || typeof FilePickerImpl.browse !== "function") return null;
  try {
    return await FilePickerImpl.browse("public", dir);
  } catch {
    return null;
  }
}

async function collectPublicIconFiles(rootDir = "icons", maxDepth = 3) {
  const fileSet = new Set();
  const visited = new Set();
  let queue = [{ dir: normalizePath(rootDir), depth: 0 }];

  while (queue.length > 0) {
    const batch = queue.splice(0, 20);
    const results = await Promise.allSettled(
      batch.map(async (item) => {
        if (visited.has(item.dir)) return null;
        if (item.dir === "icons/svg" || item.dir.endsWith("/svg")) return null;
        visited.add(item.dir);
        const res = await browsePublicDir(item.dir);
        return { res, depth: item.depth };
      })
    );

    const nextBatch = [];
    for (const settled of results) {
      if (settled.status !== "fulfilled" || !settled.value?.res) continue;
      const { res, depth } = settled.value;
      for (const f of res.files ?? []) {
        const clean = normalizePath(f);
        if (isColorRasterIcon(clean)) {
          fileSet.add(clean);
        }
      }
      if (depth < maxDepth) {
        for (const sub of res.dirs ?? []) {
          const cleanDir = normalizePath(sub).replace(/\/+$/, "");
          if (!cleanDir || cleanDir === "icons/svg" || cleanDir.endsWith("/svg") || visited.has(cleanDir)) {
            continue;
          }
          nextBatch.push({ dir: cleanDir, depth: depth + 1 });
        }
      }
    }
    queue = queue.concat(nextBatch);
  }

  return Array.from(fileSet).sort();
}

function scoreCandidate(filePath, spec, slotKey) {
  const lower = filePath.toLowerCase();
  const baseName = lower.split("/").pop().replace(/\.[^.]+$/, "");
  const tokens = baseName.split(/[-_\s]+/).filter(Boolean);
  let score = 0;

  const dirs = spec?.dirs ?? [];
  for (let i = 0; i < dirs.length; i++) {
    const prefix = dirs[i].toLowerCase().replace(/\/+$/, "") + "/";
    if (lower.startsWith(prefix)) {
      score += 140 - i * 25;
      break;
    }
  }

  const keywords = spec?.keywords ?? [];
  for (let i = 0; i < keywords.length; i++) {
    const kw = keywords[i].toLowerCase();
    if (tokens.includes(kw)) {
      score += 80 - Math.min(i * 4, 40);
    } else if (baseName.includes(kw)) {
      score += 42 - Math.min(i * 2, 20);
    }
  }

  for (const bad of spec?.avoid ?? []) {
    const badLower = bad.toLowerCase();
    if (tokens.includes(badLower) || baseName.includes(badLower)) {
      score -= 100;
    }
  }

  score += (hashString(`${slotKey}|${filePath}`) % 1000) / 10000;
  return score;
}

function pickDistinctIcon(allFiles, usedSet, spec, slotKey) {
  if (!Array.isArray(allFiles) || allFiles.length === 0) return FALLBACK_ICON;

  let pool = allFiles.filter((f) => !usedSet.has(f));
  if (pool.length === 0) {
    pool = allFiles;
  }

  let bestFile = pool[0];
  let bestScore = -Infinity;

  for (const file of pool) {
    const sc = scoreCandidate(file, spec, slotKey);
    if (sc > bestScore) {
      bestScore = sc;
      bestFile = file;
    }
  }

  usedSet.add(bestFile);
  return bestFile;
}

function buildAllSlotRequests() {
  const slots = [];

  for (const [id, spec] of Object.entries(TROLL_CLASS_ICON_SPECS)) {
    slots.push({ key: `class:${id}`, spec });
  }

  for (const defTitle of DEFAULT_TITLES) {
    const spec = TITLE_ICON_SPECS[defTitle.id] ?? CUSTOM_POOL_SPECS[0];
    slots.push({ key: `title:${defTitle.id}`, spec });
  }

  for (const [titleId, spec] of Object.entries(TITLE_ICON_SPECS)) {
    if (!DEFAULT_TITLES.some((t) => t.id === titleId)) {
      slots.push({ key: `title:${titleId}`, spec });
    }
  }

  for (const [sharedKey, spec] of Object.entries(SHARED_FEATURE_ICON_SPECS)) {
    slots.push({ key: `shared:${sharedKey}`, spec });
  }

  for (const [trollId, theme] of Object.entries(UNIQUE_FEATURE_THEMES)) {
    for (const lvl of [1, 2, 5, 10, 14, 20]) {
      slots.push({
        key: `feat:${trollId}:${lvl}`,
        spec: {
          dirs: theme.dirs,
          keywords: theme.levels[lvl] ?? []
        }
      });
    }
  }

  for (const preset of TITLE_EFFECT_PRESETS) {
    const spec = PRESET_ICON_SPECS[preset.id] ?? CUSTOM_POOL_SPECS[0];
    slots.push({ key: `preset:${preset.id}`, spec });
  }

  for (const [advKey, spec] of Object.entries(ADV_ICON_SPECS)) {
    slots.push({ key: `adv:${advKey}`, spec });
  }

  return slots;
}

function readCachedData() {
  if (memoryCache?.icons && Object.keys(memoryCache.icons).length > 0) {
    return memoryCache;
  }
  try {
    const stored = game.settings?.get?.(MODULE_ID, "resolvedIconsCache");
    if (stored?.icons && Object.keys(stored.icons).length > 0) {
      memoryCache = stored;
      return stored;
    }
  } catch {
    // Le réglage n'est peut-être pas encore enregistré
  }
  return { version: 0, icons: {}, customPool: [] };
}

export async function ensureResolvedIcons({ forceRefresh = false } = {}) {
  const existing = readCachedData();
  if (!game.user?.isGM) {
    return existing;
  }

  if (
    !forceRefresh &&
    Number(existing.version ?? 0) >= ICON_CACHE_VERSION &&
    Object.keys(existing.icons ?? {}).length > 100
  ) {
    memoryCache = existing;
    return existing;
  }

  const allFiles = await collectPublicIconFiles("icons", 3);
  if (allFiles.length === 0) {
    console.warn(`${MODULE_ID} | Aucune icône couleur trouvée dans public/icons, conservation des icônes actuelles.`);
    return existing;
  }

  const usedSet = new Set();
  const icons = {};
  const slots = buildAllSlotRequests();

  for (const slot of slots) {
    icons[slot.key] = pickDistinctIcon(allFiles, usedSet, slot.spec, slot.key);
  }

  const customPool = CUSTOM_POOL_SPECS.map((spec, idx) =>
    pickDistinctIcon(allFiles, usedSet, spec, `customPool:${idx}`)
  );

  const nextCache = {
    version: ICON_CACHE_VERSION,
    icons,
    customPool,
    scannedCount: allFiles.length,
    updatedAt: Date.now()
  };

  memoryCache = nextCache;
  await game.settings.set(MODULE_ID, "resolvedIconsCache", nextCache);
  console.log(
    `${MODULE_ID} | Icônes résolues : ${Object.keys(icons).length} emplacements attribués depuis ${allFiles.length} fichiers .webp.`
  );
  return nextCache;
}

export function getResolvedIcon(slotKey, fallback = FALLBACK_ICON) {
  const cache = readCachedData();
  return cache.icons?.[slotKey] || fallback;
}

export function getTrollClassIcon(trollDef) {
  if (!trollDef?.id) return trollDef?.img || FALLBACK_ICON;
  return getResolvedIcon(`class:${trollDef.id}`, trollDef.img || FALLBACK_ICON);
}

export function getTrollFeatureIcon(trollId, level, fallback = FALLBACK_ICON) {
  return getResolvedIcon(`feat:${trollId}:${level}`, fallback);
}

export function getSharedFeatureIcon(sharedKey, fallback = FALLBACK_ICON) {
  return getResolvedIcon(`shared:${sharedKey}`, fallback);
}

export function getAdvancementIcon(advKey, fallback = FALLBACK_ICON) {
  return getResolvedIcon(`adv:${advKey}`, fallback);
}

export function getTitleIcon(titleObj) {
  if (titleObj?.img && isColorRasterIcon(titleObj.img)) {
    return titleObj.img;
  }

  const cache = readCachedData();
  if (titleObj?.id && cache.icons?.[`title:${titleObj.id}`]) {
    return cache.icons[`title:${titleObj.id}`];
  }
  if (titleObj?.effectPresetId && cache.icons?.[`preset:${titleObj.effectPresetId}`]) {
    return cache.icons[`preset:${titleObj.effectPresetId}`];
  }

  const pool = cache.customPool ?? [];
  if (pool.length > 0) {
    const idx = hashString(titleObj?.id || titleObj?.name || "title") % pool.length;
    return pool[idx];
  }

  return FALLBACK_ICON;
}

export async function upgradeExistingActorTrollIcons(actor) {
  if (!actor || (!actor.isOwner && !game.user?.isGM)) return 0;

  const updates = [];
  for (const item of actor.items ?? []) {
    const flags = item.flags?.[MODULE_ID];
    if (!flags) continue;

    let targetImg = null;
    if (item.type === "class" && flags.isTrollClass && flags.trollClassId) {
      targetImg = getResolvedIcon(`class:${flags.trollClassId}`, item.img);
    } else if (flags.isSharedTrollFeature && flags.sharedKey) {
      targetImg = getResolvedIcon(`shared:${flags.sharedKey}`, item.img);
    } else if (flags.isTrollFeature && flags.trollClassId && flags.featureLevel) {
      targetImg = getResolvedIcon(`feat:${flags.trollClassId}:${flags.featureLevel}`, item.img);
    }

    if (!targetImg || !isColorRasterIcon(targetImg)) continue;

    const needsItemImg = item.img !== targetImg;
    const itemEffects = Array.from(item.effects ?? []);
    const needsEffectImg = itemEffects.some((e) => e.img !== targetImg);

    if (needsItemImg || needsEffectImg) {
      const updateObj = { _id: item.id, img: targetImg };
      if (itemEffects.length > 0) {
        updateObj.effects = itemEffects.map((e) => {
          const copy = e.toObject();
          copy.img = targetImg;
          return copy;
        });
      }
      updates.push(updateObj);
    }
  }

  if (updates.length > 0) {
    await actor.updateEmbeddedDocuments("Item", updates);
  }
  return updates.length;
}
