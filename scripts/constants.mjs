export const MODULE_ID = "module-lumiel";
export const SOCKET_NAME = "module.module-lumiel";
export const QUERY_FETCH_CLASS = "module-lumiel.fetchClassData";
export const QUERY_SUBMIT_PLAYER_MESSAGE = "module-lumiel.submitPlayerMessage";
export const QUERY_CLAIM_CUSTOM_QUIZ_OUTCOME = "module-lumiel.claimCustomQuizOutcome";
export const QUERY_INVESTIGATION_MUTATION = "module-lumiel.investigationMutation";
export const TROLL_PACK_NAME = "lumiel-classes-debiles";
export const TROLL_PACK_ID = `world.${TROLL_PACK_NAME}`;
export const TROLL_PACK_SCHEMA_VERSION = 5;
export const ICON_CACHE_VERSION = 1;
export const LEGACY_INTRO_PREFIX = "Que vous soyez un employé de bureau";

export const RANKS = [
  {
    id: "???",
    label: "???",
    subtitle: "Anomalie non calibrée",
    color: "#ff3b9a",
    glow: "rgba(255, 59, 154, 0.55)",
    cssClass: "rank-anomaly"
  },
  {
    id: "F",
    label: "F",
    subtitle: "Civil égaré de l'Entrepôt",
    color: "#8fa8c2",
    glow: "rgba(143, 168, 194, 0.4)",
    cssClass: "rank-f"
  },
  {
    id: "E",
    label: "E",
    subtitle: "Initié de l'Académie",
    color: "#38d9a9",
    glow: "rgba(56, 217, 169, 0.45)",
    cssClass: "rank-e"
  },
  {
    id: "D",
    label: "D",
    subtitle: "Aspirant Éthérique",
    color: "#00e5ff",
    glow: "rgba(0, 229, 255, 0.5)",
    cssClass: "rank-d"
  },
  {
    id: "C",
    label: "C",
    subtitle: "Opérateur Confirmé",
    color: "#3b82f6",
    glow: "rgba(59, 130, 246, 0.55)",
    cssClass: "rank-c"
  },
  {
    id: "B",
    label: "B",
    subtitle: "Élite de Promotion",
    color: "#a855f7",
    glow: "rgba(168, 85, 247, 0.55)",
    cssClass: "rank-b"
  },
  {
    id: "A",
    label: "A",
    subtitle: "Prodige Arcanique",
    color: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.6)",
    cssClass: "rank-a"
  },
  {
    id: "S",
    label: "S",
    subtitle: "Anomalie Majeure",
    color: "#fb7185",
    glow: "rgba(251, 113, 133, 0.65)",
    cssClass: "rank-s"
  },
  {
    id: "SS",
    label: "SS",
    subtitle: "Fléau de l'Académie",
    color: "#ef4444",
    glow: "rgba(239, 68, 68, 0.7)",
    cssClass: "rank-ss"
  },
  {
    id: "SSS",
    label: "SSS",
    subtitle: "Transcendance Absolue",
    color: "#fef08a",
    glow: "rgba(0, 229, 255, 0.8)",
    cssClass: "rank-sss"
  }
];

export const RANK_MAP = Object.fromEntries(RANKS.map((rank) => [rank.id, rank]));

export const RARITIES = {
  common: { id: "common", label: "Commun", color: "#94a3b8" },
  uncommon: { id: "uncommon", label: "Inhabituel", color: "#34d399" },
  rare: { id: "rare", label: "Rare", color: "#00e5ff" },
  epic: { id: "epic", label: "Épique", color: "#c084fc" },
  legendary: { id: "legendary", label: "Légendaire", color: "#fbbf24" },
  cursed: { id: "cursed", label: "Anomalie", color: "#fb7185" }
};

export const ARCHETYPES = {
  brute: { id: "brute", label: "Avant-Garde & Acier", icon: "fa-solid fa-shield-halved" },
  arcane: { id: "arcane", label: "Arcanes & Haute Magie", icon: "fa-solid fa-hat-wizard" },
  tech: { id: "tech", label: "Ingénierie & Vapeur", icon: "fa-solid fa-gears" },
  shadow: { id: "shadow", label: "Ombre & Subterfuge", icon: "fa-solid fa-mask" },
  divine: { id: "divine", label: "Serment & Lumière", icon: "fa-solid fa-sun" },
  nature: { id: "nature", label: "Nature & Instinct", icon: "fa-solid fa-leaf" },
  social: { id: "social", label: "Éloquence & Aura", icon: "fa-solid fa-crown" },
  martialArts: { id: "martialArts", label: "Discipline & Maîtrise", icon: "fa-solid fa-hand-fist" }
};

