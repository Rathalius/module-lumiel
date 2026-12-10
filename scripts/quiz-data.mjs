export const ORIGIN_MEMORIES = [
  {
    id: "truck-kun",
    label: "J'ai sauté pour sauver un enfant qui allait se faire écraser par un camion… puis les phares blancs.",
    shortLabel: "L'enfant sauvé in extremis",
    icon: "fa-solid fa-truck-fast",
    quip: "Intervention héroïque enregistrée. Priorité absolue sur le dossier d'admission, malgré un freinage tardif.",
    title: {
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
    weights: { brute: 2, divine: 2 },
    trollTags: { reckless: 2, heroComplex: 2 },
    reasonTag: "s'est jeté devant un poids lourd sans regarder à droite"
  },
  {
    id: "office-overtime",
    label: "Il était tard au bureau. Un dernier dossier… et l'écran s'est figé.",
    shortLabel: "Heures supplémentaires tardives",
    icon: "fa-solid fa-briefcase",
    quip: "Décès constaté devant un tableur non sauvegardé. L'Académie remercie votre dévouement gratuit.",
    title: {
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
    weights: { tech: 2, arcane: 1 },
    trollTags: { burnout: 3, bureaucrat: 1 },
    reasonTag: "n'a pas lâché son dossier de bureau même après minuit"
  },
  {
    id: "ceo-fall",
    label: "J'étais riche, PDG ou influent… et le sol s'est dérobé sous mes mocassins.",
    shortLabel: "Fortune passée & chute brutale",
    icon: "fa-solid fa-building",
    quip: "Votre capital financier n'a pas passé la douane interdimensionnelle. Solde actuel : zéro pièce de cuivre.",
    title: {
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
    weights: { social: 2, shadow: 1 },
    trollTags: { capitalist: 3, diva: 1 },
    reasonTag: "a tenté d'importer son statut de PDG dans un entrepôt vide"
  },
  {
    id: "all-night-gaming",
    label: "Une nuit blanche de plus devant mon écran… « Allez, une dernière partie ».",
    shortLabel: "Nuit blanche de joueur",
    icon: "fa-solid fa-gamepad",
    quip: "Sujet déjà familier avec les barres de vie et l'optimisation douteuse. Surveillance anti-triche activée.",
    title: {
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
    weights: { arcane: 1, shadow: 1, tech: 1 },
    trollTags: { nerd: 2, lazy: 1, chaos: 1 },
    reasonTag: "a enchaîné une nuit blanche supplémentaire devant un écran"
  },
  {
    id: "cram-school",
    label: "Des cours particuliers interminables, des fiches partout… jusqu'au trou noir.",
    shortLabel: "Cours particuliers & révisions",
    icon: "fa-solid fa-book-open",
    quip: "Transition fluide : vous quittez une salle d'examen pour intégrer une autre académie.",
    title: {
      id: "etudiant-surmene",
      name: "Major des Cours Particuliers",
      rarity: "common",
      description: "A tellement révisé avant son départ qu'il continue de prendre des notes mentales pendant la fin du monde.",
      bonusLabel: "+1 Arcanes, +1 Histoire",
      changes: [
        { key: "system.skills.arc.roll.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.skills.his.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    weights: { arcane: 2, tech: 1 },
    trollTags: { nerd: 3, overthinker: 2 },
    reasonTag: "prend encore des notes mentales sous pression"
  },
  {
    id: "bridge-leap",
    label: "J'étais au bord du gouffre, sur ce pont. J'ai sauté… puis cet entrepôt.",
    shortLabel: "Le saut depuis le pont",
    icon: "fa-solid fa-water",
    quip: "L'ancien monde était rompu. Ici, le Système vous ouvre une nouvelle ligne de vie sans poser de questions.",
    title: {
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
    weights: { martialArts: 2, nature: 1 },
    trollTags: { existential: 3, stubborn: 1 },
    reasonTag: "a traversé le voile après avoir touché le fond"
  },
  {
    id: "sleep-bed",
    label: "Je suis simplement allé me coucher après une journée normale.",
    shortLabel: "Endormi dans son lit",
    icon: "fa-solid fa-bed",
    quip: "Transfert nocturne par erreur d'adressage administratif. Aucune réclamation ne sera traitée.",
    title: {
      id: "reveur-pyjama",
      name: "Arrivé en Pyjama",
      rarity: "common",
      description: "S'est couché normalement et s'est réveillé dans un entrepôt interdimensionnel. Service client déplorable.",
      bonusLabel: "+1 Discrétion, +1 JS Constitution",
      changes: [
        { key: "system.skills.ste.roll.bonus", type: "add", value: "+1", phase: "initial" },
        { key: "system.abilities.con.save.roll.bonus", type: "add", value: "+1", phase: "initial" }
      ]
    },
    weights: { nature: 2, divine: 1 },
    trollTags: { lazy: 3, naive: 1 },
    reasonTag: "a été kidnappé en plein sommeil sans préavis"
  }
];

export const QUIZ_QUESTIONS = [
  {
    id: "q1-vending-machine",
    title: "Calibrage #01 : Le Distributeur",
    prompt: "Dans le hall désert d'une gare, la dernière barre chocolatée reste coincée à deux centimètres du bord dans le distributeur. Personne ne regarde. Que faites-vous ?",
    options: [
      {
        id: "q1-shake",
        text: "Je secoue la machine d'un coup sec d'épaule jusqu'à ce qu'elle cède.",
        weights: { brute: 3, martialArts: 1 },
        trollTags: { reckless: 2, gymbro: 2 },
        reasonTag: "a réglé un problème mécanique à coups d'épaule",
        systemQuip: "Force brute appliquée à l'électroménager. Gravité : 1, distributeur : 0."
      },
      {
        id: "q1-spiral",
        text: "J'observe l'angle de la spirale métallique et je tapote exactement au point de vibration.",
        weights: { tech: 3, arcane: 2 },
        trollTags: { tinker: 2, overthinker: 1 },
        reasonTag: "a calculé la fréquence de résonance d'une spirale à friandises",
        systemQuip: "Calcul de résonance effectué pour 180 kilocalories. Précision suspecte."
      },
      {
        id: "q1-flap",
        text: "Je glisse habilement l'avant-bras dans la trappe anti-vol pour la récupérer sans payer une deuxième fois.",
        weights: { shadow: 3, martialArts: 1 },
        trollTags: { sneaky: 3, petty: 2 },
        reasonTag: "n'a aucune honte à cambrioler une trappe de distributeur",
        systemQuip: "Souplesse articulaire et éthique élastique notées au dossier."
      },
      {
        id: "q1-buy-two",
        text: "J'achète l'article juste au-dessus pour que son poids fasse tomber les deux d'un coup.",
        weights: { social: 2, arcane: 2, tech: 1 },
        trollTags: { capitalist: 3 },
        reasonTag: "a investi du capital supplémentaire pour doubler son rendement chocolaté",
        systemQuip: "Logique d'investissement à haut risque validée."
      },
      {
        id: "q1-postit",
        text: "Je laisse un petit mot poli sur la vitre pour prévenir l'agent de maintenance et je m'en vais.",
        weights: { divine: 3, nature: 1 },
        trollTags: { bureaucrat: 2, naive: 2 },
        reasonTag: "a rédigé un courrier administratif à une machine",
        systemQuip: "Niveau de civisme irréprochable. Taux de frustration refoulée : inconnu."
      },
      {
        id: "q1-stare",
        text: "Je m'assois par terre devant la vitre et je la fixe en silence en attendant que la physique se corrige.",
        weights: { nature: 2, social: 1 },
        trollTags: { lazy: 3, existential: 2 },
        reasonTag: "a attendu que la gravité négocie toute seule",
        systemQuip: "Patience cosmique ou abandon total. Le Système hésite."
      }
    ]
  },
  {
    id: "q2-two-doors",
    title: "Éthique #02 : Les Deux Portes",
    prompt: "Un bâtiment s'embrase. Derrière la porte de gauche, un inconnu appelle à l'aide. Derrière la porte de droite se trouve une mallette médicale scellée capable de sauver dix personnes plus tard. Vous n'avez le temps que pour une porte.",
    options: [
      {
        id: "q2-left",
        text: "La porte de gauche, sans hésiter. On sauve la personne réelle devant soi, pas une statistique.",
        weights: { divine: 3, brute: 2 },
        trollTags: { heroComplex: 3, reckless: 1 },
        reasonTag: "fonce toujours vers les cris sans lire les petites lignes",
        systemQuip: "Empathie prioritaire enregistrée. Probabilité de survie personnelle : modeste."
      },
      {
        id: "q2-right",
        text: "La mallette à droite. C'est terrible, mais dix vies pèsent mathématiquement plus lourd qu'une seule.",
        weights: { arcane: 3, tech: 2 },
        trollTags: { coldLogic: 3, bureaucrat: 1 },
        reasonTag: "a sorti une calculatrice morale au milieu d'un incendie",
        systemQuip: "Calcul utilitariste froid validé. Aucune larme détectée."
      },
      {
        id: "q2-both",
        text: "J'enfonce la porte de gauche, je charge l'inconnu sur mon épaule et je tente quand même de forcer la droite.",
        weights: { brute: 3, martialArts: 2 },
        trollTags: { gymbro: 2, stubborn: 3 },
        reasonTag: "refuse d'accepter les limites d'un scénario binaire",
        systemQuip: "Refus obstiné des contraintes du test. Très mauvaise nouvelle pour vos articulations."
      },
      {
        id: "q2-voice",
        text: "Je prends la mallette à droite tout en hurlant des instructions claires à travers le mur pour guider l'inconnu vers la fenêtre.",
        weights: { social: 3, divine: 1 },
        trollTags: { scammer: 1, overthinker: 2 },
        reasonTag: "a essayé d'optimiser un dilemme tragique en multitâche",
        systemQuip: "Coordination sous pression élevée. Vous parlez beaucoup pendant les catastrophes."
      },
      {
        id: "q2-observe",
        text: "Je prends cinq secondes pour lire le tirage de la fumée et trouver un passage moins exposé entre les deux pièces.",
        weights: { nature: 3, martialArts: 2 },
        trollTags: { overthinker: 2 },
        reasonTag: "analyse la ventilation avant de traverser un mur de flammes",
        systemQuip: "Sang-froid clinique face à l'urgence."
      },
      {
        id: "q2-trap",
        text: "Ce dilemme est trop théâtral pour être honnête. Je vérifie s'il n'y a pas une issue cachée ou un piège derrière moi.",
        weights: { shadow: 3, arcane: 1 },
        trollTags: { paranoid: 4 },
        reasonTag: "a soupçonné un complot au cœur d'un exercice moral",
        systemQuip: "Méfiance pathologique envers les scénarios dramatiques confirmée."
      }
    ]
  },
  {
    id: "q3-breakfast",
    title: "Formulaire 12-B : Le Petit-Déjeuner",
    prompt: "Le protocole d'admission exige une donnée biométrique capitale : comment consommez-vous un bol de céréales à sept heures du matin ?",
    options: [
      {
        id: "q3-cereal-first",
        text: "Les céréales d'abord, puis le lait. Comme un être civilisé qui respecte l'ordre naturel des choses.",
        weights: { divine: 2, brute: 1, martialArts: 1 },
        trollTags: { rigid: 2 },
        reasonTag: "respecte scrupuleusement l'ordre officiel des céréales",
        systemQuip: "Conformité alimentaire : 100 %. Sujet rassurant mais prévisible."
      },
      {
        id: "q3-milk-first",
        text: "Le lait froid d'abord, puis les céréales par petites poignées pour qu'elles restent croquantes.",
        weights: { arcane: 2, tech: 2 },
        trollTags: { chaos: 4, cursed: 3 },
        reasonTag: "a versé le lait avant les céréales sans aucun remords",
        systemQuip: "Alerte : le sujet verse le lait avant les céréales. Niveau de danger moral réévalué."
      },
      {
        id: "q3-dry",
        text: "À même la boîte en carton, sèches, debout dans le noir devant l'évier.",
        weights: { shadow: 2, nature: 2 },
        trollTags: { feral: 3, burnout: 2 },
        reasonTag: "mange des céréales sèches debout dans le noir",
        systemQuip: "Instinct de survie brut. Aucun ustensile nécessaire."
      },
      {
        id: "q3-coffee",
        text: "Je saute les céréales : un café noir brûlant et une remise en question silencieuse de mon réveil.",
        weights: { tech: 2, social: 1, arcane: 1 },
        trollTags: { burnout: 3, bureaucrat: 1 },
        reasonTag: "fonctionne exclusivement à la caféine et au désespoir",
        systemQuip: "Carburant de bureau détecté. Tolérance élevée à l'amertume."
      },
      {
        id: "q3-proper",
        text: "Je prépare un vrai petit-déjeuner chaud et équilibré. La journée commence bien ou ne commence pas.",
        weights: { divine: 2, nature: 2, social: 1 },
        trollTags: { diva: 2 },
        reasonTag: "exige un petit-déjeuner gastronomique en pleine urgence",
        systemQuip: "Discipline domestique supérieure à la moyenne des réincarnés."
      },
      {
        id: "q3-leftovers",
        text: "Une part de pizza froide ou les restes de la veille attrapés au vol.",
        weights: { brute: 2, shadow: 1 },
        trollTags: { goblin: 3, feral: 2, lazy: 1 },
        reasonTag: "considère la pizza froide comme un repas du matin",
        systemQuip: "Métabolisme opportuniste de catégorie gobeline."
      }
    ]
  },
  {
    id: "q4-power-source",
    title: "Structure #04 : L'Origine de la Maîtrise",
    prompt: "Si un monde étranger devait vous accorder une véritable compétence exceptionnelle, d'où voudriez-vous qu'elle vienne pour pouvoir vous regarder dans un miroir ?",
    options: [
      {
        id: "q4-sweat",
        text: "Uniquement de mon corps, de la sueur et des coups encaissés jusqu'à devenir inébranlable.",
        weights: { brute: 3, martialArts: 3 },
        trollTags: { gymbro: 2, stubborn: 2 },
        reasonTag: "refuse toute aide qui ne laisse pas de courbatures",
        systemQuip: "Purisme physique validé. Aucune allergie aux efforts prolongés."
      },
      {
        id: "q4-laws",
        text: "De la compréhension patiente des lois cachées du monde, jusqu'à pouvoir les réécrire à ma guise.",
        weights: { arcane: 4 },
        trollTags: { nerd: 2, overthinker: 2 },
        reasonTag: "veut lire le code source de l'univers avant d'agir",
        systemQuip: "Ambition théorique élevée. Risque d'hybris académique : 84 %."
      },
      {
        id: "q4-craft",
        text: "De ce que mes mains conçoivent, réparent ou assemblent : un outil fiable vaut mieux qu'un miracle.",
        weights: { tech: 4 },
        trollTags: { tinker: 3 },
        reasonTag: "ne fait confiance qu'aux objets qu'il a démontés lui-même",
        systemQuip: "Matérialisme pragmatique enregistré. L'atelier attend vos plans."
      },
      {
        id: "q4-oath",
        text: "D'une conviction profonde ou d'un lien sincère envers ce que je décide de protéger.",
        weights: { divine: 4, nature: 1 },
        trollTags: { heroComplex: 2, mystic: 1 },
        reasonTag: "puise sa force dans ses serments solennels",
        systemQuip: "Résonance morale claire. Attention à ne pas devenir insupportable."
      },
      {
        id: "q4-instinct",
        text: "De l'instinct pur, de l'observation silencieuse et de la capacité à survivre là où les autres craquent.",
        weights: { nature: 3, shadow: 3 },
        trollTags: { feral: 2, sneaky: 1 },
        reasonTag: "se fie davantage à son flair qu'aux règlements",
        systemQuip: "Adaptabilité sauvage détectée."
      },
      {
        id: "q4-leverage",
        text: "De l'influence, de la parole, ou d'un accord avantageux — peu importe l'origine tant que je garde la main.",
        weights: { social: 3, arcane: 2, shadow: 1 },
        trollTags: { scammer: 3, capitalist: 2 },
        reasonTag: "voit le pouvoir comme un contrat à négocier",
        systemQuip: "Sens des affaires et souplesse morale parfaitement compatibles."
      }
    ]
  },
  {
    id: "q5-the-duck",
    title: "Adaptation #05 : Le Canard",
    prompt: "Au milieu d'un couloir gris de l'Entrepôt, un canard parfaitement ordinaire se tient devant vous et vous fixe sans bouger. L'atmosphère est étrangement lourde. Votre réaction ?",
    options: [
      {
        id: "q5-avoid",
        text: "Je fais un grand détour le long du mur sans croiser son regard. C'est clairement un boss niveau 99 déguisé.",
        weights: { shadow: 2, arcane: 2 },
        trollTags: { paranoid: 3, nerd: 2 },
        reasonTag: "a traité un simple canard comme un boss secret niveau 99",
        systemQuip: "Traumatisme vidéoludique avancé. Le canard apprécie votre respect."
      },
      {
        id: "q5-talk",
        text: "Je m'accroupis doucement et je lui parle d'une voix calme pour voir s'il a faim ou s'il est perdu.",
        weights: { nature: 3, divine: 2 },
        trollTags: { animalLover: 4, naive: 2 },
        reasonTag: "a engagé une conversation empathique avec un palmipède",
        systemQuip: "Le canard cligne lentement des paupières. Affinité faunique confirmée."
      },
      {
        id: "q5-adopt",
        text: "Je le prends tranquillement sous mon bras et je continue mon chemin. C'est mon compagnon d'aventure maintenant.",
        weights: { brute: 2, social: 2 },
        trollTags: { chaos: 3, goblin: 2, animalLover: 1 },
        reasonTag: "a adopté sans consentement un canard de couloir",
        systemQuip: "Le canard n'a pas opposé de résistance. Vol de mobilier vivant toléré."
      },
      {
        id: "q5-inspect",
        text: "J'observe ses plumes à distance pour vérifier s'il projette une ombre normale ou s'il cache une soudure.",
        weights: { tech: 3, arcane: 2 },
        trollTags: { paranoid: 3, tinker: 2, overthinker: 1 },
        reasonTag: "a inspecté les soudures d'un oiseau parfaitement normal",
        systemQuip: "Contrôle qualité effectué : plumes 100 % organiques, zéro engrenage."
      },
      {
        id: "q5-badge",
        text: "Je lui demande poliment son nom et son badge d'accès avant de le laisser passer.",
        weights: { social: 2, divine: 1 },
        trollTags: { bureaucrat: 4, rigid: 2 },
        reasonTag: "a réclamé un badge administratif à un canard",
        systemQuip: "Le canard n'a pas de badge. Procès-verbal enregistré dans le vide."
      },
      {
        id: "q5-stare-contest",
        text: "Je me plante devant lui et je le fixe en retour sans cligner des yeux. Hors de question de céder le passage.",
        weights: { martialArts: 3, brute: 2 },
        trollTags: { stubborn: 4 },
        reasonTag: "a disputé un duel de regard contre un canard pendant trois minutes",
        systemQuip: "Duel psychologique de trois minutes. Égalité technique avec la volaille."
      }
    ]
  },
  {
    id: "q6-the-lie",
    title: "Rupture #06 : Le Mensonge",
    prompt: "Vous découvrez qu'une personne en qui vous aviez confiance vous ment droit dans les yeux pour protéger son propre intérêt. Comment réagissez-vous sur le moment ?",
    options: [
      {
        id: "q6-confront",
        text: "Je l'interromps net et je pose les faits sur la table devant tout le monde. Qu'elle assume.",
        weights: { brute: 2, divine: 3 },
        trollTags: { heroComplex: 1, rigid: 2 },
        reasonTag: "exige la vérité frontale au risque de tout faire exploser",
        systemQuip: "Directivité frontale élevée. Diplomatie optionnelle."
      },
      {
        id: "q6-silent-proof",
        text: "Je hoche la tête comme si de rien n'était, et je note chaque détail pour assembler des preuves irréfutables.",
        weights: { shadow: 3, tech: 2 },
        trollTags: { coldLogic: 2, paranoid: 2 },
        reasonTag: "a ouvert un dossier secret avec horodatage contre ses proches",
        systemQuip: "Patience froide et archivage méticuleux enregistrés."
      },
      {
        id: "q6-understand",
        text: "Je cherche d'abord à comprendre de quoi elle a peur : on ment rarement sans une raison cachée.",
        weights: { divine: 2, nature: 2, social: 2 },
        trollTags: { mystic: 2, naive: 1 },
        reasonTag: "tente de psychanalyser les gens en pleine trahison",
        systemQuip: "Lecture émotionnelle fine. Risque de pardon naïf : modéré."
      },
      {
        id: "q6-flip",
        text: "Je fais mine de la croire à 100 % et j'utilise son propre mensonge pour obtenir ce que je veux.",
        weights: { social: 3, shadow: 2 },
        trollTags: { scammer: 3, diva: 1 },
        reasonTag: "transforme les trahisons en levier de négociation",
        systemQuip: "Machiavélisme fonctionnel validé."
      },
      {
        id: "q6-walk-away",
        text: "Je ne fais aucun scandale : je coupe simplement la confiance à la racine et je trace ma route.",
        weights: { martialArts: 3, nature: 2 },
        trollTags: { existential: 2, stubborn: 1 },
        reasonTag: "coupe les ponts dans un silence glacial",
        systemQuip: "Détachement net. Aucune énergie gaspillée en reproches."
      },
      {
        id: "q6-backup",
        text: "Je recalcule immédiatement mon plan B pour ne plus jamais dépendre de cette personne.",
        weights: { arcane: 3, tech: 2 },
        trollTags: { overthinker: 2, coldLogic: 2 },
        reasonTag: "maintient quatre plans de secours en permanence",
        systemQuip: "Redondance stratégique maximale."
      }
    ]
  },
  {
    id: "q7-flatpack",
    title: "Coordination #07 : Le Meuble en Kit",
    prompt: "Vous devez monter une immense étagère avec quatre inconnus. La notice est rédigée dans une langue morte et il manque visiblement une vis essentielle.",
    options: [
      {
        id: "q7-eyeball",
        text: "Je jette la notice par-dessus mon épaule et j'assemble le tout à l'instinct. On verra bien si ça tient.",
        weights: { brute: 3, nature: 1 },
        trollTags: { tinker: 2, reckless: 2 },
        reasonTag: "monte les meubles sans notice en espérant que ça tienne",
        systemQuip: "Confiance aveugle dans le hasard structurel."
      },
      {
        id: "q7-improvise",
        text: "Je trie toute la quincaillerie par taille et je bricole une cale solide de remplacement avec les moyens du bord.",
        weights: { tech: 4 },
        trollTags: { tinker: 4 },
        reasonTag: "finit toujours avec des pièces en trop mais une solution maison",
        systemQuip: "Ingéniosité manuelle confirmée. Trois vis restantes non identifiées."
      },
      {
        id: "q7-hype",
        text: "Je mets de la musique, je distribue les rôles et je motive les troupes pendant qu'ils serrent les boulons.",
        weights: { social: 4 },
        trollTags: { diva: 3, scammer: 1 },
        reasonTag: "a supervisé le montage d'un meuble les mains dans les poches",
        systemQuip: "Leadership délégué avec brio. Zéro ampoule aux mains."
      },
      {
        id: "q7-mediate",
        text: "Je calme celui qui s'énerve sur la planche B et je déchiffre les pictogrammes pour garder le groupe soudé.",
        weights: { divine: 3, arcane: 2 },
        trollTags: { bureaucrat: 2 },
        reasonTag: "a servi de médiateur de crise devant des planches en pin",
        systemQuip: "Soutien psychologique de chantier validé."
      },
      {
        id: "q7-hide-screw",
        text: "J'ai repéré la vis manquante sous le tapis depuis dix minutes, mais j'attends de voir qui va paniquer en premier.",
        weights: { shadow: 3, arcane: 1 },
        trollTags: { petty: 4, chaotic: 1, sneaky: 2 },
        reasonTag: "a caché une vis pour observer la psychologie du groupe",
        systemQuip: "Observation sadique à des fins scientifiques. Intéressant."
      },
      {
        id: "q7-solo-corner",
        text: "Je prends la partie la plus pénible dans mon coin et je la termine en silence pendant que les autres débattent.",
        weights: { martialArts: 3, nature: 2 },
        trollTags: { burnout: 2, stubborn: 1 },
        reasonTag: "préfère porter tout le poids seul plutôt que subir une réunion",
        systemQuip: "Efficacité silencieuse. Allergie modérée aux réunions."
      }
    ]
  },
  {
    id: "q8-refuse-to-lose",
    title: "Mesure Finale #08 : Ce que vous refusez de perdre",
    prompt: "Vous avez déjà tout laissé derrière vous en arrivant dans cet entrepôt. S'il ne reste qu'une chose que vous refusez absolument d'abandonner ici, quelle est-elle ?",
    options: [
      {
        id: "q8-will",
        text: "Ma volonté de protéger ceux qui comptent, même si je dois encaisser le choc en premier.",
        weights: { brute: 2, divine: 3 },
        trollTags: { heroComplex: 2, reckless: 1 },
        reasonTag: "refuse de céder son instinct de bouclier humain",
        systemQuip: "Constance morale mesurée. Archivage final en cours."
      },
      {
        id: "q8-curiosity",
        text: "Ma curiosité : tant que je peux apprendre, comprendre et expérimenter, je reste vivant.",
        weights: { arcane: 3, tech: 2 },
        trollTags: { nerd: 2, overthinker: 1 },
        reasonTag: "considère un enlèvement dimensionnel comme un sujet d'étude",
        systemQuip: "Soif de savoir supérieure à l'instinct de conservation."
      },
      {
        id: "q8-freedom",
        text: "Ma liberté d'aller où je veux sans jamais me laisser enfermer par personne.",
        weights: { shadow: 2, nature: 2, martialArts: 2 },
        trollTags: { feral: 2, sneaky: 1 },
        reasonTag: "refuse catégoriquement toute autorité supérieure",
        systemQuip: "Indice d'insubordination : prometteur pour la vie étudiante."
      },
      {
        id: "q8-panache",
        text: "Ma dignité et mon panache : quitte à tout recommencer à zéro, autant marquer les esprits.",
        weights: { social: 3, arcane: 1 },
        trollTags: { diva: 3, capitalist: 1 },
        reasonTag: "place son style personnel au-dessus de sa propre survie",
        systemQuip: "Ego intact malgré la perte d'état civil."
      },
      {
        id: "q8-humanity",
        text: "Mon humanité et la faculté de rester moi-même malgré les règles absurdes de ce monde.",
        weights: { divine: 2, nature: 2, martialArts: 1 },
        trollTags: { existential: 2, animalLover: 1 },
        reasonTag: "tient à rester humain dans un monde plein de statistiques",
        systemQuip: "Ancrage identitaire solide. Le Système prend note."
      },
      {
        id: "q8-sleep",
        text: "Mes huit heures de sommeil. Si ce nouveau monde me réveille à l'aube pour tuer des rats, je fais grève.",
        weights: { social: 1, nature: 1 },
        trollTags: { lazy: 5, burnout: 3 },
        reasonTag: "a exigé huit heures de sommeil garanties par contrat",
        systemQuip: "Clause syndicale non prise en charge par la magie. Bonne chance."
      }
    ]
  }
];

export const KNOWN_CLASS_PROFILES = {
  barbarian: {
    weights: { brute: 5, nature: 1 },
    archetype: "brute",
    quip: "Approche directe et résistance hors norme. Là où d'autres calculent les probabilités, vous passez à travers le mur."
  },
  barbare: {
    weights: { brute: 5, nature: 1 },
    archetype: "brute",
    quip: "Approche directe et résistance hors norme. Là où d'autres calculent les probabilités, vous passez à travers le mur."
  },
  fighter: {
    weights: { brute: 4, martialArts: 2 },
    archetype: "brute",
    quip: "Polyvalence martiale exemplaire. Zéro détour inutile : discipline, précision et cadence d'attaque soutenue."
  },
  guerrier: {
    weights: { brute: 4, martialArts: 2 },
    archetype: "brute",
    quip: "Polyvalence martiale exemplaire. Zéro détour inutile : discipline, précision et cadence d'attaque soutenue."
  },
  paladin: {
    weights: { divine: 4, brute: 3, social: 2 },
    archetype: "divine",
    quip: "Un rempart guidé par une conviction inébranlable — et capable de transformer ses serments en châtiment lumineux."
  },
  monk: {
    weights: { martialArts: 5, shadow: 1 },
    archetype: "martialArts",
    quip: "Maîtrise corporelle totale. Vos propres poings et votre mobilité rendent la majorité des armes superflues."
  },
  moine: {
    weights: { martialArts: 5, shadow: 1 },
    archetype: "martialArts",
    quip: "Maîtrise corporelle totale. Vos propres poings et votre mobilité rendent la majorité des armes superflues."
  },
  rogue: {
    weights: { shadow: 5, social: 1 },
    archetype: "shadow",
    quip: "Précision chirurgicale, esquive et opportunités saisies au vol. Votre dossier note déjà deux objets disparus."
  },
  roublard: {
    weights: { shadow: 5, social: 1 },
    archetype: "shadow",
    quip: "Précision chirurgicale, esquive et opportunités saisies au vol. Votre dossier note déjà deux objets disparus."
  },
  ranger: {
    weights: { nature: 4, shadow: 2, brute: 1 },
    archetype: "nature",
    quip: "Traqueur méthodique capable de lire n'importe quel terrain et d'abattre sa cible avant qu'elle ne réalise le danger."
  },
  rodeur: {
    weights: { nature: 4, shadow: 2, brute: 1 },
    archetype: "nature",
    quip: "Traqueur méthodique capable de lire n'importe quel terrain et d'abattre sa cible avant qu'elle ne réalise le danger."
  },
  druid: {
    weights: { nature: 5, divine: 1 },
    archetype: "nature",
    quip: "Symbiose brute avec les forces naturelles. Se métamorphoser en ours reste un argument diplomatique décisif."
  },
  druide: {
    weights: { nature: 5, divine: 1 },
    archetype: "nature",
    quip: "Symbiose brute avec les forces naturelles. Se métamorphoser en ours reste un argument diplomatique décisif."
  },
  cleric: {
    weights: { divine: 5, brute: 1 },
    archetype: "divine",
    quip: "Pilier spirituel et médical du groupe : vous décidez qui reste debout, et qui médite sur ses choix."
  },
  clerc: {
    weights: { divine: 5, brute: 1 },
    archetype: "divine",
    quip: "Pilier spirituel et médical du groupe : vous décidez qui reste debout, et qui médite sur ses choix."
  },
  bard: {
    weights: { social: 5, arcane: 2 },
    archetype: "social",
    quip: "Éloquence, polyvalence arcanique et présence scénique capable de retourner une négociation ou un champ de bataille."
  },
  barde: {
    weights: { social: 5, arcane: 2 },
    archetype: "social",
    quip: "Éloquence, polyvalence arcanique et présence scénique capable de retourner une négociation ou un champ de bataille."
  },
  sorcerer: {
    weights: { arcane: 4, social: 2 },
    archetype: "arcane",
    quip: "Magie instinctive et brute : pas besoin de manuels quand l'énergie plie directement à votre volonté."
  },
  ensorceleur: {
    weights: { arcane: 4, social: 2 },
    archetype: "arcane",
    quip: "Magie instinctive et brute : pas besoin de manuels quand l'énergie plie directement à votre volonté."
  },
  warlock: {
    weights: { arcane: 3, shadow: 2, social: 2 },
    archetype: "arcane",
    quip: "Puissance obtenue par contrat : efficace, immédiate, et accompagnée de clauses en petits caractères."
  },
  occultiste: {
    weights: { arcane: 3, shadow: 2, social: 2 },
    archetype: "arcane",
    quip: "Puissance obtenue par contrat : efficace, immédiate, et accompagnée de clauses en petits caractères."
  },
  sorcier: {
    weights: { arcane: 3, shadow: 2, social: 2 },
    archetype: "arcane",
    quip: "Puissance obtenue par contrat : efficace, immédiate, et accompagnée de clauses en petits caractères."
  },
  wizard: {
    weights: { arcane: 5, tech: 1 },
    archetype: "arcane",
    quip: "Maîtrise méthodique des théorèmes arcaniques. Fragile au départ, redoutable dès que les options s'accumulent."
  },
  magicien: {
    weights: { arcane: 5, tech: 1 },
    archetype: "arcane",
    quip: "Maîtrise méthodique des théorèmes arcaniques. Fragile au départ, redoutable dès que les options s'accumulent."
  },
  artificer: {
    weights: { tech: 5, arcane: 2 },
    archetype: "tech",
    quip: "Ingénierie appliquée à la magie : infusions, prototypes et solutions matérielles aux problèmes impossibles."
  },
  artificier: {
    weights: { tech: 5, arcane: 2 },
    archetype: "tech",
    quip: "Ingénierie appliquée à la magie : infusions, prototypes et solutions matérielles aux problèmes impossibles."
  },
  bloodhunter: {
    weights: { brute: 2, shadow: 3, arcane: 2 },
    archetype: "shadow",
    quip: "Chasseur implacable prêt à payer le prix fort sur sa propre vitalité pour traquer l'anomalie."
  },
  gunslinger: {
    weights: { tech: 4, shadow: 2, brute: 1 },
    archetype: "tech",
    quip: "Précision balistique et sang-froid mécanique pour clore les débats à longue distance."
  },
  pistolero: {
    weights: { tech: 4, shadow: 2, brute: 1 },
    archetype: "tech",
    quip: "Précision balistique et sang-froid mécanique pour clore les débats à longue distance."
  },
  illrigger: {
    weights: { divine: 2, shadow: 3, brute: 3, social: 2 },
    archetype: "shadow",
    quip: "Stratège sombre à l'autorité glaciale. Efficacité indéniable, fréquentations à surveiller."
  },
  psion: {
    weights: { arcane: 4, martialArts: 2 },
    archetype: "arcane",
    quip: "Télékinésie et disciplines mentales pures : pourquoi lever la main quand l'esprit suffit ?"
  },
  mystic: {
    weights: { arcane: 4, martialArts: 2 },
    archetype: "arcane",
    quip: "Disciplines psychiques rares issues d'archives expérimentales."
  },
  pugilist: {
    weights: { martialArts: 4, brute: 3 },
    archetype: "martialArts",
    quip: "Bagarreur tenace qui règle ses différends au crochet du droit sans artifice."
  },
  necromancer: {
    weights: { arcane: 4, shadow: 2 },
    archetype: "arcane",
    quip: "Gestion créative des ressources humaines post-mortem."
  },
  alchemist: {
    weights: { tech: 4, arcane: 2, nature: 1 },
    archetype: "tech",
    quip: "Réactifs instables, élixirs et chimie de terrain à haut risque."
  },
  inventor: {
    weights: { tech: 5, arcane: 1 },
    archetype: "tech",
    quip: "Esprit d'atelier méthodique capable de transformer trois ressorts en équipement de pointe."
  },
  spellblade: {
    weights: { arcane: 3, brute: 3 },
    archetype: "brute",
    quip: "Lame et géométrie arcanique fusionnées pour les esprits à la fois tactiques et directs."
  },
  magus: {
    weights: { arcane: 3, brute: 3 },
    archetype: "brute",
    quip: "Lame et sortilège fusionnés en une seule frappe nette."
  },
  warden: {
    weights: { brute: 3, nature: 3 },
    archetype: "nature",
    quip: "Bastion vivant enraciné sur la ligne de front."
  },
  shaman: {
    weights: { nature: 4, divine: 2 },
    archetype: "nature",
    quip: "Médiateur des esprits anciens et des tempêtes."
  },
  witch: {
    weights: { arcane: 3, nature: 2, shadow: 2 },
    archetype: "arcane",
    quip: "Malédictions subtiles, familier suspect et savoirs détournés."
  },
  summoner: {
    weights: { arcane: 4, social: 1 },
    archetype: "arcane",
    quip: "Délégation tactique du combat à des entités convoquées sur mesure."
  },
  warlord: {
    weights: { brute: 3, social: 4 },
    archetype: "social",
    quip: "Tacticien autoritaire capable de coordonner toute une escouade sous le feu."
  }
};

export function getClassQuip(classEntry) {
  if (classEntry?.quip) return classEntry.quip;
  const hd = classEntry?.hd ?? "d8";
  const prog = classEntry?.spellcasting ?? "none";
  if (prog === "artificer") {
    return `Voie d'ingénierie détectée (${hd}) : idéale pour les esprits méthodiques qui démontent ce qu'on leur confie.`;
  }
  if (prog === "full" || prog === "pact") {
    return `Voie arcanique détectée (${classEntry?.sourceLabel ?? "Source externe"}) : forte concentration théorique et potentiel élevé.`;
  }
  if (hd === "d12" || hd === "d10") {
    return `Châssis martial robuste (${hd}) détecté : parfait pour encaisser ce que vos alliés déclenchent par mégarde.`;
  }
  return `Classe spécialisée détectée dans ${classEntry?.sourceLabel ?? "vos compendiums"} (${hd}). Calibration confirmée par le Système.`;
}

export function scoreDiscoveredClasses(classes, archetypeScores = {}, classBoosts = {}) {
  const scored = classes.map((entry) => {
    let rawScore = 0;
    const weights = entry.weights ?? {};
    for (const [archKey, archWeight] of Object.entries(weights)) {
      rawScore += Number(archetypeScores[archKey] ?? 0) * Number(archWeight ?? 0);
    }

    const boostNorm = Number(classBoosts[entry.normIdentifier] ?? 0) + Number(classBoosts[entry.normName] ?? 0);
    rawScore += boostNorm * 4.5;

    if (entry.rules === "2024") rawScore += 0.35;
    if (entry.isWorldItem) rawScore += 0.25;

    return {
      ...entry,
      rawScore,
      quip: getClassQuip(entry)
    };
  });

  scored.sort((a, b) => b.rawScore - a.rawScore || a.name.localeCompare(b.name, "fr"));

  const maxScore = scored[0]?.rawScore || 1;
  const minScore = scored[scored.length - 1]?.rawScore ?? 0;
  const span = Math.max(maxScore - minScore, 1);

  return scored.map((item, idx) => {
    const ratio = (item.rawScore - minScore) / span;
    const matchPercent = idx === 0
      ? Math.min(99, Math.max(88, Math.round(86 + ratio * 13)))
      : Math.min(96, Math.max(42, Math.round(45 + ratio * 49)));
    return {
      ...item,
      matchPercent
    };
  });
}
