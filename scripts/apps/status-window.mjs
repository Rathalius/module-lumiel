import {
  MODULE_ID,
  RANKS,
  ABILITY_LABELS_FR,
  getLumielData,
  getRankInfo,
  getRarityInfo
} from "../constants.mjs";
import {
  setActorRank,
  equipActorTitle,
  pushQuizToActor
} from "../socket.mjs";
import {
  enrichTitleData,
  syncActorTitleEffects,
  actorNeedsTitleEffectSync
} from "../title-effects.mjs";
import { GmDashboardApp } from "./gm-dashboard.mjs";
import { SystemMessageComposerApp } from "./system-message-composer.mjs";
import { MessageHistoryApp } from "./message-history.mjs";
import { InvestigationBoardApp } from "./investigation-board.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function formatSigned(val) {
  const num = Number(val ?? 0);
  if (Number.isNaN(num)) return "+0";
  return num >= 0 ? `+${num}` : `${num}`;
}

export class StatusWindowApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["module-lumiel", "lumiel-app", "lumiel-status-window"],
    tag: "div",
    window: {
      title: "LUMIEL.StatusWindow.Title",
      icon: "fa-solid fa-microchip",
      resizable: true
    },
    position: {
      width: 720,
      height: 680
    },
    actions: {
      rollAbility: StatusWindowApp.#onRollAbility,
      equipTitle: StatusWindowApp.#onEquipTitle,
      unequipTitle: StatusWindowApp.#onUnequipTitle,
      gmApplyRank: StatusWindowApp.#onGmApplyRank,
      gmOpenDashboard: StatusWindowApp.#onGmOpenDashboard,
      gmLaunchQuiz: StatusWindowApp.#onGmLaunchQuiz,
      gmSendMessage: StatusWindowApp.#onGmSendMessage,
      openMessageHistory: StatusWindowApp.#onOpenMessageHistory,
      openInvestigationBoard: StatusWindowApp.#onOpenInvestigationBoard,
      openCharacterSheet: StatusWindowApp.#onOpenCharacterSheet
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/status-window.hbs"
    }
  };

  #hookEntries = [];
  #debouncedRender = null;

  constructor(actor, options = {}) {
    options.id = `module-lumiel-status-${actor.id}`;
    super(options);
    this.actor = actor;
    this.#debouncedRender = foundry.utils.debounce(() => {
      if (this.rendered) this.render({ force: false });
    }, 120);
  }

  get title() {
    const lumiel = getLumielData(this.actor);
    const rank = getRankInfo(lumiel.rank);
    return `SYSTÈME // STATUT — ${this.actor.name} [RANG ${rank.label}]`;
  }

  static openForActor(actor) {
    if (!actor) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoActorSelected"));
      return null;
    }

    const canOthersView = game.settings.get(MODULE_ID, "allowPlayersViewOthers");
    if (!game.user.isGM && !actor.isOwner && !canOthersView) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.PermissionDenied"));
      return null;
    }

    const instances = typeof StatusWindowApp.instances === "function"
      ? StatusWindowApp.instances()
      : Array.from(foundry.applications.instances.values()).filter((a) => a instanceof StatusWindowApp);

    for (const app of instances) {
      if (app.actor?.id === actor.id) {
        app.render({ force: true }).catch((err) => {
          console.error(`${MODULE_ID} | Erreur lors de l'ouverture du Statut:`, err);
          ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.StatusOpenError"));
        });
        app.bringToFront();
        return app;
      }
    }

    const app = new StatusWindowApp(actor);
    app.render({ force: true }).catch((err) => {
      console.error(`${MODULE_ID} | Erreur lors du rendu de StatusWindowApp:`, err);
      ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.StatusOpenError"));
    });
    return app;
  }

  async _prepareContext() {
    const actor = this.actor;
    const sys = actor.system ?? {};
    const lumiel = getLumielData(actor);
    const rankInfo = getRankInfo(lumiel.rank);

    const classItems = actor.items.filter((i) => i.type === "class");
    const isTrollClass = classItems.some((i) => i.flags?.[MODULE_ID]?.isTrollClass);
    const classNames = classItems.length > 0
      ? classItems.map((i) => `${i.name} (Niv. ${i.system?.levels ?? 1})`).join(" / ")
      : game.i18n.localize("LUMIEL.StatusWindow.UnawakenedClass");

    const speciesItem = actor.items.find((i) => i.type === "race" || i.type === "species");
    const rawRace = sys.details?.race;
    const speciesName = speciesItem?.name || (typeof rawRace === "string" ? rawRace : rawRace?.name) || "Humain (Terre)";

    const hp = sys.attributes?.hp ?? {};
    const hpVal = Number(hp.value ?? 0);
    const hpMax = Math.max(Number(hp.max ?? 0), 0);
    const hpTemp = Number(hp.temp ?? 0);
    const hpPercent = hpMax > 0 ? Math.min(100, Math.max(0, Math.round((hpVal / hpMax) * 100))) : 0;

    const acVal = sys.attributes?.ac?.value ?? 10;
    const initTotal = sys.attributes?.init?.total ?? sys.abilities?.dex?.mod ?? 0;
    const movement = sys.attributes?.movement ?? {};
    const walkSpeed = movement.speeds?.walk ?? movement.walk ?? 30;
    const moveUnits = movement.units || "ft";
    const passivePerception = sys.skills?.prc?.passive ?? (10 + (sys.abilities?.wis?.mod ?? 0));
    const profBonus = sys.attributes?.prof ?? 2;
    const totalLevel = Number(sys.details?.level ?? classItems.reduce((sum, c) => sum + Number(c.system?.levels ?? 1), 0));

    const xp = sys.details?.xp ?? {};
    const xpVal = Number(xp.value ?? 0);
    const xpMax = Number(xp.max ?? 300);
    const xpPercent = xpMax > 0 ? Math.min(100, Math.max(0, Math.round((xpVal / xpMax) * 100))) : 0;

    const abilities = Object.entries(ABILITY_LABELS_FR).map(([key, meta]) => {
      const ab = sys.abilities?.[key] ?? {};
      const value = Number(ab.value ?? 10);
      const mod = Number(ab.mod ?? Math.floor((value - 10) / 2));
      const saveMod = Number(ab.save?.value ?? mod);
      return {
        key,
        short: meta.short,
        name: meta.name,
        value,
        modFormatted: formatSigned(mod),
        saveFormatted: formatSigned(saveMod),
        barPercent: Math.min(100, Math.max(8, Math.round((value / 20) * 100)))
      };
    });

    const spells = sys.spells ?? {};
    const spellSlots = [];
    if (spells.pact && Number(spells.pact.max ?? 0) > 0) {
      spellSlots.push({
        label: game.i18n.localize("LUMIEL.StatusWindow.PactSlotLabel"),
        value: Number(spells.pact.value ?? 0),
        max: Number(spells.pact.max ?? 0),
        level: spells.pact.level ?? 1
      });
    }
    for (let lvl = 1; lvl <= 9; lvl++) {
      const slot = spells[`spell${lvl}`];
      if (slot && Number(slot.max ?? 0) > 0) {
        spellSlots.push({
          label: game.i18n.format("LUMIEL.StatusWindow.SpellSlotLabel", { level: lvl }),
          value: Number(slot.value ?? 0),
          max: Number(slot.max ?? 0),
          level: lvl
        });
      }
    }

    const enrichedTitles = lumiel.titles.map((t) => {
      const rich = enrichTitleData(t);
      const rarityInfo = getRarityInfo(rich.rarity);
      return {
        ...rich,
        rarityLabel: rarityInfo.label,
        rarityColor: rarityInfo.color,
        isActive: rich.id === lumiel.activeTitleId
      };
    });
    const activeTitle = enrichedTitles.find((t) => t.isActive) ?? null;

    const canEditTitles = game.user.isGM || actor.isOwner;
    const isGM = game.user.isGM;

    const rankChoices = RANKS.map((r) => ({
      ...r,
      selected: r.id === rankInfo.id
    }));

    return {
      actor,
      actorName: actor.name,
      actorImg: actor.img || "icons/svg/mystery-man.svg",
      speciesName,
      classNames,
      isTrollClass,
      totalLevel,
      profFormatted: formatSigned(profBonus),
      rankInfo,
      rankChoices,
      activeTitle,
      titles: enrichedTitles,
      originMemoryLabel: lumiel.originMemory?.shortLabel || game.i18n.localize("LUMIEL.StatusWindow.NoOriginMemory"),
      systemNote: lumiel.systemNote,
      awakening: lumiel.awakening,
      awakeningStatusText: lumiel.awakening?.completed
        ? game.i18n.format("LUMIEL.StatusWindow.AwakeningDone", {
            className: lumiel.awakening.chosenClassName || classNames
          })
        : game.i18n.localize("LUMIEL.StatusWindow.AwakeningPending"),
      hpVal,
      hpMax,
      hpTemp,
      hpPercent,
      acVal,
      initFormatted: formatSigned(initTotal),
      walkSpeed: `${walkSpeed} ${moveUnits}`,
      passivePerception,
      xpVal,
      xpMax,
      xpPercent,
      abilities,
      spellSlots,
      canEditTitles,
      isGM
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const refreshIfTarget = (doc) => {
      const targetActor = doc?.documentName === "Actor" ? doc : doc?.parent;
      if (targetActor?.id === this.actor.id) {
        this.#debouncedRender?.();
      }
    };

    const hookNames = [
      "updateActor",
      "createItem",
      "updateItem",
      "deleteItem",
      "createActiveEffect",
      "updateActiveEffect",
      "deleteActiveEffect"
    ];

    for (const hookName of hookNames) {
      const id = Hooks.on(hookName, refreshIfTarget);
      this.#hookEntries.push({ hookName, id });
    }

    if ((this.actor.isOwner || game.user.isGM) && actorNeedsTitleEffectSync(this.actor)) {
      syncActorTitleEffects(this.actor).catch((err) => {
        console.warn(`${MODULE_ID} | Synchronisation des effets de Titres ignorée:`, err);
      });
    }
  }

  async _onClose(options) {
    for (const entry of this.#hookEntries) {
      Hooks.off(entry.hookName, entry.id);
    }
    this.#hookEntries = [];
    await super._onClose(options);
  }

  static async #onRollAbility(event, target) {
    const ability = target.dataset.ability;
    if (!ability || !this.actor) return;
    if (!this.actor.isOwner && !game.user.isGM) return;

    try {
      if (typeof this.actor.rollAbilityCheck === "function") {
        await this.actor.rollAbilityCheck({ ability }, {}, { event });
      } else if (typeof this.actor.rollAbilityTest === "function") {
        await this.actor.rollAbilityTest(ability, { event });
      } else {
        const mod = this.actor.system?.abilities?.[ability]?.mod ?? 0;
        const roll = new Roll("1d20 + @mod", { mod });
        await roll.evaluate();
        await roll.toMessage({
          speaker: ChatMessage.getSpeaker({ actor: this.actor }),
          flavor: `Test de ${ABILITY_LABELS_FR[ability]?.name ?? ability}`
        });
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Erreur lors du jet de caractéristique ${ability}:`, err);
    }
  }

  static async #onEquipTitle(event, target) {
    const titleId = target.dataset.titleId;
    if (!titleId || (!this.actor.isOwner && !game.user.isGM)) return;
    await equipActorTitle(this.actor, titleId);
    this.render({ force: false });
  }

  static async #onUnequipTitle() {
    if (!this.actor.isOwner && !game.user.isGM) return;
    await equipActorTitle(this.actor, null);
    this.render({ force: false });
  }

  static async #onGmApplyRank(event, target) {
    if (!game.user.isGM) return;
    const select = this.element.querySelector("select[name='gmRank']");
    const newRank = select?.value;
    if (!newRank) return;
    await setActorRank(this.actor, newRank, { notify: true });
    this.render({ force: false });
  }

  static async #onGmOpenDashboard() {
    if (!game.user.isGM) return;
    GmDashboardApp.open();
  }

  static async #onGmLaunchQuiz() {
    if (!game.user.isGM) return;
    pushQuizToActor(this.actor);
  }

  static async #onGmSendMessage() {
    if (!game.user.isGM) return;
    SystemMessageComposerApp.open({ actor: this.actor });
  }

  static async #onOpenMessageHistory() {
    MessageHistoryApp.open();
  }

  static async #onOpenInvestigationBoard() {
    InvestigationBoardApp.open();
  }

  static async #onOpenCharacterSheet() {
    this.actor?.sheet?.render({ force: true });
  }
}