export const DEFAULT_INTRO_NARRATIVE = [
  "BIENVENUE AU GUICHET D'ACCUEIL INTERDIMENSIONNEL N°4 !",
  "Félicitations ! Votre transfert vers ce nouveau monde s'est déroulé avec un taux de réussite de 98,4 % (vos clés, votre téléphone et une partie de votre dignité ont été égarés en transit — merci de ne pas ouvrir de ticket au support).",
  "Comme vous êtes actuellement enregistré au rang prestigieux de « Citoyen Sans Classe ni Compétence Utile », le Système va vous soumettre un court test psychologique parfaitement sérieux pour déterminer votre voie héroïque… ou l'accident statistique qui vous correspond le mieux.",
  "Respirez un bon coup, répondez honnêtement, et surtout : méfiez-vous du canard."
].join("\n\n");

export const DEFAULT_TITLES = [
  {
    id: "rescape-truck-kun",
    name: "Rescapé de Truck-kun",
    rarity: "rare",
    description: "A regardé un poids lourd droit dans les phares pour sauver un inconnu. Prioritaire sur la liste des réincarnations.",
    bonusLabel: "+1 Initiative, +1 JS Dextérité",
    changes: [
      { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.abilities.dex.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "survivant-burnout",
    name: "Survivant du Burn-Out",
    rarity: "uncommon",
    description: "Est mort devant un tableur à 23h47. Possède une tolérance anormale aux heures supplémentaires et aux donjons.",
    bonusLabel: "+1 JS Constitution, +1 Investigation",
    changes: [
      { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.skills.inv.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "heritier-dechu",
    name: "Ex-PDG Sans Portefeuille",
    rarity: "uncommon",
    description: "Dirigeait un empire financier hier, négocie trois pièces de cuivre aujourd'hui. Le Système trouve ça très drôle.",
    bonusLabel: "+1 Persuasion, +1 Intuition",
    changes: [
      { key: "system.skills.per.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.skills.ins.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "noctambule-gamer",
    name: "Noctambule Min-Maxer",
    rarity: "rare",
    description: "N'a pas dormi depuis 36 heures mais connaît déjà par cœur les failles probables d'une fenêtre de Statut.",
    bonusLabel: "+1 Initiative, +2 Perception",
    changes: [
      { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" }
    ]
  },
  {
    id: "etudiant-surmene",
    name: "Major des Cours Particuliers",
    rarity: "common",
    description: "A tellement révisé avant sa mort qu'il continue de prendre des notes mentales pendant la fin du monde.",
    bonusLabel: "+1 Arcanes, +1 Histoire",
    changes: [
      { key: "system.skills.arc.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.skills.his.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "revenant-du-pont",
    name: "Revenant du Pont",
    rarity: "epic",
    description: "A touché le fond avant de traverser le voile. Le Système lui accorde une seconde ligne de vie sans poser de questions.",
    bonusLabel: "+1 JS Sagesse, +2 JS contre la mort",
    changes: [
      { key: "system.abilities.wis.save.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.attributes.death.roll.bonus", type: "add", value: "+2", phase: "initial" }
    ]
  },
  {
    id: "reveur-pyjama",
    name: "Arrivé en Pyjama",
    rarity: "common",
    description: "S'est couché normalement et s'est réveillé dans un entrepôt steampunk interdimensionnel. Service client déplorable.",
    bonusLabel: "+1 Discrétion, +1 JS Constitution",
    changes: [
      { key: "system.skills.ste.roll.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "eveille-entrepot",
    name: "Éveillé de l'Entrepôt",
    rarity: "uncommon",
    description: "A survécu au questionnaire d'admission du Système et débloqué sa première classe véritable.",
    bonusLabel: "+1 Tests de compétence",
    changes: [
      { key: "system.rolls.ability.skill.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "prodige-academie",
    name: "Prodige de l'Académie",
    rarity: "epic",
    description: "Ses résultats éthériques font grincer les soupapes des instructeurs steampunk.",
    bonusLabel: "+1 Jets d'attaque, +1 Concentration",
    changes: [
      { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.attributes.concentration.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "anomalie-etherique",
    name: "Anomalie Éthérique",
    rarity: "legendary",
    description: "Sa signature magique provoque des étincelles sur tous les cadrans de l'Académie Lumiel.",
    bonusLabel: "+1 CA, +1 Jets de sauvegarde",
    changes: [
      { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "erreur-404",
    name: "Erreur 404 du Système",
    rarity: "cursed",
    description: "A volontairement choisi une aberration statistique plutôt qu'une classe héroïque. Respect terrifié.",
    bonusLabel: "+1 Jets de sauvegarde, +1 Initiative",
    changes: [
      { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  },
  {
    id: "chouchou-directeur",
    name: "Matricule Privilégié",
    rarity: "rare",
    description: "Bénéficie d'une attention particulière de la direction de l'Académie. Suspect.",
    bonusLabel: "+2 Persuasion, +1 Histoire",
    changes: [
      { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.his.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ]
  }
];

export const TITLE_EFFECT_PRESETS = [
  {
    id: "none",
    label: "Aucun bonus mécanique (titre purement RP)",
    bonusLabel: "",
    changes: []
  },
  {
    id: "ac_1",
    label: "+1 Classe d'Armure (CA)",
    bonusLabel: "+1 CA",
    changes: [{ key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" }]
  },
  {
    id: "init_2",
    label: "+2 Initiative",
    bonusLabel: "+2 Initiative",
    changes: [{ key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "atk_1",
    label: "+1 à tous les jets d'attaque",
    bonusLabel: "+1 Jets d'attaque",
    changes: [{ key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" }]
  },
  {
    id: "dmg_1",
    label: "+1 à tous les jets de dégâts",
    bonusLabel: "+1 Dégâts",
    changes: [{ key: "system.rolls.damage.bonus", type: "add", value: "+1", phase: "initial" }]
  },
  {
    id: "saves_1",
    label: "+1 à tous les jets de sauvegarde",
    bonusLabel: "+1 Jets de sauvegarde",
    changes: [{ key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" }]
  },
  {
    id: "skills_1",
    label: "+1 à tous les tests de compétence",
    bonusLabel: "+1 Tests de compétence",
    changes: [{ key: "system.rolls.ability.skill.bonus", type: "add", value: "+1", phase: "initial" }]
  },
  {
    id: "hp_5",
    label: "+5 PV maximum bonus",
    bonusLabel: "+5 PV max",
    changes: [{ key: "system.attributes.hp.tempmax", type: "add", value: "5", phase: "initial" }]
  },
  {
    id: "hp_10",
    label: "+10 PV maximum bonus",
    bonusLabel: "+10 PV max",
    changes: [{ key: "system.attributes.hp.tempmax", type: "add", value: "10", phase: "initial" }]
  },
  {
    id: "speed_20",
    label: "+20 % Vitesse de déplacement",
    bonusLabel: "+20 % Vitesse",
    changes: [{ key: "system.attributes.movement.multiplier", type: "multiply", value: "1.2", phase: "initial" }]
  },
  {
    id: "conc_2",
    label: "+2 Concentration",
    bonusLabel: "+2 Concentration",
    changes: [{ key: "system.attributes.concentration.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "death_2",
    label: "+2 Jets de sauvegarde contre la mort",
    bonusLabel: "+2 JS contre la mort",
    changes: [{ key: "system.attributes.death.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "prc_2",
    label: "+2 Perception",
    bonusLabel: "+2 Perception",
    changes: [{ key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "ste_2",
    label: "+2 Discrétion",
    bonusLabel: "+2 Discrétion",
    changes: [{ key: "system.skills.ste.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "per_2",
    label: "+2 Persuasion",
    bonusLabel: "+2 Persuasion",
    changes: [{ key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "itm_2",
    label: "+2 Intimidation",
    bonusLabel: "+2 Intimidation",
    changes: [{ key: "system.skills.itm.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "inv_2",
    label: "+2 Investigation",
    bonusLabel: "+2 Investigation",
    changes: [{ key: "system.skills.inv.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "arc_2",
    label: "+2 Arcanes",
    bonusLabel: "+2 Arcanes",
    changes: [{ key: "system.skills.arc.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "ath_2",
    label: "+2 Athlétisme",
    bonusLabel: "+2 Athlétisme",
    changes: [{ key: "system.skills.ath.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "acr_2",
    label: "+2 Acrobaties",
    bonusLabel: "+2 Acrobaties",
    changes: [{ key: "system.skills.acr.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "ins_2",
    label: "+2 Intuition",
    bonusLabel: "+2 Intuition",
    changes: [{ key: "system.skills.ins.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "dec_2",
    label: "+2 Tromperie",
    bonusLabel: "+2 Tromperie",
    changes: [{ key: "system.skills.dec.roll.bonus", type: "add", value: "+2", phase: "initial" }]
  },
  {
    id: "custom",
    label: "Personnalisé (clé ActiveEffect avancée)",
    bonusLabel: "",
    changes: []
  }
];

export const ABILITY_LABELS_FR = {
  str: { short: "FOR", name: "Force" },
  dex: { short: "DEX", name: "Dextérité" },
  con: { short: "CON", name: "Constitution" },
  int: { short: "INT", name: "Intelligence" },
  wis: { short: "SAG", name: "Sagesse" },
  cha: { short: "CHA", name: "Charisme" }
};

export const SYSTEM_MESSAGE_STYLES = [
  {
    id: "system",
    label: "Système",
    defaultHeader: "NOTIFICATION SYSTÈME",
    defaultTitle: "Message du Système",
    icon: "fa-solid fa-microchip",
    color: "#00e5ff",
    glow: "rgba(0, 229, 255, 0.5)",
    sound: "notify",
    glitch: false
  },
  {
    id: "quest",
    label: "Quête",
    defaultHeader: "DIRECTIVE // QUÊTE",
    defaultTitle: "Nouvelle Quête Débloquée",
    icon: "fa-solid fa-scroll",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.5)",
    sound: "awakening",
    glitch: false
  },
  {
    id: "reward",
    label: "Récompense",
    defaultHeader: "ÉVOLUTION // RÉCOMPENSE",
    defaultTitle: "Bonus du Système",
    icon: "fa-solid fa-sparkles",
    color: "#34d399",
    glow: "rgba(52, 211, 153, 0.5)",
    sound: "rank",
    glitch: false
  },
  {
    id: "warning",
    label: "Alerte",
    defaultHeader: "ALERTE // DANGER",
    defaultTitle: "Avertissement Critique",
    icon: "fa-solid fa-triangle-exclamation",
    color: "#fb7185",
    glow: "rgba(251, 113, 133, 0.55)",
    sound: "glitch",
    glitch: false
  },
  {
    id: "anomaly",
    label: "Anomalie",
    defaultHeader: "ERREUR SYSTÈME // ANOMALIE",
    defaultTitle: "Interférence Détectée",
    icon: "fa-solid fa-bug",
    color: "#ff3b9a",
    glow: "rgba(255, 59, 154, 0.6)",
    sound: "glitch",
    glitch: true
  }
];

export const PLAYER_REQUEST_STYLE = {
  id: "player",
  label: "Demande Joueur",
  defaultHeader: "TRANSMISSION JOUEUR // DEMANDE PRIVÉE",
  defaultTitle: "Demande à l'Administrateur",
  icon: "fa-solid fa-user-astronaut",
  color: "#a855f7",
  glow: "rgba(168, 85, 247, 0.55)",
  sound: "title",
  glitch: false
};

export function getSystemMessageStyle(styleId) {
  if (styleId === PLAYER_REQUEST_STYLE.id) return PLAYER_REQUEST_STYLE;
  return SYSTEM_MESSAGE_STYLES.find((s) => s.id === styleId) ?? SYSTEM_MESSAGE_STYLES[0];
}

export const CLUE_CATEGORIES = [
  {
    id: "evidence",
    label: "Preuve / Objet",
    icon: "fa-solid fa-fingerprint",
    color: "#fbbf24"
  },
  {
    id: "npc",
    label: "PNJ",
    icon: "fa-solid fa-user-tie",
    color: "#0ea5e9"
  },
  {
    id: "suspect",
    label: "Suspect",
    icon: "fa-solid fa-user-secret",
    color: "#ff3b9a"
  },
  {
    id: "victim",
    label: "Victime",
    icon: "fa-solid fa-skull",
    color: "#dc2626"
  },
  {
    id: "testimony",
    label: "Témoignage",
    icon: "fa-solid fa-comments",
    color: "#38bdf8"
  },
  {
    id: "observation",
    label: "Observation",
    icon: "fa-solid fa-eye",
    color: "#34d399"
  },
  {
    id: "document",
    label: "Document / Archive",
    icon: "fa-solid fa-scroll",
    color: "#f59e0b"
  },
  {
    id: "location",
    label: "Lieu / Scène",
    icon: "fa-solid fa-location-dot",
    color: "#a855f7"
  }
];

export const INVESTIGATION_VERDICT_TYPES = [
  {
    id: "true",
    label: "Vérité / Vraie Conclusion",
    color: "#34d399",
    icon: "fa-solid fa-crown"
  },
  {
    id: "step",
    label: "Déduction intermédiaire",
    color: "#00e5ff",
    icon: "fa-solid fa-lightbulb"
  },
  {
    id: "false_lead",
    label: "Fausse piste / Fin alternative",
    color: "#fb7185",
    icon: "fa-solid fa-triangle-exclamation"
  }
];

export const INVESTIGATION_EDGE_STYLES = [
  { id: "link", label: "Fil rouge — Lien logique", shortLabel: "Rouge (Lien)", css: "is-link", color: "#dc2626", dash: "" },
  { id: "confirmed", label: "Fil vert — Preuve confirmée / Alibi", shortLabel: "Vert (Preuve)", css: "is-confirmed", color: "#059669", dash: "" },
  { id: "contradiction", label: "Fil ambre — Contradiction / Doute", shortLabel: "Ambre (Doute)", css: "is-contradiction", color: "#d97706", dash: "8 5" },
  { id: "ally", label: "Fil bleu — Allié / Relation / Famille", shortLabel: "Bleu (Relation)", css: "is-ally", color: "#2563eb", dash: "" },
  { id: "secret", label: "Fil violet — Complicité / Secret / Magie", shortLabel: "Violet (Secret)", css: "is-secret", color: "#7c3aed", dash: "" },
  { id: "motive", label: "Fil rose — Mobile / Trahison / Conflit", shortLabel: "Rose (Mobile)", css: "is-motive", color: "#db2777", dash: "10 4" },
  { id: "timeline", label: "Fil cyan — Chronologie / Trajet", shortLabel: "Cyan (Trajet)", css: "is-timeline", color: "#0891b2", dash: "2 7" },
  { id: "theory", label: "Fil blanc — Rumeur / Hypothèse fragile", shortLabel: "Blanc (Rumeur)", css: "is-theory", color: "#f8fafc", dash: "5 5" },
  { id: "danger", label: "Fil noir — Menace / Crime / Mortel", shortLabel: "Noir (Crime)", css: "is-danger", color: "#18181b", dash: "" },
  { id: "gold", label: "Fil doré — Piste majeure / Clé", shortLabel: "Or (Clé)", css: "is-gold", color: "#eab308", dash: "" }
];

export function getEdgeStyleInfo(styleId) {
  return INVESTIGATION_EDGE_STYLES.find((s) => s.id === styleId) ?? INVESTIGATION_EDGE_STYLES[0];
}

export function getClueCategoryInfo(categoryId) {
  return CLUE_CATEGORIES.find((c) => c.id === categoryId) ?? CLUE_CATEGORIES[0];
}

export function getVerdictTypeInfo(verdictType) {
  return INVESTIGATION_VERDICT_TYPES.find((v) => v.id === verdictType) ?? INVESTIGATION_VERDICT_TYPES[0];
}

export function getRankInfo(rankId) {
  return RANK_MAP[rankId] ?? RANK_MAP.F;
}

export function getRarityInfo(rarityId) {
  return RARITIES[rarityId] ?? RARITIES.common;
}

export function getDefaultLumielData() {
  return {
    rank: "F",
    activeTitleId: null,
    titles: [],
    originMemory: null,
    systemNote: "",
    awakening: {
      completed: false,
      inProgress: false,
      chosenType: null,
      chosenClassName: null,
      chosenClassUuid: null,
      offeredRealClass: null,
      offeredTrollClass: null,
      answers: []
    }
  };
}

export function getLumielData(actor) {
  const raw = actor?.flags?.[MODULE_ID] ?? {};
  const defaults = getDefaultLumielData();
  const merged = foundry.utils.mergeObject(defaults, foundry.utils.deepClone(raw), {
    inplace: false
  });
  if (!Array.isArray(merged.titles)) merged.titles = [];
  if (!Array.isArray(merged.awakening.answers)) merged.awakening.answers = [];
  return merged;
}
