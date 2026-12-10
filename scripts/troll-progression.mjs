import { MODULE_ID, TROLL_PACK_SCHEMA_VERSION } from "./constants.mjs";
import {
  getTrollClassIcon,
  getTrollFeatureIcon,
  getSharedFeatureIcon,
  getAdvancementIcon
} from "./icon-resolver.mjs";

function getWeaponTraitPrefix() {
  const traits = globalThis.CONFIG?.DND5E?.traits;
  if (traits && "weapon" in traits) return "weapon";
  if (traits && "weapons" in traits) return "weapons";
  return "weapon";
}

function formatProficienciesSummary(trollDef) {
  const armorLabels = {
    "armor:lgt": "Armures légères",
    "armor:med": "Armures intermédiaires",
    "armor:hvy": "Armures lourdes",
    "armor:shl": "Boucliers"
  };
  const weaponLabels = {
    sim: "Armes courantes",
    mar: "Armes de guerre"
  };
  const armors = (trollDef.armorProf ?? ["armor:lgt"]).map((a) => armorLabels[a] ?? a);
  const weapons = (trollDef.weaponProf ?? ["sim"]).map((w) => weaponLabels[w] ?? w);
  return {
    armorText: armors.join(", "),
    weaponText: weapons.join(", ")
  };
}

function buildFeatureDocument({
  name,
  img = "icons/svg/d20-highlight.svg",
  folderId = null,
  descriptionHtml,
  chatFlavor = "",
  activityName,
  activationType = "special",
  uses = null,
  changes = null,
  effectName = null,
  flags = {}
}) {
  const activityId = foundry.utils.randomID();
  const hasUses = Boolean(uses && uses.max);

  const system = {
    description: {
      value: descriptionHtml,
      chat: ""
    },
    type: {
      value: "class",
      subtype: ""
    },
    activities: {
      [activityId]: {
        _id: activityId,
        type: "utility",
        name: activityName || name,
        activation: {
          type: activationType,
          value: 1,
          condition: ""
        },
        consumption: {
          targets: hasUses
            ? [
                {
                  type: "itemUses",
                  target: "",
                  value: "1"
                }
              ]
            : []
        },
        description: {
          chatFlavor: chatFlavor || ""
        }
      }
    }
  };

  if (hasUses) {
    system.uses = {
      spent: 0,
      max: String(uses.max),
      recovery: [
        {
          period: uses.period ?? "sr",
          type: "recoverAll"
        }
      ]
    };
  }

  const effects = [];
  if (Array.isArray(changes) && changes.length > 0) {
    effects.push({
      _id: foundry.utils.randomID(),
      name: effectName || name,
      img,
      type: "base",
      transfer: true,
      disabled: false,
      statuses: [],
      system: {
        changes: changes.map((c) => ({
          key: c.key,
          type: c.type ?? "add",
          value: String(c.value),
          phase: c.phase ?? "initial"
        }))
      }
    });
  }

  return {
    name,
    type: "feat",
    img,
    folder: folderId,
    system,
    effects,
    flags: {
      [MODULE_ID]: flags
    }
  };
}

/**
 * Paliers communs D&D 5.5 pour garantir la viabilité complète (Niveaux 1 à 20)
 * de toutes les Classes Débiles en combat, soutien et survie.
 */
