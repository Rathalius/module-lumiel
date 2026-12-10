export const TROLL_CLASSES = [
  {
    id: "stagiaire-non-remunere",
    name: "Stagiaire Non-Rémunéré de l'Entrepôt",
    identifier: "stagiaire-entrepot",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim"],
    img: "icons/svg/book.svg",
    primaryAbility: ["int", "con"],
    saves: ["saves:int", "saves:con"],
    skillPool: ["skills:inv", "skills:his", "skills:prc", "skills:ins", "skills:ste"],
    trollTags: { burnout: 4, bureaucrat: 3, overthinker: 1 },
    pairedArchetypes: ["tech", "arcane", "social"],
    pairedMemories: ["office-overtime", "cram-school"],
    tagline: "« Vos heures supplémentaires sont désormais comptabilisées en karma éthérique. »",
    description: "Vous avez refusé les arcanes pour embrasser l'art millénaire de la photocopieuse en panne et des comptes-rendus que personne ne lit.",
    bonusText: "+2 aux tests d'Investigation (trouver des failles dans les règlements et des miettes).",
    malusText: "-2 aux tests de Persuasion (personne ne respecte l'avis du stagiaire).",
    powerName: "Pause Café Stratégique",
    powerDescription: "Une fois par repos court, vous justifiez votre absence d'utilité en brandissant un gobelet fumant imaginaire.",
    level2Power: {
      name: "Invisible aux Yeux du Patron",
      description: "Lorsque vous ne faites strictement rien pendant un tour de combat ou une réunion, les ennemis vous ignorent par réflexe jusqu'à ce que vous toussiez.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Promotion Horizontale (Toujours 0 €)",
      description: "Une fois par repos court, vous déléguez votre prochaine corvée ou tâche administrative à un allié consentant en lui accordant un d6 d'encouragement passif-agressif.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:inv",
    changes: [
      { key: "system.skills.inv.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.per.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-stagiaire-cafe",
      name: "Café & Photocopieuse",
      rarity: "cursed",
      description: "A préféré un contrat de stage à durée indéterminée dans un entrepôt interdimensionnel.",
      bonusLabel: "+2 Investigation, +1 Initiative",
      changes: [
        { key: "system.skills.inv.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.attributes.init.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "victime-truck-kun",
    name: "Cascadeur Involontaire de Truck-kun",
    identifier: "cascadeur-truck-kun",
    hd: "d10",
    combatStyle: "martial",
    armorProf: ["armor:lgt", "armor:med", "armor:shl"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/hazard.svg",
    primaryAbility: ["con", "str"],
    saves: ["saves:con", "saves:str"],
    skillPool: ["skills:ath", "skills:acr", "skills:prc", "skills:itm", "skills:sur"],
    trollTags: { reckless: 4, heroComplex: 4 },
    pairedArchetypes: ["brute", "martialArts"],
    pairedMemories: ["truck-kun", "bridge-leap"],
    tagline: "« Réflexes d'esquive tardifs, mais encaissement légendaire. »",
    description: "Votre âme conserve l'empreinte cinétique d'un pare-chocs de douze tonnes. Vous foncez toujours avant de regarder des deux côtés.",
    bonusText: "+2 en Initiative (traumatisme réflexe dès qu'un bruit de klaxon retentit).",
    malusText: "-1 à la Classe d'Armure (vous attirez instinctivement les objets lourds en mouvement).",
    powerName: "Freinage d'Urgence",
    powerDescription: "Lorsqu'une attaque vous touche, vous criez « ATTENTION ! » avec deux secondes de retard. Effet dramatique garanti.",
    level2Power: {
      name: "Roulé-Boulé de Bitume",
      description: "En réaction quand vous subissez des dégâts contondants ou de chute, vous transformez votre mauvaise réception en glissade spectaculaire sur 10 ft sans provoquer d'attaque d'opportunité.",
      activation: "reaction",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Impact Non Homologué",
      description: "Une fois par repos court, vous pouvez vous jeter tête la première devant un allié à 15 ft pour encaisser le coup à sa place avec résistance aux dégâts de cette attaque.",
      activation: "reaction",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:ath",
    changes: [
      { key: "system.attributes.init.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.attributes.ac.bonus", type: "add", value: "-1", phase: "initial" }
    ],
    title: {
      id: "troll-aimant-parechocs",
      name: "Aimant à Pare-Chocs",
      rarity: "cursed",
      description: "A transformé un accident mortel en philosophie de combat.",
      bonusLabel: "+1 CA, +1 JS Constitution",
      changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "marchand-de-navets",
    name: "PNJ Marchand de Navets",
    identifier: "marchand-navets",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt", "armor:shl"],
    weaponProf: ["sim"],
    img: "icons/svg/coins.svg",
    primaryAbility: ["cha", "dex"],
    saves: ["saves:dex", "saves:cha"],
    skillPool: ["skills:ste", "skills:per", "skills:ins", "skills:slt", "skills:nat"],
    trollTags: { naive: 4, rigid: 2 },
    pairedArchetypes: ["social", "nature"],
    pairedMemories: ["ceo-fall", "sleep-bed"],
    tagline: "« Trois pièces de cuivre le kilo, négociable jusqu'à la fin du monde. »",
    description: "Tandis que vos camarades déchaînent la magie, vous incarnez le figurant de tutoriel qui pousse une charrette invisible.",
    bonusText: "+3 en Discrétion (aucun monstre ne prend la peine d'attaquer un marchand de navets).",
    malusText: "-2 en Intimidation (impossible d'être menaçant avec un poireau imaginaire).",
    powerName: "Inventaire de Tubercule",
    powerDescription: "Vous sortez systématiquement un légume douteux lors des moments dramatiques pour briser la tension.",
    level2Power: {
      name: "Dialogue de Tutoriel en Boucle",
      description: "Par une action bonus, vous répétez la même phrase commerciale trois fois d'un ton neutre ; les adversaires non intelligents hésitent à vous cibler jusqu'à votre prochain tour.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Charrette Toujours Garée Là",
      description: "Une fois par repos court, une charrette en bois pleine de navets apparaît miraculeusement à côté de vous pour offrir un abri partiel (demi-couvert) et des rations douteuses à l'équipe.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:ste",
    changes: [
      { key: "system.skills.ste.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.itm.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-kilo-navets",
      name: "C'est Combien le Kilo ?",
      rarity: "cursed",
      description: "Le Système vous a classé comme décor économique ambulant.",
      bonusLabel: "+2 Persuasion, +1 Escamotage",
      changes: [
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.slt.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "bricoleur-du-dimanche",
    name: "Bricoleur du Dimanche (Sans Notice)",
    identifier: "bricoleur-dimanche",
    hd: "d8",
    combatStyle: "controller",
    armorProf: ["armor:lgt", "armor:med"],
    weaponProf: ["sim"],
    img: "icons/svg/clockwork.svg",
    primaryAbility: ["int", "con"],
    saves: ["saves:int", "saves:con"],
    skillPool: ["skills:arc", "skills:inv", "skills:slt", "skills:per", "skills:his"],
    trollTags: { tinker: 5, reckless: 2 },
    pairedArchetypes: ["tech"],
    pairedMemories: ["all-night-gaming", "office-overtime"],
    tagline: "« Il reste trois vis sur la table, c'est que l'engin doit être plus léger. »",
    description: "L'Académie adore les ingénieurs rigoureux. Vous, vous serrez les boulons à l'oreille en espérant que rien n'explose avant mardi.",
    bonusText: "+2 en Arcanes (compréhension intuitive et hasardeuse des mécanismes).",
    malusText: "-2 aux Jets de Sauvegarde de Dextérité (quelque chose dans vos poches fume toujours).",
    powerName: "Réparation au Ruban Adhésif",
    powerDescription: "Vous affirmez avec aplomb que n'importe quel appareil en feu « tient encore largement deux heures ».",
    level2Power: {
      name: "Coup de Clé à Molette Pédagogique",
      description: "Par une action bonus, vous tapez fort sur un objet, une porte coincée ou un appareil défectueux pour le forcer à fonctionner normalement pendant 1 minute.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Pièce de Trop (Garantie Expirée)",
      description: "Une fois par repos court, vous retirez un boulon « inutile » d'un piège ou d'un automate proche, lui infligeant un dysfonctionnement comique pendant 1 round.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:arc",
    changes: [
      { key: "system.skills.arc.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.abilities.dex.save.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-trois-vis",
      name: "Il Reste 3 Vis, C'est Normal",
      rarity: "cursed",
      description: "N'a jamais lu la page 1 du manuel d'atelier.",
      bonusLabel: "+2 Arcanes, +1 Escamotage",
      changes: [
        { key: "system.skills.arc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.slt.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "influenceur-taverne",
    name: "Influenceur de Taverne (12 Abonnés)",
    identifier: "influenceur-taverne",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim"],
    img: "icons/svg/sun.svg",
    primaryAbility: ["cha", "dex"],
    saves: ["saves:cha", "saves:dex"],
    skillPool: ["skills:prf", "skills:per", "skills:dec", "skills:acr", "skills:ins"],
    trollTags: { diva: 5, scammer: 2 },
    pairedArchetypes: ["social", "divine"],
    pairedMemories: ["all-night-gaming", "ceo-fall"],
    tagline: "« Avant de lancer ce sort mortel, n'oubliez pas la cloche des notifications ! »",
    description: "Vous êtes persuadé qu'un public invisible regarde votre nouvelle vie en direct depuis votre ancien monde.",
    bonusText: "+3 en Représentation (pose théâtrale irréprochable en toute circonstance).",
    malusText: "-2 en Discrétion (vous commentez vos propres embuscades à voix haute).",
    powerName: "Placement de Produit Éthérique",
    powerDescription: "Vous interrompez un monologue de méchant pour vanter les mérites d'une potion fictive.",
    level2Power: {
      name: "Éclairage Annulaire Imaginaire",
      description: "Par une action bonus, une lueur bleutée inutilement flatteuse éclaire votre visage pendant 10 minutes, donnant l'avantage à votre prochain test de Représentation ou Persuasion.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "FAQ en Plein Donjon",
      description: "Une fois par repos court, vous forcez un adversaire qui vous comprend à perdre sa réaction à écouter une annonce sponsorisée complètement hors sujet (JS Sagesse pour résister).",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:prf",
    changes: [
      { key: "system.skills.prf.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.ste.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-pouce-bleu",
      name: "Lâche un Pouce Bleu",
      rarity: "cursed",
      description: "Cherche du réseau Wi-Fi dans les couloirs d'une académie de magie.",
      bonusLabel: "+2 Représentation, +1 Persuasion",
      changes: [
        { key: "system.skills.prf.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "garde-fleche-genou",
    name: "Ancien Aventurier (Flèche dans le Genou)",
    identifier: "garde-fleche-genou",
    hd: "d10",
    combatStyle: "martial",
    armorProf: ["armor:lgt", "armor:med", "armor:hvy", "armor:shl"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/shield.svg",
    primaryAbility: ["str", "wis"],
    saves: ["saves:str", "saves:con"],
    skillPool: ["skills:prc", "skills:itm", "skills:ins", "skills:sur", "skills:his"],
    trollTags: { stubborn: 4, gymbro: 4 },
    pairedArchetypes: ["brute", "nature"],
    pairedMemories: ["truck-kun", "sleep-bed"],
    tagline: "« J'étais un grand guerrier moi aussi, avant… enfin bref, regardez mon genou. »",
    description: "Vous commencez votre nouvelle vie avec l'obstination d'un vétéran retraité prêt à surveiller les grilles du campus.",
    bonusText: "+2 en Perception (repère les courants d'air et les fauteurs de troubles à 150 ft).",
    malusText: "-3 en Acrobaties et -2 en Athlétisme (le genou gauche grince quand il pleut).",
    powerName: "Météo Articulaire",
    powerDescription: "Vous prédisez avec une assurance absolue l'arrivée de la pluie ou d'un piège en tapotant votre rotule.",
    level2Power: {
      name: "Récit de Guérite Interminable",
      description: "Lorsque vous montez la garde pendant un repos, vous ne pouvez pas être surpris tant que vous avez quelqu'un à qui raconter vos blessures imaginaires.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Pas de Course en Boitant",
      description: "Une fois par repos court, vous ignorez votre arthrose psychosomatique et votre vitesse augmente de 10 ft pendant 1 minute, suivi de dix minutes de plaintes sonores.",
      activation: "bonus",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:prc",
    changes: [
      { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.acr.roll.bonus", type: "add", value: "-3", phase: "initial" },
      { key: "system.skills.ath.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-fleche-genou",
      name: "J'étais Aventurier Avant",
      rarity: "cursed",
      description: "A pris sa retraite avant même le niveau 2.",
      bonusLabel: "+2 Perception, +1 JS Force",
      changes: [
        { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.abilities.str.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "chomeur-arcanique",
    name: "Chômeur Arcanique (Bac+8 Non Reconnu)",
    identifier: "chomeur-arcanique",
    hd: "d6",
    combatStyle: "controller",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim"],
    img: "icons/svg/aura.svg",
    primaryAbility: ["int", "wis"],
    saves: ["saves:int", "saves:wis"],
    skillPool: ["skills:his", "skills:arc", "skills:inv", "skills:rel", "skills:ins"],
    trollTags: { nerd: 4, overthinker: 4, coldLogic: 2 },
    pairedArchetypes: ["arcane", "divine"],
    pairedMemories: ["cram-school", "office-overtime"],
    tagline: "« Je maîtrise la théorie des neuf cercles de magie. Mais personne n'embauche. »",
    description: "Vous avez analysé chaque variable du monde, sauf le chapitre pratique qui explique comment lancer de vrais sorts.",
    bonusText: "+3 en Histoire (culture académique écrasante et inutilement précise).",
    malusText: "-2 en Survie (vous connaissez l'équation de la combustion, pas comment allumer un feu).",
    powerName: "Correction Pédante",
    powerDescription: "Lorsqu'un mage lance un sort, vous signalez poliment que son accent comporte une faute de syntaxe.",
    level2Power: {
      name: "Note de Bas de Page",
      description: "En réaction quand un allié échoue à un test d'Intelligence ou de Sagesse, vous lui soufflez une citation obscure lui permettant de relancer le dé.",
      activation: "reaction",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Thèse Non Publiée de 400 Pages",
      description: "Une fois par repos court, vous assommez littéralement ou intellectuellement une cible à portée avec un exposé magistral de votre thèse, lui imposant le désavantage à son prochain jet.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:his",
    changes: [
      { key: "system.skills.his.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.sur.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-bac8-vide",
      name: "Bac+8 en Théorie du Vide",
      rarity: "cursed",
      description: "Possède un doctorat validé nulle part mais cite très bien ses sources.",
      bonusLabel: "+2 Arcanes, +1 Histoire",
      changes: [
        { key: "system.skills.arc.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.his.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "kleptomane-de-cuilleres",
    name: "Kleptomane de Cuillères en Étain",
    identifier: "kleptomane-cuilleres",
    hd: "d8",
    combatStyle: "skirmisher",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/cowled.svg",
    primaryAbility: ["dex"],
    saves: ["saves:dex", "saves:int"],
    skillPool: ["skills:slt", "skills:ste", "skills:acr", "skills:inv", "skills:dec"],
    trollTags: { petty: 4, sneaky: 4 },
    pairedArchetypes: ["shadow"],
    pairedMemories: ["all-night-gaming", "sleep-bed"],
    tagline: "« Les diamants sont tape-à-l'œil. Une petite cuillère bien équilibrée, ça c'est de l'art. »",
    description: "Vous possédez la dextérité d'un maître-voleur, entièrement consacrée aux couverts de la cantine académique.",
    bonusText: "+3 en Escamotage (disparition instantanée de tout ustensile de moins de deux cents grammes).",
    malusText: "-2 en Intuition (trop occupé à jauger l'argenterie pour lire les intentions d'autrui).",
    powerName: "Tintement Suspect",
    powerDescription: "Quand vous sprintez, vos poches produisent un doux carillon métallique qui intrigue les majordomes.",
    level2Power: {
      name: "Couverts de Secours",
      description: "Par une action bonus, vous sortez toujours la petite cuillère, fourchette ou spatule exacte pour crocheter un verrou simple ou détourner l'attention.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Pluie d'Argenterie",
      description: "Une fois par repos court, vous videz vos poches en courant : trente-sept cuillères éparpillées transforment un carré de 10 ft en terrain difficile bruyant pendant 1 minute.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:slt",
    changes: [
      { key: "system.skills.slt.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.ins.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-couverts",
      name: "Collectionneur de Couverts",
      rarity: "cursed",
      description: "A vidé trois tiroirs à argenterie avant la fin du tutoriel.",
      bonusLabel: "+2 Escamotage, +1 Discrétion",
      changes: [
        { key: "system.skills.slt.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "coach-bien-etre",
    name: "Coach Bien-Être Quantique (Non Certifié)",
    identifier: "coach-bien-etre",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim"],
    img: "icons/svg/mystery-man.svg",
    primaryAbility: ["cha", "wis"],
    saves: ["saves:cha", "saves:wis"],
    skillPool: ["skills:dec", "skills:per", "skills:prf", "skills:ins", "skills:rel"],
    trollTags: { mystic: 4, scammer: 3, diva: 2 },
    pairedArchetypes: ["divine", "martialArts", "nature"],
    pairedMemories: ["bridge-leap", "ceo-fall"],
    tagline: "« Ce dragon ne crache pas du feu, il exprime un blocage émotionnel non résolu. »",
    description: "Vous remplacez l'entraînement martial et la magie divine par des phrases inspirantes sur l'alignement intérieur.",
    bonusText: "+3 en Tromperie (aplomb mystique impossible à contredire sur le coup).",
    malusText: "-2 en Médecine (vous conseillez de respirer profondément sur une fracture ouverte).",
    powerName: "Alignement de Chakras",
    powerDescription: "Vous attribuez tous les échecs critiques de votre équipe à une mauvaise vibration ambiante.",
    level2Power: {
      name: "Respiration Holistique Imposée",
      description: "Par une action bonus, vous offrez 1d6+2 PV temporaires à un allié blessé en lui affirmant que sa blessure « n'est qu'une opportunité de croissance ».",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Séminaire de Réalignement Brutal",
      description: "Une fois par repos court, vous tenez un discours motivant de 6 secondes qui dissipe la condition Effrayé chez vos alliés tant qu'ils ne vous posent pas de question technique.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:dec",
    changes: [
      { key: "system.skills.dec.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.med.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-chakras",
      name: "Aligné sur Tes Chakras",
      rarity: "cursed",
      description: "A tenté de vendre un séminaire de développement personnel au Système lui-même.",
      bonusLabel: "+2 Tromperie, +1 JS Sagesse",
      changes: [
        { key: "system.skills.dec.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.abilities.wis.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "inspecteur-impots",
    name: "Inspecteur des Impôts de l'Entrepôt",
    identifier: "inspecteur-impots",
    hd: "d8",
    combatStyle: "controller",
    armorProf: ["armor:lgt", "armor:med"],
    weaponProf: ["sim"],
    img: "icons/svg/trap.svg",
    primaryAbility: ["int", "cha"],
    saves: ["saves:int", "saves:cha"],
    skillPool: ["skills:itm", "skills:inv", "skills:ins", "skills:his", "skills:prc"],
    trollTags: { bureaucrat: 5, rigid: 4, coldLogic: 2 },
    pairedArchetypes: ["social", "tech", "shadow"],
    pairedMemories: ["ceo-fall", "office-overtime"],
    tagline: "« Ce trésor de donjon n'a pas été déclaré sous quinzaine. »",
    description: "Même après une réincarnation, quelqu'un doit auditer les donjons et vérifier les notes de frais des aventuriers.",
    bonusText: "+3 en Intimidation (aucun monstre ne reste serein face à un tampon encreur rouge).",
    malusText: "-2 en Persuasion (personne n'a envie d'être votre ami à la cafétéria).",
    powerName: "Formulaire Cerfa-666",
    powerDescription: "Vous réclamez systématiquement un justificatif signé avant de partager un butin ou un indice.",
    level2Power: {
      name: "Mise en Demeure Tamponnée",
      description: "Par une action bonus, vous brandissez un formulaire officiel ; la prochaine créature intelligente que vous menacez subit un malus de -2 à son test opposé ou JS.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Contrôle Fiscal Inopiné",
      description: "Une fois par repos court, vous auditez le butin ou l'équipement d'un ennemi : s'il échoue à un JS Sagesse, il perd son tour à chercher frénétiquement ses factures.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:itm",
    changes: [
      { key: "system.skills.itm.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.per.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-cerfa",
      name: "Formulaire Cerfa-666",
      rarity: "cursed",
      description: "Redouté par les gobelins comme par la trésorerie de l'Académie.",
      bonusLabel: "+2 Intimidation, +1 Investigation",
      changes: [
        { key: "system.skills.itm.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.inv.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "dormeur-professionnel",
    name: "Dormeur Professionnel (Catégorie Poids Lourd)",
    identifier: "dormeur-professionnel",
    hd: "d8",
    combatStyle: "martial",
    armorProf: ["armor:lgt", "armor:med"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/aura.svg",
    primaryAbility: ["con", "str"],
    saves: ["saves:con", "saves:wis"],
    skillPool: ["skills:ath", "skills:ins", "skills:sur", "skills:med", "skills:ste"],
    trollTags: { lazy: 5, existential: 3, burnout: 2 },
    pairedArchetypes: ["nature", "martialArts"],
    pairedMemories: ["sleep-bed", "bridge-leap"],
    tagline: "« Sauver le monde peut attendre 14 heures. Avant midi, je suis juridiquement inconscient. »",
    description: "Face à l'enlèvement dimensionnel, votre priorité absolue demeure vos huit heures de sommeil et la recherche de surfaces horizontales.",
    bonusText: "+3 aux Jets de Sauvegarde de Constitution (rien ne perturbe votre léthargie, pas même le poison).",
    malusText: "-2 en Initiative (temps de démarrage cérébral estimé à deux tours complets).",
    powerName: "Micro-Sieste Tactique",
    powerDescription: "Vous êtes capable de dormir debout adossé à un mur pendant un briefing critique et d'opiner au bon moment.",
    level2Power: {
      name: "Mode Veille Profonde",
      description: "Lors d'un repos court, vous récupérez 1d8 PV supplémentaires simplement en prouvant que vous pouvez dormir n'importe où, même sur des graviers.",
      activation: "special",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Couverture Lestée Improvisée",
      description: "Une fois par repos court, vous vous enroulez dans votre cape ou un rideau : vous gagnez l'avantage sur votre prochain jet de sauvegarde de Constitution et 1d10 PV temporaires.",
      activation: "bonus",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:ath",
    changes: [
      { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.attributes.init.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-encore-5-min",
      name: "Encore 5 Minutes",
      rarity: "cursed",
      description: "A négocié une clause de sieste obligatoire avec le Système d'Éveil.",
      bonusLabel: "+2 JS Constitution, +5 PV max",
      changes: [
        { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.attributes.hp.tempmax", type: "add", value: "5", phase: "initial" }
      ]
    }
  },
  {
    id: "complotiste-du-canard",
    name: "Enquêteur Paranoïaque du Canard",
    identifier: "complotiste-canard",
    hd: "d8",
    combatStyle: "skirmisher",
    armorProf: ["armor:lgt", "armor:med"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/target.svg",
    primaryAbility: ["wis", "dex"],
    saves: ["saves:wis", "saves:int"],
    skillPool: ["skills:ins", "skills:inv", "skills:prc", "skills:ste", "skills:his"],
    trollTags: { paranoid: 5, overthinker: 3 },
    pairedArchetypes: ["shadow", "arcane"],
    pairedMemories: ["all-night-gaming", "cram-school"],
    tagline: "« Personne ne me croit, mais ce palmipède dirige l'Entrepôt depuis le début. »",
    description: "Vos réponses prouvent que vous suspectez chaque détail banal d'être un piège, un espion ou un boss caché.",
    bonusText: "+3 en Intuition (impossible de vous mentir quand vous soupçonnez déjà tout le monde).",
    malusText: "-2 en Persuasion (vos théories sur les oiseaux du campus mettent vos interlocuteurs mal à l'aise).",
    powerName: "Tableau en Liège Mental",
    powerDescription: "Vous reliez instantanément trois coïncidences sans rapport pour prouver une conspiration imaginaire.",
    level2Power: {
      name: "Fil Rouge Paranoïaque",
      description: "Par une action bonus, vous désignez une créature ou un objet suspect : vous avez l'avantage sur votre prochain test de Perception, d'Investigation ou d'attaque le concernant.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "« J'en Étais Sûr ! »",
      description: "Une fois par repos court, lorsque vous ou un allié déclenchez un piège ou subissez une attaque surprise, votre paranoïa vous accorde l'avantage au jet de sauvegarde associé.",
      activation: "reaction",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:ins",
    changes: [
      { key: "system.skills.ins.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.per.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-canard-sait-tout",
      name: "Le Canard Sait Tout",
      rarity: "cursed",
      description: "A ouvert une enquête criminelle contre la faune locale dès la session 1.",
      bonusLabel: "+2 Intuition, +2 Perception",
      changes: [
        { key: "system.skills.ins.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.prc.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  {
    id: "heretique-du-lait",
    name: "Hérétique du Lait Avant les Céréales",
    identifier: "heretique-du-lait",
    hd: "d8",
    combatStyle: "martial",
    armorProf: ["armor:lgt", "armor:med", "armor:shl"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/hazard.svg",
    primaryAbility: ["cha", "str"],
    saves: ["saves:con", "saves:cha"],
    skillPool: ["skills:itm", "skills:dec", "skills:sur", "skills:ath", "skills:arc"],
    trollTags: { chaos: 5, cursed: 5, petty: 2 },
    pairedArchetypes: ["arcane", "shadow"],
    pairedMemories: ["all-night-gaming", "truck-kun"],
    tagline: "« Les règles sociales sont une illusion. Le croquant d'abord, la morale jamais. »",
    description: "Vos choix alimentaires et comportementaux ont déclenché une alarme éthique majeure dans la matrice du Système.",
    bonusText: "+2 en Intimidation (les gens reculent d'un pas dès qu'ils apprennent vos méthodes au petit-déjeuner).",
    malusText: "-2 en Dressage (même les animaux sentent que quelque chose ne tourne pas rond chez vous).",
    powerName: "Regard Sans Remords",
    powerDescription: "Vous êtes capable de briser une convention sacrée devant témoins sans même cligner des yeux.",
    level2Power: {
      name: "Malaise Social Tactique",
      description: "Par une action bonus, vous détaillez calmement votre routine matinale : une créature à 30 ft qui vous comprend subit -1d4 sur sa prochaine attaque par pure gêne.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Aura d'Hérésie Culinaire",
      description: "Une fois par repos court, vous déclenchez une onde de choc psychologique autour de vous (JS Sagesse) ; les cibles qui échouent subissent 2d6 dégâts psychiques et ne peuvent pas s'approcher volontairement de vous pendant 1 tour.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:itm",
    changes: [
      { key: "system.skills.itm.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.ani.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-danger-petit-dej",
      name: "Danger Public du Petit-Déj",
      rarity: "cursed",
      description: "Classé menace chaotique de niveau 1 pour crimes contre la gastronomie matinale.",
      bonusLabel: "+2 Intimidation, +1 Dégâts",
      changes: [
        { key: "system.skills.itm.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.rolls.damage.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "diplomate-canards",
    name: "Diplomate des Canards de Couloir",
    identifier: "diplomate-canards",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt", "armor:shl"],
    weaponProf: ["sim"],
    img: "icons/svg/oak.svg",
    primaryAbility: ["wis", "cha"],
    saves: ["saves:wis", "saves:cha"],
    skillPool: ["skills:ani", "skills:nat", "skills:per", "skills:ins", "skills:med"],
    trollTags: { animalLover: 5, naive: 2 },
    pairedArchetypes: ["nature", "divine"],
    pairedMemories: ["sleep-bed", "bridge-leap"],
    tagline: "« Il avait l'air seul dans ce couloir gris, alors je lui ai demandé comment s'était passée sa journée. »",
    description: "Dans un monde hostile rempli d'épreuves mortelles, votre premier réflexe consiste à adopter la faune locale et à lui parler poliment.",
    bonusText: "+3 en Dressage (les bêtes, oiseaux et familiers douteux vous font immédiatement confiance).",
    malusText: "-2 en Intimidation (personne n'arrive à vous prendre au sérieux quand vous portez un canard).",
    powerName: "Médiation Palmipède",
    powerDescription: "Vous essayez systématiquement de parlementer avec les monstres affamés avant d'envisager le combat.",
    level2Power: {
      name: "Coin-Coin de Conciliation",
      description: "Par une action bonus, vous rassurez une bête ou un allié à 30 ft, obtenant l'avantage à votre prochain test de Dressage ou de Persuasion (ou rendant 1d6 PV à une créature alliée).",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Escorte de Volailles Non Sollicitée",
      description: "Une fois par repos court, trois canards ordinaires surgissent inexplicablement dans le décor et perturbent les attaques autour d'une cible (désavantage aux attaques ennemies) pendant 1 round.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:ani",
    changes: [
      { key: "system.skills.ani.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.skills.itm.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-murmureur",
      name: "Murmureur de Palmipèdes",
      rarity: "cursed",
      description: "A négocié une trêve bilatérale avec une volaille d'entrepôt.",
      bonusLabel: "+2 Dressage, +1 Persuasion",
      changes: [
        { key: "system.skills.ani.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.per.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  },
  {
    id: "fondateur-startup",
    name: "Fondateur de Start-Up Éthérique (En Faillite)",
    identifier: "fondateur-startup",
    hd: "d8",
    combatStyle: "support",
    armorProf: ["armor:lgt"],
    weaponProf: ["sim"],
    img: "icons/svg/coins.svg",
    primaryAbility: ["cha", "int"],
    saves: ["saves:cha", "saves:int"],
    skillPool: ["skills:per", "skills:dec", "skills:ins", "skills:prf", "skills:inv"],
    trollTags: { capitalist: 5, scammer: 4 },
    pairedArchetypes: ["social", "tech"],
    pairedMemories: ["ceo-fall", "office-overtime"],
    tagline: "« Ce n'est pas une défaite, c'est un pivot stratégique vers la synergie donjonnière. »",
    description: "Vous avez beau avoir perdu tout votre patrimoine en changeant de dimension, vous continuez de pitcher des concepts flous à tout le monde.",
    bonusText: "+2 en Persuasion et +2 en Tromperie (art consommé de vendre du vent avec des graphiques).",
    malusText: "-2 en Survie et -2 en Nature (incapable d'allumer un feu sans application mobile).",
    powerName: "Levée de Fonds d'Urgence",
    powerDescription: "Vous proposez aux PNJ d'investir dans votre prochaine expédition en échange de « parts symboliques ».",
    level2Power: {
      name: "Pitch Ascenseur en 6 Secondes",
      description: "Par une action bonus, vous noyez un interlocuteur sous du jargon technique creux : avantage sur votre prochain test de Tromperie ou Persuasion contre lui.",
      activation: "bonus",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Pivot Stratégique d'Équipe",
      description: "Une fois par repos court, vous hurlez « ON PIVOTE ! » et permettez à jusqu'à trois alliés à 30 ft de se déplacer de 15 ft en réaction sans provoquer d'attaque d'opportunité.",
      activation: "action",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:per",
    changes: [
      { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.dec.roll.bonus", type: "add", value: "+2", phase: "initial" },
      { key: "system.skills.sur.roll.bonus", type: "add", value: "-2", phase: "initial" },
      { key: "system.skills.nat.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-levee-fonds",
      name: "Levée de Fonds Niveau 0",
      rarity: "cursed",
      description: "A tenté de monétiser l'Entrepôt avant même d'en trouver la sortie.",
      bonusLabel: "+2 Persuasion, +2 Tromperie",
      changes: [
        { key: "system.skills.per.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.dec.roll.bonus", type: "add", value: "+2", phase: "initial" }
      ]
    }
  },
  {
    id: "rodeur-restes-froids",
    name: "Rôdeur des Restes Froids (3h du Matin)",
    identifier: "rodeur-restes-froids",
    hd: "d8",
    combatStyle: "skirmisher",
    armorProf: ["armor:lgt", "armor:med"],
    weaponProf: ["sim", "mar"],
    img: "icons/svg/item-bag.svg",
    primaryAbility: ["con", "dex"],
    saves: ["saves:con", "saves:dex"],
    skillPool: ["skills:sur", "skills:ste", "skills:prc", "skills:nat", "skills:ath"],
    trollTags: { feral: 5, goblin: 4 },
    pairedArchetypes: ["shadow", "nature", "brute"],
    pairedMemories: ["all-night-gaming", "office-overtime"],
    tagline: "« La pizza de la veille se mange froide, debout, et sans demander la permission. »",
    description: "Votre instinct de survie nocturne a surpassé toute notion de protocole. Vous survivrez à l'apocalypse grâce à une hygiène alimentaire discutable.",
    bonusText: "+3 en Survie (estomac blindé, flair nocturne et orientation infaillible vers le réfectoire).",
    malusText: "-2 aux Jets de Sauvegarde de Charisme (votre aura de 3 heures du matin décourage la bienséance).",
    powerName: "Instinct de Chasse Nocturne",
    powerDescription: "Vous identifiez immédiatement la nourriture comestible dans n'importe quelle ruine ou sac d'aventurier.",
    level2Power: {
      name: "Estomac Blindé de Minuit",
      description: "Vous avez l'avantage aux jets de sauvegarde contre l'empoisonnement et gagnez 1d6 PV temporaires quand vous avalez une ration ou potion.",
      activation: "special",
      uses: { max: "2", period: "sr" }
    },
    level5Power: {
      name: "Collation Silencieuse en Plein Chaos",
      description: "Une fois par repos court, vous sortez un reste alimentaire improbable de votre poche et regagnez 2d8 + mod. de Constitution PV en action bonus.",
      activation: "bonus",
      uses: { max: "1", period: "sr" }
    },
    traitGrant: "skills:sur",
    changes: [
      { key: "system.skills.sur.roll.bonus", type: "add", value: "+3", phase: "initial" },
      { key: "system.abilities.cha.save.roll.bonus", type: "add", value: "-2", phase: "initial" }
    ],
    title: {
      id: "troll-predateur-cuisine",
      name: "Prédateur Nocturne de Cuisine",
      rarity: "cursed",
      description: "Survit exclusivement aux restes froids et aux mauvais horaires.",
      bonusLabel: "+2 Survie, +1 Discrétion",
      changes: [
        { key: "system.skills.sur.roll.bonus", type: "add", value: "+2", phase: "initial" },
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    }
  }
];

export function getTrollClassById(id) {
  return TROLL_CLASSES.find((item) => item.id === id) ?? TROLL_CLASSES[0];
}

export function pickTrollClassForProfile({
  trollTags = {},
  archetypeScores = {},
  memoryId = null,
  realClassEntry = null,
  reasonSnippets = []
} = {}) {
  const realArch = realClassEntry?.archetype ?? null;
  let best = TROLL_CLASSES[0];
  let bestScore = -Infinity;
  let bestMatchedTags = [];

  for (const candidate of TROLL_CLASSES) {
    let score = 0;
    const matchedTags = [];

    for (const [tag, weight] of Object.entries(candidate.trollTags ?? {})) {
      const playerVal = Number(trollTags[tag] ?? 0);
      if (playerVal > 0) {
        score += playerVal * Number(weight) * 4;
        matchedTags.push(tag);
      }
    }

    if (memoryId && candidate.pairedMemories?.includes(memoryId)) {
      score += 5;
    }

    for (const arch of candidate.pairedArchetypes ?? []) {
      score += Number(archetypeScores[arch] ?? 0) * 1.5;
      if (realArch && arch === realArch) score += 2;
    }

    score += candidate.id.length * 0.01;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
      bestMatchedTags = matchedTags;
    }
  }

  const relevantReasons = [];
  for (const snippet of reasonSnippets) {
    if (!snippet?.text) continue;
    const hitsTag = bestMatchedTags.some((tag) => Number(snippet.trollTags?.[tag] ?? 0) > 0);
    if (hitsTag && !relevantReasons.includes(snippet.text)) {
      relevantReasons.push(snippet.text);
    }
    if (relevantReasons.length >= 2) break;
  }

  const matchReason = relevantReasons.length > 0
    ? `Le sujet ${relevantReasons.join(" et ")}.`
    : "Concordance comportementale anormale détectée sur l'ensemble du test.";

  return {
    ...best,
    matchReason
  };
}

export {
  SHARED_TROLL_FEATURES,
  TROLL_HIGH_LEVEL_POWERS,
  buildSharedTrollFeatureDocuments,
  buildTrollFeatureDocuments,
  buildTrollClassDocument,
  buildTrollClassItems
} from "./troll-progression.mjs";

