# Module Lumiel — Système Isekai & Éveil de Classe

Module Foundry VTT (v14+ / `dnd5e` 6.x) conçu pour une campagne **Isekai dans une Académie Fantasy-Steampunk**.

## Fonctionnalités

1. **QCM d'Éveil (Session 1)** :
   - Écran d'accueil comique personnalisable avant que les joueurs n'aient de classe.
   - Choix du **Dernier Souvenir** (sauvetage devant le camion, burn-out au bureau, nuit blanche de joueur, PDG déchu, cours particuliers, saut du pont, etc.) qui débloque un **Titre d'Origine** unique.
   - 8 questions mêlant dilemmes sérieux, quotidien bateau et situations absurdes pince-sans-rire.
   - **Détection dynamique de toutes les classes installées** : scanne automatiquement tous vos compendiums `Item` (PHB 2024, Eberron / Artificier, modules tiers, et classes personnalisées du Monde), calcule un score de compatibilité, puis propose un **duel binaire pur** :
     - La **vraie classe D&D 5.5** choisie (appliquée sur la fiche avec lancement automatique de l'assistant de progression 5.5 `AdvancementManager`).
     - Une **vraie Classe Débile jouable 1–20** issue du compendium **`Module Lumiel — Classes Débiles`** (`world.lumiel-classes-debiles`, créé et synchronisé automatiquement au démarrage du monde) avec **16 classes** et **48 capacités dédiées** (Niveaux 1, 2 et 5, jets de sauvegarde, compétences, ASI 4/8/12/16/19 et `ActiveEffect` V2).
     - En test solo MJ (aucun joueur propriétaire connecté), cliquer sur **Envoyer QCM** ouvre directement le QCM en **mode réel** (et l'onglet *Entrepôt & Aperçu* permet de lancer un aperçu sans écriture).

2. **Fenêtre de Statut & Rangs Isekai (`F` → `SSS` et `???`)** :
   - Interface holographique bleu néon synchronisée en direct avec la fiche `dnd5e` (PV, CA, Initiative, Vitesse, Perception Passive, XP, 6 caractéristiques cliquables pour lancer les dés, Emplacements de sorts/Éther).
   - **Rangs Isekai** (`???`, `F`, `E`, `D`, `C`, `B`, `A`, `S`, `SS`, `SSS`), **Titres débloquables** avec raretés, et **Note du Système** gérés par le MJ.
   - **Alertes holographiques animées + sons synthétiques** directement sur l'écran du joueur quand le MJ modifie son Rang ou lui attribue un Titre.

3. **Console Administrateur MJ, Messagerie Bidirectionnelle, QCM Perso & Carte Mentale d'Enquête** :
   - Suivi en temps réel de l'avancement des joueurs dans le QCM.
   - Envoi du QCM d'éveil en un clic à un joueur précis ou à tous les joueurs connectés.
   - **Messages du Système holographiques & Historique** : projection directe d'une fenêtre style « Fenêtre de Statut » chez un joueur précis ou tous les joueurs connectés (5 ambiances : Système, Quête, Récompense, Alerte, Anomalie), **historique persistant**, **réponses directes** et **demandes privées Joueur → Administrateur**.
   - **QCM Personnalisés (Skill Trees TheRipper93)** : créateur visuel avec glisser-déposer de Journaux *Skill Tree*, attribution automatique des droits **Propriétaire (`OWNER`)** au joueur gagnant et **exclusivité atomique** (un Arbre déjà obtenu par un joueur devient indisponible pour les autres).
   - **Carte Mentale d'Enquête (Tableau en liège plein écran façon *Simple Quest* / *Silver Palace*)** : affichage **plein écran** basculable en mode fenêtre, tableau unique infini sans limites ni murs invisibles, **cartes redimensionnables librement** (poignée en bas à droite, double-clic pour réinitialiser), **molette fluide sur les cartes** (`Ctrl/Cmd + molette` pour zoomer), **fusion et défusion libre de cartes** (conserve liens, portraits et données), catégories **`PNJ`**, **`Suspect`** et **`Victime`** séparées avec **grands portraits** non rognés, **10 styles de fils avec contournement automatique des cartes** (ancrage intelligent 4 côtés et virages arrondis), **preuves liées aux objets Foundry** (sélection en inventaire PJ / monde, glisser-déposer direct sur le tableau et ouverture au-dessus du plein écran), punaises 3D, **Coffre commun inter-enquêtes**, **sélection multiple & déplacement groupé**, **aimantation (`20px`, inversable avec `Alt`)**, **journal d'activité**, et **Cheminement MJ Secret (A → B)** superposé en direct sur le Tableau Joueurs (cartes et fils des joueurs visibles en base protégée, ajout de cartes/fils secrets inter-calques, dévoilement en un clic) avec concordance souple.
   - Gestion des Rangs, des Titres (catalogue + création à la volée), des sources/compendiums de classes inclus/exclus, du message d'accueil du Système, de la synchronisation du Compendium des Classes Débiles et d'un mode **Aperçu MJ**.

---

## Installation dans Foundry VTT

### Option 1 — Installation via Manifest URL (serveur distant / recommandé)

1. Dans Foundry VTT, allez dans **Modules complémentaires (Add-on Modules)** → **Installer un module (Install Module)**.
2. Collez ce lien dans **URL du manifeste (Manifest URL)** puis cliquez sur **Installer** :
   `https://github.com/Rathalius/module-lumiel/releases/latest/download/module.json`
3. Lancez votre monde D&D 5e (`dnd5e` 6.x) sur Foundry VTT v14 et activez **Module Lumiel — Système Isekai & Éveil de Classe** dans **Gérer les modules**.

### Option 2 — Installation locale (zone de test PC)

1. Placez ou liez symboliquement ce dossier dans votre répertoire Foundry :
   `{UserData}/Data/modules/module-lumiel`
   *(Exemple PowerShell en Administrateur : `New-Item -ItemType SymbolicLink -Path "$env:LOCALAPPDATA\FoundryVTT\Data\modules\module-lumiel" -Target "c:\Users\Alain\Documents\module-lumiel"`)*
2. Lancez votre monde D&D 5e (`dnd5e` 6.x) sur Foundry VTT v14.
3. Activez **Module Lumiel — Système Isekai & Éveil de Classe** dans **Gérer les modules**.

---

## Prise en main Session 1

- **Boutons barre de scène (contrôles Token à gauche)** :
  - <i class="fa-solid fa-microchip"></i> **Fenêtre de Statut Isekai** (ou raccourci clavier `Shift + K`)
  - <i class="fa-solid fa-inbox"></i> **Transmissions Système / Contacter l'Admin** (ou raccourci `Shift + M`)
  - <i class="fa-solid fa-magnifying-glass-chart"></i> **Carte Mentale d'Enquête** (ou raccourci `Shift + E`)
  - <i class="fa-solid fa-sliders"></i> **Console Système Lumiel (MJ)** (ou raccourci `Ctrl + Shift + L`)
  - <i class="fa-solid fa-tower-broadcast"></i> **Envoyer un Message Système (MJ)** (ou raccourci `Ctrl + Shift + M`)
- **En-tête des fiches de personnage** (menu `⋯`) : accès direct à la **Fenêtre de Statut**, au **QCM d'Éveil (MJ)** et au **Message Système (MJ)**.

### Ajouter / Filtrer vos classes (Eberron, Tasha, Homebrew…)
Dans la **Console MJ → onglet Classes Détectées**, toutes les classes de vos modules actifs apparaissent automatiquement. Cochez ou décochez un compendium entier ou une classe spécifique, puis cliquez sur **Rescanner compendiums & monde**.

---

## API & Macros utiles

```js
const lumiel = game.modules.get("module-lumiel").api;

// Ouvrir ma Fenêtre de Statut (ou celle du token sélectionné)
lumiel.openStatus();

// Ouvrir ou projeter la Carte Mentale d'Enquête à tous les joueurs (MJ)
lumiel.openInvestigationBoard();
// lumiel.pushInvestigationToAllPlayers("<investigationId>");

// Envoyer le QCM à tous les joueurs connectés (MJ)
lumiel.pushQuizToAllPlayers();

// Changer le rang d'un PJ ciblé et déclencher son alerte holographique (MJ)
lumiel.setRank(canvas.tokens.controlled[0].actor, "C");

// Projeter un Message Système holographique à tous (ou target: canvas.tokens.controlled[0].actor)
lumiel.sendSystemMessage({
  target: "all",
  style: "quest",
  title: "Épreuve d'Admission",
  body: "Rendez-vous dans la cour centrale avant le coup de vapeur de midi.",
  footer: "Récompense : +50 XP & Titre de Promotion"
});

// Attribuer un nouveau titre personnalisé (MJ)
lumiel.grantTitle(canvas.tokens.controlled[0].actor, {
  name: "Survécut au Premier Donjon",
  rarity: "rare",
  description: "A survécu avec 1 PV et zéro dignité."
}, { equip: true });
```