export const SHARED_TROLL_FEATURES = [
  {
    key: "lv1-chance",
    level: 1,
    name: "Palier D&D (Niv. 1) : Coup de Chance d'Anomalie",
    activityName: "Activer Coup de Chance",
    img: "icons/svg/d20-highlight.svg",
    activation: "bonus",
    uses: { max: "@prof", period: "sr" },
    description:
      "Par une action bonus ou une réaction (nombre d'utilisations par repos court égal à votre bonus de maîtrise), vous ajoutez votre <strong>Dé d'Anomalie</strong> (1d4 niv. 1, 1d6 niv. 5, 1d8 niv. 9, 1d10 niv. 13, 1d12 niv. 17) à un jet d'attaque, un jet de dégâts, un test de caractéristique ou un jet de sauvegarde — parce que même l'Entrepôt refuse de vous voir rater tout le temps.",
    chatFlavor: "Vous invoquez votre Dé d'Anomalie (1d4 → 1d12) sur ce jet grâce à une anomalie statistique."
  },
  {
    key: "lv3-martial",
    level: 3,
    name: "Palier D&D (Niv. 3) : Coup d'Épaule d'Anomalie",
    activityName: "Encaisser sans Réfléchir",
    img: "icons/svg/combat.svg",
    activation: "bonus",
    uses: { max: "1", period: "sr" },
    bonusSummary: "+1 permanent aux jets d'attaque ; action bonus (1/repos court) : 1d8 + niveau PV temporaires.",
    changes: [
      { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" }
    ],
    description:
      "Votre présence chaotique sur la ligne de front devient redoutable : vous gagnez <strong>+1 permanent à tous vos jets d'attaque</strong>. De plus, une fois par repos court par une action bonus, vous gagnez un montant de <strong>PV temporaires égal à 1d8 + votre niveau de classe</strong>.",
    chatFlavor: "Gain immédiat de 1d8 + niveau de classe PV temporaires."
  },
  {
    key: "lv3-skirmisher",
    level: 3,
    name: "Palier D&D (Niv. 3) : Esquive de Couloir",
    activityName: "Manœuvre d'Esquive",
    img: "icons/svg/wing.svg",
    activation: "bonus",
    uses: null,
    bonusSummary: "+1 permanent en Initiative ; action bonus : Foncer, Se désengager ou Se cacher.",
    changes: [
      { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ],
    description:
      "Habitué à slalomer entre les caisses et les surveillants : vous gagnez <strong>+1 permanent en Initiative</strong>, et à chaque tour vous pouvez utiliser une <strong>action bonus</strong> pour effectuer l'action <em>Foncer</em>, <em>Se désengager</em> ou <em>Se cacher</em>.",
    chatFlavor: "Action bonus tactique : Foncer, Se désengager ou Se cacher."
  },
  {
    key: "lv3-support",
    level: 3,
    name: "Palier D&D (Niv. 3) : Coup de Main Improvisé",
    activityName: "Assister un Allié",
    img: "icons/svg/angel.svg",
    activation: "bonus",
    uses: { max: "@prof", period: "sr" },
    bonusSummary: "+1 permanent aux tests de compétence ; action bonus (@prof/RC) : Aider à 30 ft + Dé d'Anomalie.",
    changes: [
      { key: "system.rolls.ability.skill.bonus", type: "add", value: "+1", phase: "initial" }
    ],
    description:
      "Vous gagnez <strong>+1 permanent à tous vos tests de compétence</strong>. De plus, par une action bonus (@prof utilisations/repos court), vous effectuez l'action <em>Aider</em> envers un allié à 30 ft et lui accordez votre <strong>Dé d'Anomalie</strong> en bonus à son prochain jet d'attaque, de dégâts ou test.",
    chatFlavor: "Un allié à 30 ft reçoit l'action Aider et votre Dé d'Anomalie."
  },
  {
    key: "lv3-controller",
    level: 3,
    name: "Palier D&D (Niv. 3) : Réplique Perturbante",
    activityName: "Déstabiliser la Cible",
    img: "icons/svg/trap.svg",
    activation: "reaction",
    uses: { max: "@prof", period: "sr" },
    bonusSummary: "+1 permanent en Concentration ; réaction (@prof/RC) : -Dé d'Anomalie au jet ennemi ou 2d6 psychiques.",
    changes: [
      { key: "system.attributes.concentration.roll.bonus", type: "add", value: "+1", phase: "initial" }
    ],
    description:
      "Vous gagnez <strong>+1 permanent aux jets de Concentration</strong>. En réaction (@prof utilisations/repos court) lorsqu'une créature visible à 30 ft effectue un jet d'attaque, un test ou un jet de sauvegarde, votre remarque absurde soustrait votre <strong>Dé d'Anomalie</strong> de son jet (ou inflige 2d6 dégâts psychiques si elle rate un JS Sagesse DD 8 + maîtrise + carac. principale).",
    chatFlavor: "Soustrayez votre Dé d'Anomalie du jet ennemi à 30 ft."
  },
  {
    key: "lv5-extra-attack",
    level: 5,
    name: "Palier D&D (Niv. 5) : Attaque Supplémentaire Improbable",
    activityName: "Attaque Supplémentaire",
    img: "icons/svg/sword.svg",
    activation: "special",
    uses: null,
    description:
      "À force de tout régler en urgence, vous attaquez <strong>deux fois</strong> au lieu d'une chaque fois que vous effectuez l'action <em>Attaquer</em> durant votre tour.",
    chatFlavor: "Deux frappes par action Attaquer."
  },
  {
    key: "lv5-double-cadence",
    level: 5,
    name: "Palier D&D (Niv. 5) : Double Cadence d'Anomalie",
    activityName: "Déclencher Cadence",
    img: "icons/svg/sun.svg",
    activation: "action",
    uses: null,
    bonusSummary: "+1 permanent aux jets d'attaque, +2 permanent aux dégâts ; 1/tour : +Dé d'Anomalie en dégâts ou soutien.",
    changes: [
      { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.rolls.damage.bonus", type: "add", value: "+2", phase: "initial" }
    ],
    description:
      "Votre efficacité absurde se cristallise : vous gagnez <strong>+1 aux jets d'attaque et +2 aux dégâts</strong> de manière permanente. De plus, <strong>une fois par tour</strong> quand vous touchez avec une attaque ou utilisez l'action <em>Aider</em>, ajoutez votre <strong>Dé d'Anomalie</strong> en dégâts bonus (type au choix : contondants, psychiques ou radiants) ou offrez autant de PV temporaires à un allié à 30 ft.",
    chatFlavor: "Bonus permanent +1 attaque / +2 dégâts et Dé d'Anomalie 1/tour."
  },
  {
    key: "lv7-resilience",
    level: 7,
    name: "Palier D&D (Niv. 7) : Résilience de l'Entrepôt",
    activityName: "Réflexe de Survie",
    img: "icons/svg/shield.svg",
    activation: "reaction",
    uses: { max: "1", period: "sr" },
    bonusSummary: "+1 permanent à tous les jets de sauvegarde ; réaction (1/RC) : diviser des dégâts par 2 ou relancer un JS.",
    changes: [
      { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" }
    ],
    description:
      "Vous gagnez <strong>+1 permanent à tous vos jets de sauvegarde</strong>. De plus, en réaction (1 fois par repos court), vous pouvez soit réduire de moitié les dégâts d'une attaque qui vous touche, soit relancer un jet de sauvegarde que vous venez de rater.",
    chatFlavor: "Dégâts divisés par 2 ou relance immédiate d'un jet de sauvegarde."
  },
  {
    key: "lv9-strike",
    level: 9,
    name: "Palier D&D (Niv. 9) : Frappe d'Anomalie",
    activityName: "Impulsion d'Anomalie",
    img: "icons/svg/fire.svg",
    activation: "special",
    uses: null,
    bonusSummary: "+1 permanent aux jets d'attaque, +2 permanent aux dégâts ; 1/tour : +Dé d'Anomalie (1d8 → 1d12) aux dégâts.",
    changes: [
      { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.rolls.damage.bonus", type: "add", value: "+2", phase: "initial" }
    ],
    description:
      "Même vos attaques les plus maladroites traversent les défenses conventionnelles : vous gagnez <strong>+1 aux jets d'attaque et +2 aux dégâts</strong> de manière permanente. De plus, une fois par tour lorsque vous touchez une cible, vos coups infligent votre <strong>Dé d'Anomalie</strong> (1d8 niv. 9, 1d10 niv. 13, 1d12 niv. 17) de dégâts supplémentaires et sont comptés comme magiques.",
    chatFlavor: "Dégâts supplémentaires du Dé d'Anomalie (comptés comme magiques)."
  },
  {
    key: "lv11-surge",
    level: 11,
    name: "Palier D&D (Niv. 11) : Sursaut d'Anomalie",
    activityName: "Déclencher un Sursaut",
    img: "icons/svg/lightning.svg",
    activation: "special",
    uses: { max: "1", period: "sr" },
    description:
      "Une fois par repos court durant votre tour, vous brisez l'ordre normal des choses pour obtenir <strong>une Action supplémentaire</strong> immédiate — ou, si vous préférez soutenir vos alliés, vous accordez immédiatement à jusqu'à trois alliés à 30 ft la possibilité d'utiliser leur réaction pour frapper ou regagner <strong>2 × votre Dé d'Anomalie</strong> PV.",
    chatFlavor: "Action supplémentaire immédiate ou coordination de 3 alliés à 30 ft."
  },
  {
    key: "lv15-refusal",
    level: 15,
    name: "Palier D&D (Niv. 15) : Refus Administratif de Mourir",
    activityName: "Annuler le Décès (Dossier Incomplet)",
    img: "icons/svg/holy-shield.svg",
    activation: "special",
    uses: { max: "1", period: "lr" },
    bonusSummary: "+2 permanent aux JS contre la mort ; 1/RL : tomber à 1 PV au lieu de 0 + 2×niveau PV temporaires.",
    changes: [
      { key: "system.attributes.death.roll.bonus", type: "add", value: "+2", phase: "initial" }
    ],
    description:
      "Votre certificat de décès interdimensionnel comporte une faute de frappe bloquante : vous gagnez <strong>+2 permanent aux jets de sauvegarde contre la mort</strong>. Une fois par repos long, lorsque vous êtes réduit à 0 PV sans être tué sur le coup, vous restez à <strong>1 PV</strong> et gagnez un montant de <strong>PV temporaires égal à deux fois votre niveau</strong>.",
    chatFlavor: "Formulaire de décès rejeté : vous restez à 1 PV avec 2×niveau PV temporaires."
  },
  {
    key: "lv17-overcharge",
    level: 17,
    name: "Palier D&D (Niv. 17) : Surcharge du Système",
    activityName: "Surcharge Absolue",
    img: "icons/svg/upgrade.svg",
    activation: "special",
    uses: { max: "1", period: "sr" },
    bonusSummary: "+1 CA, +1 attaque, +2 dégâts permanents ; 1/RC : coup critique garanti ou réussite automatique.",
    changes: [
      { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" },
      { key: "system.rolls.damage.bonus", type: "add", value: "+2", phase: "initial" }
    ],
    description:
      "Votre simple existence fait surchauffer les jauges de Lumiel : vous gagnez <strong>+1 en Classe d'Armure, +1 aux jets d'attaque et +2 aux dégâts</strong> de façon permanente. De plus, une fois par repos court (sans action requise), vous pouvez transformer un jet d'attaque qui touche en <strong>Coup Critique automatique</strong>, ou transformer un test ou jet de sauvegarde raté en <strong>réussite automatique</strong>.",
    chatFlavor: "Surcharge : coup critique garanti ou réussite automatique."
  }
];

/**
 * Capacités uniques de haut niveau (Niveaux 10, 14 et Apothéose Niveau 20)
 * spécifiques à chacune des 16 Classes Débiles.
 */
export const TROLL_HIGH_LEVEL_POWERS = {
  "stagiaire-non-remunere": {
    level10: {
      name: "Sous-Traitance Mystique",
      description:
        "Par une action bonus (2 fois par repos court), vous déléguez brillamment : un allié à 30 ft ajoute votre Dé d'Anomalie à son prochain jet d'attaque ou de sauvegarde et vous recevez autant de PV temporaires pour « coordination de projet ».",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Convention Collective Interdimensionnelle",
      description:
        "Vos réflexes juridiques vous protègent (+1 CA et +1 JS Intelligence permanents). En réaction (1/repos court) quand vous ou un allié à 30 ft êtes ciblé par une attaque, vous citez l'article 12-B : l'assaillant subit un malus égal à votre modificateur d'Intelligence à son jet ou perd sa réaction.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +1 JS Intelligence",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.abilities.int.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    level20: {
      name: "CDI Légendaire (Toujours Sous-Payé)",
      description:
        "Vous devenez indéboulonnable (+2 Intelligence, +1 Tests de compétence et +1 Jets de sauvegarde permanents). Une fois par repos court par une action bonus, vous déclarez la grève générale d'étage : tous vos alliés à 30 ft gagnent l'avantage à tous leurs jets pendant 1 round et les ennemis perdent leur immunité ou résistance aux dégâts d'une de vos frappes.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 INT, +1 Compétences, +1 Jets de sauvegarde",
      changes: [
        { key: "system.abilities.int.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.ability.skill.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  "victime-truck-kun": {
    level10: {
      name: "Carambolage Contrôlé",
      description:
        "Par une action (2 fois par repos court), vous chargez jusqu'à votre vitesse en ligne droite et percutez une cible : si elle rate un JS Force (DD 8 + maîtrise + FOR ou CON), elle est projetée à 15 ft, tombe À Terre et subit +2d8 dégâts contondants.",
      activation: "action",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Carrosserie Blindée d'Acier Isekai",
      description:
        "Votre corps s'est endurci après trop d'impacts (+1 CA permanent et Résistance aux dégâts contondants). De plus, une fois par repos court en réaction, vous ignorez totalement un effet de repoussement ou d'étourdissement.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, Résistance contondant",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.traits.dr.value", type: "add", value: "bludgeoning", phase: "initial" }
      ]
    },
    level20: {
      name: "Avatar du Douze-Tonnes",
      description:
        "L'esprit de Truck-kun habite vos muscles (+2 Constitution, +2 Force et +2 Dégâts permanents). Une fois par repos court en action bonus, vous ignorez les terrains difficiles et doublez tous les dés de dégâts de vos attaques de mêlée jusqu'à la fin du tour.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CON, +2 FOR, +2 Dégâts",
      changes: [
        { key: "system.abilities.con.value", type: "add", value: "2", phase: "initial" },
        { key: "system.abilities.str.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.damage.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "marchand-de-navets": {
    level10: {
      name: "Stock Stratégique de Racines",
      description:
        "Par une action bonus (2 fois par repos court), vous lancez des navets bio miraculeusement fortifiants à jusqu'à 3 alliés à 30 ft : chacun récupère 2d6 + mod. de Charisme PV et dissipe l'état Empoisonné.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Clause de Figurant Intouchable",
      description:
        "Même au cœur de l'apocalypse, personne ne vous prend pour une priorité (+1 CA et +2 Discrétion permanents). Une fois par repos court en réaction, vous annulez un Coup Critique dirigé contre vous pour le transformer en coup normal.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 Discrétion",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Monopole Économique du Donjon",
      description:
        "Tout le multivers dépend de votre étal (+2 Charisme et +2 Persuasion permanents). Une fois par repos court par une action, vous rachetez le momentum du combat : tous vos alliés à 60 ft gagnent l'avantage aux jets d'attaque et de sauvegarde jusqu'à la fin de votre prochain tour.",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CHA, +2 Persuasion",
      changes: [
        { key: "system.abilities.cha.value", type: "add", value: "2", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "bricoleur-du-dimanche": {
    level10: {
      name: "Surcharge au Scotch Éthérique",
      description:
        "Par une action (2 fois par repos court), vous lancez un bidule fumant jusqu'à 60 ft dans une sphère de 10 ft : les cibles doivent réussir un JS Dextérité (DD 8 + maîtrise + INT) ou subir 4d6 dégâts (feu ou foudre) et voir leur vitesse réduite de moitié jusqu'à votre prochain tour.",
      activation: "action",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Blindage Improvisé qui Fume",
      description:
        "Vous soudez des plaques de récupération un peu partout (+1 CA et +2 JS Dextérité permanents). Une fois par repos court en réaction quand une attaque ou explosion vous vise, vous activez un déflecteur de fortune (+4 CA ou résistance aux dégâts élémentaires de cette attaque).",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 JS Dextérité",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.abilities.dex.save.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Chef-d'Œuvre Sans Vis ni Schéma",
      description:
        "Votre prototype impossible fonctionne par pure insolence (+2 Intelligence et +2 aux jets d'attaque permanents). Une fois par repos court par une action bonus, surchagez votre arme et celles de deux alliés pendant 1 minute : chaque frappe réussie inflige +2d6 dégâts de foudre ou force.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 INT, +2 Jets d'attaque",
      changes: [
        { key: "system.abilities.int.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.attack.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "influenceur-taverne": {
    level10: {
      name: "Direct en Tendance (1 200 Vues !)",
      description:
        "Par une action (2 fois par repos court), vous capturez l'attention d'un ennemi à 60 ft : s'il rate un JS Sagesse (DD 8 + maîtrise + CHA), il reste fasciné jusqu'à la fin de son prochain tour et toutes les attaques contre lui bénéficient de l'avantage.",
      activation: "action",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Algorithme Favorable du Système",
      description:
        "Votre rythme de diffusion impose le tempo (+1 Initiative et +1 aux jets d'attaque permanents). Une fois par repos court en réaction quand vous ou un allié à 30 ft ratez un jet d'attaque ou un test, vous réclamez un « montage favorable » et ajoutez +1d8 au jet.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 Initiative, +1 Jets d'attaque",
      changes: [
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    level20: {
      name: "Star Vérifiée Interdimensionnelle",
      description:
        "Dix millions d'âmes vous suivent sur le réseau éthérique (+2 Charisme et +2 Tests de compétence permanents). Une fois par repos court par une action bonus, vos abonnés soutiennent l'escouade : vous et tous vos alliés à 30 ft gagnez 20 PV temporaires et l'avantage sur vos attaques jusqu'à votre prochain tour.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CHA, +2 Compétences",
      changes: [
        { key: "system.abilities.cha.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.ability.skill.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "garde-fleche-genou": {
    level10: {
      name: "Posture de Guérite Inébranlable",
      description:
        "Par une action bonus (2 fois par repos court), vous refusez de céder un pouce de terrain : jusqu'au début de votre prochain tour, vous êtes immunisé aux déplacements forcés et à l'état À Terre, et votre prochaine frappe inflige +2d8 dégâts supplémentaires.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Rotule Barométrique Infatigable",
      description:
        "Votre vieux genou détecte tout avant l'heure (+1 CA et +2 Perception permanents). Vous ne pouvez plus être surpris et une fois par repos court, vous pouvez effectuer une attaque d'opportunité sans consommer votre réaction.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 Perception",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Vétéran qui Avait Vraiment Tout Vu",
      description:
        "Votre genou cesse soudain de grincer (+2 Force, +2 Constitution et +1 CA permanents). Une fois par repos court en action bonus, pendant 1 minute vous effectuez une troisième attaque avec l'action Attaquer et réduisez tous les dégâts reçus de 5.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 FOR, +2 CON, +1 CA",
      changes: [
        { key: "system.abilities.str.value", type: "add", value: "2", phase: "initial" },
        { key: "system.abilities.con.value", type: "add", value: "2", phase: "initial" },
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  "chomeur-arcanique": {
    level10: {
      name: "Déconstruction Académique du Sort",
      description:
        "En réaction (2 fois par repos court) lorsqu'une créature à 60 ft lance un sort ou active une capacité magique, vous corrigez sa formule à voix haute : elle doit réussir un JS Intelligence (DD 8 + maîtrise + INT) ou voir son effet réduit de 1d10 (ou annulé s'il s'agit d'un sort mineur/niveau 1–2).",
      activation: "reaction",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Errata de Cinquième Édition",
      description:
        "Vous démontrez par A + B que la réalité a tort (+2 Arcanes et +2 Concentration permanents). Vous pouvez utiliser votre Intelligence pour vos jets d'attaque, et 1 fois par repos court vous infligez 3d8 dégâts psychiques à une cible qui vient de rater un jet.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 Arcanes, +2 Concentration",
      changes: [
        { key: "system.skills.arc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.attributes.concentration.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Chaire Honoraire du Multivers",
      description:
        "Votre thèse obtient enfin la mention Très Honorable du Système (+2 Intelligence et +2 à tous les jets de sauvegarde permanents). Une fois par repos court par une action, vous imposez le désavantage aux jets de sauvegarde des ennemis à 60 ft pendant 1 round tandis que chaque allié récupère une capacité à repos court.",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 INT, +2 Jets de sauvegarde",
      changes: [
        { key: "system.abilities.int.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.ability.save.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "kleptomane-de-cuilleres": {
    level10: {
      name: "Tour de Passe-Passe de Cantine",
      description:
        "Par une action bonus (2 fois par repos court), après avoir attaqué ou esquivé au corps à corps, vous subtilement chipez une bourse, une clé, une composante ou déséquilibrez l'arme d'un ennemi (désavantage à sa prochaine attaque).",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Passe-Partout d'Argenterie",
      description:
        "Votre agilité dépasse l'entendement (+2 Discrétion et +1 Initiative permanents). Une fois par repos court en action bonus, vous jetez une poignée de petites cuillères étincelantes et devenez Invisible jusqu'à votre prochaine attaque ou sort.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 Discrétion, +1 Initiative",
      changes: [
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    level20: {
      name: "Grand Maître du Tiroir à Couverts",
      description:
        "Vous êtes l'ombre silencieuse du réfectoire (+2 Dextérité, +2 Initiative et +2 Escamotage permanents). Une fois par repos court en action bonus, votre prochaine attaque avec avantage inflige +4d6 dégâts supplémentaires et vous permet de vous téléporter de 30 ft dans une ombre.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 DEX, +2 Initiative, +2 Escamotage",
      changes: [
        { key: "system.abilities.dex.value", type: "add", value: "2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.slt.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "coach-bien-etre": {
    level10: {
      name: "Cure Détox de Champ de Bataille",
      description:
        "Par une action (2 fois par repos court), un allié à 30 ft récupère 3d6 + mod. de Charisme PV et se débarrasse instantanément d'un état Charmé, Effrayé ou Paralysé grâce au pouvoir du lâcher-prise.",
      activation: "action",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Aura Quantique Anti-Mauvaises-Ondes",
      description:
        "Votre sérénité douteuse rayonne (+1 à tous les jets de sauvegarde et +2 Persuasion permanents). Une fois par repos court en réaction, vous dissipez un effet de peur, de charme ou de confusion sur l'ensemble des alliés à 30 ft.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 Jets de sauvegarde, +2 Persuasion",
      changes: [
        { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Éveil Holistique Certifié (Par Vous-Même)",
      description:
        "Votre aura rayonne au sommet du campus (+2 Charisme, +2 Sagesse et +2 Médecine permanents). Une fois par repos court par une action, alignez jusqu'à 5 alliés à 60 ft : chacun récupère 4d8 PV et gagne l'avantage à toutes ses actions pendant 1 round.",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CHA, +2 SAG, +2 Médecine",
      changes: [
        { key: "system.abilities.cha.value", type: "add", value: "2", phase: "initial" },
        { key: "system.abilities.wis.value", type: "add", value: "2", phase: "initial" },
        { key: "system.skills.med.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "inspecteur-impots": {
    level10: {
      name: "Saisie Conservatoire du Butin",
      description:
        "Par une action (2 fois par repos court), vous collez un scellé administratif sur une cible à 60 ft : si elle rate un JS Sagesse (DD 8 + maîtrise + INT), elle subit un malus de -1d6 sur tous ses jets d'attaque et de dégâts jusqu'à la fin de son prochain tour.",
      activation: "action",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Majoration de Retard à 40 %",
      description:
        "Rien n'échappe à vos vérifications (+2 Investigation et +1 aux jets d'attaque permanents). Une fois par repos court en réaction lorsqu'un ennemi à 30 ft rate une attaque ou une sauvegarde, vous lui infligez 3d6 dégâts psychiques de pénalité immédiate.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 Investigation, +1 Jets d'attaque",
      changes: [
        { key: "system.skills.inv.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.rolls.attack.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    level20: {
      name: "Redressement Fiscal Divin",
      description:
        "Vous êtes l'audit ultime (+2 Intelligence, +2 Intimidation et +2 Persuasion permanents). Une fois par repos court par une action, forcez chaque ennemi à 30 ft à réussir un JS Sagesse ou être Étourdi jusqu'à la fin de votre prochain tour pendant qu'il cherche ses justificatifs.",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 INT, +2 Intimidation, +2 Persuasion",
      changes: [
        { key: "system.abilities.int.value", type: "add", value: "2", phase: "initial" },
        { key: "system.skills.itm.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "dormeur-professionnel": {
    level10: {
      name: "Somnambulisme Martial Inconscient",
      description:
        "Par une action bonus (2 fois par repos court), vous frappez en pilotage automatique sans ouvrir les yeux : votre prochaine attaque bénéficie de l'avantage et vous devenez immunisé aux états Charmé et Effrayé jusqu'à votre prochain tour.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Léthargie Blindée du Dimanche",
      description:
        "Votre esprit reste douillettement sous la couette (+1 CA permanent et Résistance aux dégâts psychiques). Une fois par repos court, même en dormant pendant un repos court vous percevez tout danger à 30 ft sans pouvoir être surpris.",
      activation: "special",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, Résistance psychique",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.traits.dr.value", type: "add", value: "psychic", phase: "initial" }
      ]
    },
    level20: {
      name: "Rêve Lucide Tout-Puissant",
      description:
        "Vous contrôlez le rêve éveillé (+2 Constitution, +2 Initiative et +2 à tous les jets de sauvegarde permanents). Une fois par repos court en action bonus, pendant 1 minute vous gagnez la résistance aux dégâts contondants/perforants/tranchants et infligez +1d10 dégâts par coup.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CON, +2 Initiative, +2 Jets de sauvegarde",
      changes: [
        { key: "system.abilities.con.value", type: "add", value: "2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.rolls.ability.save.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "complotiste-du-canard": {
    level10: {
      name: "Contre-Embuscade Prévisible",
      description:
        "En réaction (2 fois par repos court) lorsqu'un ennemi se rapproche à 30 ft ou vous cible, vous déclarez l'avoir prévu sur votre tableau en liège, reculez ou pivotez de 15 ft sans opportunité et ripostez avec une attaque bénéficiant de l'avantage.",
      activation: "reaction",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Lunettes Anti-Propagande Palmipède",
      description:
        "Personne ne peut plus vous cacher la « Vérité » (+2 Perception, +2 Perception passive et +2 Initiative permanents). Vous voyez à travers les illusions simples et détectez automatiquement les ennemis invisibles à 20 ft (1/repos court pour dissiper une illusion).",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 Perception, +2 Percep. passive, +2 Initiative",
      changes: [
        { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.prc.bonuses.passive", type: "add", value: "+2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "J'AVAIS RAISON DEPUIS LE DÉBUT !",
      description:
        "Tous les fils rouges convergent (+2 Sagesse, +2 Perception et +2 aux jets d'attaque permanents). Une fois par repos court en action bonus, révélez le complot sur jusqu'à 3 ennemis : pendant 1 minute, vos attaques contre eux obtiennent des Coups Critiques sur 19–20.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 SAG, +2 Perception, +2 Jets d'attaque",
      changes: [
        { key: "system.abilities.wis.value", type: "add", value: "2", phase: "initial" },
        { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.rolls.attack.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "heretique-du-lait": {
    level10: {
      name: "Frappe Contre-Nature du Bol Froid",
      description:
        "Par une action bonus (2 fois par repos court), votre mépris absolu de la morale matinale charge votre arme : votre prochaine attaque qui touche inflige +2d8 dégâts psychiques ou nécrotiques au choix.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Immunité au Jugement Social",
      description:
        "Aucun regard désapprobateur ne peut plus vous briser (+1 CA, +2 JS Sagesse permanents et Résistance aux dégâts psychiques). Une fois par repos court en réaction, renvoyez un malus ou un charme à son expéditeur.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 JS Sagesse, Résistance psychique",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.abilities.wis.save.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.traits.dr.value", type: "add", value: "psychic", phase: "initial" }
      ]
    },
    level20: {
      name: "Seigneur du Chaotique Pur",
      description:
        "Votre bol inversé plie les lois cosmiques (+2 Charisme, +2 Dégâts et +1 Jets de sauvegarde permanents). Une fois par repos court en action bonus, entrez en hérésie totale pendant 1 minute : une fois par tour quand vous lancez un d20 et obtenez 9 ou moins, remplacez le résultat du dé par 15.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CHA, +2 Dégâts, +1 Jets de sauvegarde",
      changes: [
        { key: "system.abilities.cha.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.damage.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.rolls.ability.save.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  "diplomate-canards": {
    level10: {
      name: "Formation en V Tactique",
      description:
        "Par une action bonus (2 fois par repos court), une escadrille spectrale de palmipèdes coordonne vos camarades : jusqu'à 4 alliés à 30 ft gagnent +1d6 à leur prochaine attaque ou sauvegarde et 10 ft de mouvement gratuit.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Passeport Diplomatique de la Faune",
      description:
        "Toutes les bêtes vous reconnaissent comme ambassadeur (+1 CA, +2 Persuasion et +2 Dressage permanents). Une fois par repos court par une action, vous imposez un cessez-le-feu à une créature à 60 ft jusqu'à la fin de son prochain tour (JS Sagesse pour résister).",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 Persuasion, +2 Dressage",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.ani.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Concile Suprême des Palmipèdes",
      description:
        "La Haute Volaille Dorée vous bénit (+2 Sagesse, +2 Tests de compétence et +2 JS Sagesse permanents). Une fois par repos court par une action, un avatar de canard colossal veille sur votre groupe pendant 1 minute : vos alliés à 30 ft ajoutent +1d8 dégâts radiants à leurs frappes et récupèrent 1d8 PV en début de tour.",
      activation: "action",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 SAG, +2 Compétences, +2 JS Sagesse",
      changes: [
        { key: "system.abilities.wis.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.ability.skill.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.abilities.wis.save.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "fondateur-startup": {
    level10: {
      name: "Série A Miraculeuse",
      description:
        "Par une action bonus (2 fois par repos court), vous distribuez des « parts préférentielles d'héroïsme » : jusqu'à 3 alliés à 30 ft reçoivent 2d8 PV temporaires et un d8 bonus pour leur prochain jet.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Disruption du Modèle Ennemi",
      description:
        "Vous anticipez chaque crise du marché donjonnier (+2 Initiative et +2 Intuition permanents). Une fois par repos court en réaction lorsqu'un adversaire attaque ou déplace votre groupe, vous « disrupterez » son action en réduisant de moitié les dégâts infligés.",
      activation: "reaction",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 Initiative, +2 Intuition",
      changes: [
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.ins.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    },
    level20: {
      name: "Licorne Cosmique (Valorisation Infinie)",
      description:
        "Votre startup vaut désormais trois donjons et demi (+2 Charisme, +2 Intelligence et +2 Tests de compétence permanents). Une fois par repos court par une action bonus, vous rachetez le champ de bataille jusqu'à votre prochain tour : vos alliés à 60 ft gagnent +2 CA et l'avantage sur toutes leurs actions.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CHA, +2 INT, +2 Compétences",
      changes: [
        { key: "system.abilities.cha.value", type: "add", value: "2", phase: "initial" },
        { key: "system.abilities.int.value", type: "add", value: "2", phase: "initial" },
        { key: "system.rolls.ability.skill.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  "rodeur-restes-froids": {
    level10: {
      name: "Embuscade devant le Réfrigérateur",
      description:
        "Par une action bonus (2 fois par repos court), votre instinct de 3 heures du matin prend le dessus : vos attaques bénéficient de l'avantage jusqu'à la fin de votre tour et votre première touche inflige +2d6 dégâts supplémentaires.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level14: {
      name: "Métabolisme de Trois Heures du Matin",
      description:
        "Plus rien d'avarie ne peut vous abattre (+1 CA, +2 Discrétion permanents et Résistance aux dégâts de poison). Une fois par repos court en action bonus, vous purgez un poison ou une maladie sur vous-même.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+1 CA, +2 Discrétion, Résistance poison",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.traits.dr.value", type: "add", value: "poison", phase: "initial" }
      ]
    },
    level20: {
      name: "Prédateur Suprême du Garde-Manger",
      description:
        "Vous atteignez le sommet de la chaîne alimentaire nocturne (+2 Constitution, +2 Dextérité et +2 Initiative permanents). Une fois par repos court en action bonus, avalez un snack cosmique : récupérez 5d8 PV et gagnez l'avantage ainsi qu'une attaque supplémentaire ce tour-ci.",
      activation: "bonus",
      uses: { max: "1", period: "sr" },
      bonusSummary: "+2 CON, +2 DEX, +2 Initiative",
      changes: [
        { key: "system.abilities.con.value", type: "add", value: "2", phase: "initial" },
        { key: "system.abilities.dex.value", type: "add", value: "2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  }
};

export function getSharedFeatureKeysForClass(trollDef) {
  const style = trollDef?.combatStyle ?? "support";
  const lv3Key = `lv3-${style}`;
  const lv5Key = style === "martial" || style === "skirmisher" ? "lv5-extra-attack" : "lv5-double-cadence";
  return {
    1: ["lv1-chance"],
    3: [lv3Key],
    5: [lv5Key],
    7: ["lv7-resilience"],
    9: ["lv9-strike"],
    11: ["lv11-surge"],
    15: ["lv15-refusal"],
    17: ["lv17-overcharge"]
  };
}

export function buildSharedTrollFeatureDocuments(folderId = null) {
  return SHARED_TROLL_FEATURES.map((def) => ({
    key: def.key,
    data: buildFeatureDocument({
      name: def.name,
      activityName: def.activityName,
      img: getSharedFeatureIcon(def.key, def.img),
      folderId,
      descriptionHtml: def.bonusSummary
        ? `<p>${def.description}</p><hr><p><strong>Effet actif D&amp;D 5.5 :</strong> ${def.bonusSummary}</p>`
        : `<p>${def.description}</p>`,
      chatFlavor: def.chatFlavor,
      activationType: def.activation,
      uses: def.uses,
      changes: def.changes ?? null,
      effectName: def.name,
      flags: {
        isTrollFeature: true,
        isSharedTrollFeature: true,
        sharedKey: def.key,
        featureLevel: def.level
      }
    })
  }));
}

export function buildTrollFeatureDocuments(trollDef, folderId = null) {
  const high = TROLL_HIGH_LEVEL_POWERS[trollDef.id];
  const entries = [];

  entries.push({
    level: 1,
    data: buildFeatureDocument({
      name: `Anomalie (Niv. 1) : ${trollDef.powerName}`,
      activityName: trollDef.powerName,
      img: getTrollFeatureIcon(trollDef.id, 1, trollDef.img),
      folderId,
      descriptionHtml: `<p><strong>${trollDef.powerName}</strong> — ${trollDef.powerDescription}</p><hr><p><strong>Effet actif du Système :</strong></p><ul><li>${trollDef.bonusText}</li><li>${trollDef.malusText}</li></ul>`,
      chatFlavor: trollDef.powerDescription,
      activationType: "action",
      uses: null,
      changes: trollDef.changes,
      effectName: `Effet d'Anomalie — ${trollDef.name}`,
      flags: {
        isTrollFeature: true,
        trollClassId: trollDef.id,
        featureLevel: 1
      }
    })
  });

  const lv2 = trollDef.level2Power;
  entries.push({
    level: 2,
    data: buildFeatureDocument({
      name: `Anomalie (Niv. 2) : ${lv2.name}`,
      activityName: lv2.name,
      img: getTrollFeatureIcon(trollDef.id, 2, "icons/svg/d20-highlight.svg"),
      folderId,
      descriptionHtml: `<p><strong>${lv2.name}</strong> — ${lv2.description}</p>`,
      chatFlavor: lv2.description,
      activationType: lv2.activation ?? "bonus",
      uses: lv2.uses ?? { max: "1", period: "sr" },
      flags: {
        isTrollFeature: true,
        trollClassId: trollDef.id,
        featureLevel: 2
      }
    })
  });

  const lv5 = trollDef.level5Power;
  entries.push({
    level: 5,
    data: buildFeatureDocument({
      name: `Anomalie (Niv. 5) : ${lv5.name}`,
      activityName: lv5.name,
      img: getTrollFeatureIcon(trollDef.id, 5, "icons/svg/lightning.svg"),
      folderId,
      descriptionHtml: `<p><strong>${lv5.name}</strong> — ${lv5.description}</p>`,
      chatFlavor: lv5.description,
      activationType: lv5.activation ?? "action",
      uses: lv5.uses ?? { max: "1", period: "sr" },
      flags: {
        isTrollFeature: true,
        trollClassId: trollDef.id,
        featureLevel: 5
      }
    })
  });

  if (high?.level10) {
    entries.push({
      level: 10,
      data: buildFeatureDocument({
        name: `Anomalie (Niv. 10) : ${high.level10.name}`,
        activityName: high.level10.name,
        img: getTrollFeatureIcon(trollDef.id, 10, "icons/svg/target.svg"),
        folderId,
        descriptionHtml: `<p><strong>${high.level10.name}</strong> — ${high.level10.description}</p>`,
        chatFlavor: high.level10.description,
        activationType: high.level10.activation ?? "bonus",
        uses: high.level10.uses ?? { max: "2", period: "sr" },
        flags: {
          isTrollFeature: true,
          trollClassId: trollDef.id,
          featureLevel: 10
        }
      })
    });
  }

  if (high?.level14) {
    entries.push({
      level: 14,
      data: buildFeatureDocument({
        name: `Anomalie (Niv. 14) : ${high.level14.name}`,
        activityName: high.level14.name,
        img: getTrollFeatureIcon(trollDef.id, 14, "icons/svg/aura.svg"),
        folderId,
        descriptionHtml: high.level14.bonusSummary
          ? `<p><strong>${high.level14.name}</strong> — ${high.level14.description}</p><hr><p><strong>Bonus actif :</strong> ${high.level14.bonusSummary}</p>`
          : `<p><strong>${high.level14.name}</strong> — ${high.level14.description}</p>`,
        chatFlavor: high.level14.description,
        activationType: high.level14.activation ?? "reaction",
        uses: high.level14.uses ?? { max: "1", period: "sr" },
        changes: high.level14.changes ?? null,
        effectName: `${high.level14.name} — ${trollDef.name}`,
        flags: {
          isTrollFeature: true,
          trollClassId: trollDef.id,
          featureLevel: 14
        }
      })
    });
  }

  if (high?.level20) {
    entries.push({
      level: 20,
      data: buildFeatureDocument({
        name: `Apothéose (Niv. 20) : ${high.level20.name}`,
        activityName: high.level20.name,
        img: getTrollFeatureIcon(trollDef.id, 20, "icons/svg/sun.svg"),
        folderId,
        descriptionHtml: high.level20.bonusSummary
          ? `<p><strong>${high.level20.name}</strong> — ${high.level20.description}</p><hr><p><strong>Bonus d'Apothéose :</strong> ${high.level20.bonusSummary}</p>`
          : `<p><strong>${high.level20.name}</strong> — ${high.level20.description}</p>`,
        chatFlavor: high.level20.description,
        activationType: high.level20.activation ?? "bonus",
        uses: high.level20.uses ?? { max: "1", period: "sr" },
        changes: high.level20.changes ?? null,
        effectName: `Apothéose : ${high.level20.name}`,
        flags: {
          isTrollFeature: true,
          trollClassId: trollDef.id,
          featureLevel: 20
        }
      })
    });
  }

  return entries;
}

export function buildTrollClassDocument(
  trollDef,
  { uniqueUuids = {}, sharedUuids = {} } = {},
  folderId = null
) {
  const weaponPrefix = getWeaponTraitPrefix();
  const weaponGrants = (trollDef.weaponProf ?? ["sim"]).map((w) => `${weaponPrefix}:${w}`);
  const armorGrants = trollDef.armorProf ?? ["armor:lgt"];
  const filteredSkillPool = (trollDef.skillPool ?? ["skills:prc", "skills:ins", "skills:ste", "skills:ath"])
    .filter((s) => s !== trollDef.traitGrant);

  const classImg = getTrollClassIcon(trollDef);
  const hpImg = getAdvancementIcon("hp", "icons/svg/aura.svg");
  const scaleImg = getAdvancementIcon("scale", "icons/svg/d20-highlight.svg");
  const savesImg = getAdvancementIcon("saves", "icons/svg/shield.svg");
  const armorImg = getAdvancementIcon("armor", "icons/svg/holy-shield.svg");
  const weaponImg = getAdvancementIcon("weapon", "icons/svg/sword.svg");
  const asiImg = getAdvancementIcon("asi", "icons/svg/upgrade.svg");

  const advancement = [
    {
      _id: foundry.utils.randomID(),
      type: "HitPoints",
      name: "Points de Vie (Anomalie)",
      title: "Points de Vie (Anomalie)",
      img: hpImg,
      icon: hpImg,
      configuration: {},
      value: {}
    },
    {
      _id: foundry.utils.randomID(),
      type: "ScaleValue",
      name: "Dé d'Anomalie",
      title: "Dé d'Anomalie",
      img: scaleImg,
      icon: scaleImg,
      configuration: {
        identifier: "anomalie",
        type: "dice",
        distance: { units: "" },
        scale: {
          1: { number: 1, faces: 4 },
          5: { number: 1, faces: 6 },
          9: { number: 1, faces: 8 },
          13: { number: 1, faces: 10 },
          17: { number: 1, faces: 12 }
        }
      },
      value: {}
    },
    {
      _id: foundry.utils.randomID(),
      type: "Trait",
      level: 1,
      name: "Jets de sauvegarde",
      title: "Jets de sauvegarde",
      img: savesImg,
      icon: savesImg,
      configuration: {
        allowReplacements: false,
        mode: "default",
        grants: trollDef.saves ?? ["saves:con", "saves:wis"],
        choices: []
      },
      value: {}
    },
    {
      _id: foundry.utils.randomID(),
      type: "Trait",
      level: 1,
      name: "Maîtrise des Armures",
      title: "Maîtrise des Armures",
      img: armorImg,
      icon: armorImg,
      configuration: {
        allowReplacements: false,
        mode: "default",
        grants: armorGrants,
        choices: []
      },
      value: {}
    },
    {
      _id: foundry.utils.randomID(),
      type: "Trait",
      level: 1,
      name: "Maîtrise des Armes",
      title: "Maîtrise des Armes",
      img: weaponImg,
      icon: weaponImg,
      configuration: {
        allowReplacements: false,
        mode: "default",
        grants: weaponGrants,
        choices: []
      },
      value: {}
    },
    {
      _id: foundry.utils.randomID(),
      type: "Trait",
      level: 1,
      name: "Compétences d'Anomalie",
      title: "Compétences d'Anomalie",
      img: classImg,
      icon: classImg,
      configuration: {
        allowReplacements: false,
        mode: "default",
        grants: [trollDef.traitGrant],
        choices: [
          {
            count: 2,
            pool: filteredSkillPool.length >= 2
              ? filteredSkillPool
              : ["skills:prc", "skills:ins", "skills:ste", "skills:ath"].filter((s) => s !== trollDef.traitGrant)
          }
        ]
      },
      value: {}
    }
  ];

  const sharedByLevel = getSharedFeatureKeysForClass(trollDef);
  const grantLevels = [1, 2, 3, 5, 7, 9, 10, 11, 14, 15, 17, 20];
  const levelFallbackIcons = {
    1: classImg,
    2: "icons/svg/d20-highlight.svg",
    3: "icons/svg/combat.svg",
    5: "icons/svg/sword.svg",
    7: "icons/svg/shield.svg",
    9: "icons/svg/fire.svg",
    10: "icons/svg/target.svg",
    11: "icons/svg/lightning.svg",
    14: "icons/svg/aura.svg",
    15: "icons/svg/holy-shield.svg",
    17: "icons/svg/upgrade.svg",
    20: "icons/svg/sun.svg"
  };

  for (const level of grantLevels) {
    const itemRefs = [];
    if (uniqueUuids[level]) {
      itemRefs.push({ uuid: uniqueUuids[level], optional: false });
    }
    for (const sKey of sharedByLevel[level] ?? []) {
      if (sharedUuids[sKey]) {
        itemRefs.push({ uuid: sharedUuids[sKey], optional: false });
      }
    }
    if (itemRefs.length === 0) continue;

    const fallbackIcon = levelFallbackIcons[level] ?? "icons/svg/d20-highlight.svg";
    const icon = level === 1 ? classImg : getAdvancementIcon(`lv${level}`, fallbackIcon);
    const advTitle = `Capacités de Niveau ${level}`;
    advancement.push({
      _id: foundry.utils.randomID(),
      type: "ItemGrant",
      level,
      name: advTitle,
      title: advTitle,
      img: icon,
      icon,
      configuration: {
        items: itemRefs,
        optional: false,
        spell: null
      },
      value: {}
    });
  }

  for (const asiLevel of [4, 8, 12, 16, 19]) {
    advancement.push({
      _id: foundry.utils.randomID(),
      type: "AbilityScoreImprovement",
      level: asiLevel,
      name: "Amélioration de caractéristiques",
      title: "Amélioration de caractéristiques",
      img: asiImg,
      icon: asiImg,
      configuration: {
        cap: 2,
        fixed: {},
        locked: [],
        max: 20,
        points: 2,
        recommendation: null
      },
      value: {}
    });
  }

  const profSummary = formatProficienciesSummary(trollDef);
  const high = TROLL_HIGH_LEVEL_POWERS[trollDef.id];
  const sharedMap = Object.fromEntries(SHARED_TROLL_FEATURES.map((f) => [f.key, f]));
  const lv3Def = sharedMap[sharedByLevel[3][0]];
  const lv5SharedDef = sharedMap[sharedByLevel[5][0]];

  const descriptionHtml = `
    <p><em>${trollDef.tagline}</em></p>
    <p>${trollDef.description}</p>
    <hr>
    <p><strong>Maîtrises &amp; Viabilité D&amp;D 5.5 (Niveaux 1–20) :</strong></p>
    <ul>
      <li><strong>Dé de vie :</strong> ${trollDef.hd}</li>
      <li><strong>Armures :</strong> ${profSummary.armorText}</li>
      <li><strong>Armes :</strong> ${profSummary.weaponText}</li>
      <li><strong>Bonus RP :</strong> ${trollDef.bonusText}</li>
      <li><strong>Malus RP :</strong> ${trollDef.malusText}</li>
      <li><strong>Dé d'Anomalie :</strong> 1d4 (Niv. 1) → 1d6 (Niv. 5) → 1d8 (Niv. 9) → 1d10 (Niv. 13) → 1d12 (Niv. 17)</li>
    </ul>
    <p><strong>Progression complète Niveaux 1 à 20 :</strong></p>
    <ul>
      <li><strong>Niv. 1 :</strong> ${trollDef.powerName} + <em>Coup de Chance d'Anomalie</em></li>
      <li><strong>Niv. 2 :</strong> ${trollDef.level2Power.name}</li>
      <li><strong>Niv. 3 :</strong> ${lv3Def?.name ?? "Spécialité d'Anomalie"}</li>
      <li><strong>Niv. 4, 8, 12, 16, 19 :</strong> Amélioration de caractéristiques (ou Don)</li>
      <li><strong>Niv. 5 :</strong> ${trollDef.level5Power.name} + <em>${lv5SharedDef?.name ?? "Palier 5"}</em></li>
      <li><strong>Niv. 7 :</strong> Résilience de l'Entrepôt (+1 Sauvegardes, Réaction défensive)</li>
      <li><strong>Niv. 9 :</strong> Frappe d'Anomalie (+1 Attaque, +2 Dégâts, +Dé d'Anomalie)</li>
      <li><strong>Niv. 10 :</strong> ${high?.level10?.name ?? "Pouvoir de palier 10"}</li>
      <li><strong>Niv. 11 :</strong> Sursaut d'Anomalie (Action supplémentaire 1/repos court)</li>
      <li><strong>Niv. 14 :</strong> ${high?.level14?.name ?? "Maîtrise d'Anomalie"}</li>
      <li><strong>Niv. 15 :</strong> Refus Administratif de Mourir (+2 JS Mort, reste à 1 PV)</li>
      <li><strong>Niv. 17 :</strong> Surcharge du Système (+1 CA/Attaque, +2 Dégâts, Critique ou Réussite auto)</li>
      <li><strong>Niv. 20 :</strong> <strong>${high?.level20?.name ?? "Apothéose Absurde"}</strong></li>
    </ul>
  `.trim();

  return {
    name: trollDef.name,
    type: "class",
    img: classImg,
    folder: folderId,
    system: {
      description: {
        value: descriptionHtml,
        chat: ""
      },
      identifier: trollDef.identifier,
      levels: 1,
      hd: {
        denomination: trollDef.hd,
        spent: 0,
        additional: ""
      },
      primaryAbility: {
        value: trollDef.primaryAbility ?? ["con"],
        all: false
      },
      spellcasting: {
        progression: "none",
        ability: "",
        preparation: {}
      },
      startingEquipment: [],
      advancement
    },
    flags: {
      [MODULE_ID]: {
        isTrollClass: true,
        trollClassId: trollDef.id,
        schemaVersion: TROLL_PACK_SCHEMA_VERSION
      }
    }
  };
}

export function buildTrollClassItems(trollDef) {
  const uniqueEntries = buildTrollFeatureDocuments(trollDef);
  const lv1Unique = uniqueEntries.find((e) => e.level === 1)?.data;
  const chanceDef = SHARED_TROLL_FEATURES[0];
  const lv1Chance = buildFeatureDocument({
    name: chanceDef.name,
    activityName: chanceDef.activityName,
    img: getSharedFeatureIcon(chanceDef.key, chanceDef.img),
    descriptionHtml: `<p>${chanceDef.description}</p>`,
    chatFlavor: chanceDef.chatFlavor,
    activationType: chanceDef.activation,
    uses: chanceDef.uses,
    flags: {
      isTrollFeature: true,
      isSharedTrollFeature: true,
      sharedKey: chanceDef.key,
      featureLevel: 1
    }
  });
  const classDoc = buildTrollClassDocument(trollDef);
  return [classDoc, ...(lv1Unique ? [lv1Unique] : []), lv1Chance];
}
