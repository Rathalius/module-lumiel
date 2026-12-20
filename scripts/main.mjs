import {
  MODULE_ID,
  DEFAULT_INTRO_NARRATIVE,
  LEGACY_INTRO_PREFIX,
  getLumielData
} from "./constants.mjs";
import {
  discoverAllClasses,
  refreshAndCacheClasses
} from "./class-discovery.mjs";
import {
  ensureTrollCompendium,
  openTrollCompendium
} from "./troll-compendium.mjs";
import { showSystemAlert } from "./system-overlay.mjs";
import {
  ensureResolvedIcons,
  upgradeExistingActorTrollIcons
} from "./icon-resolver.mjs";
import {
  actorNeedsTitleEffectSync,
  syncActorTitleEffects,
  registerTitleEffectHooks
} from "./title-effects.mjs";
import {
  registerQueries,
  registerSocketListeners,
  setActorRank,
  grantActorTitle,
  equipActorTitle,
  removeActorTitle,
  pushQuizToActor,
  pushQuizToAllPlayers,
  resetActorAwakening,
  sendSystemMessage,
  sendPlayerMessageToAdmin
} from "./socket.mjs";
import {
  registerCustomQuizQueries,
  getCustomQuizzes,
  pushCustomQuizToActor,
  pushCustomQuizToAllPlayers
} from "./custom-quizzes.mjs";
import {
  registerInvestigationQueries,
  getInvestigations,
  getInvestigationVault,
  pushInvestigationToAllPlayers
} from "./investigations.mjs";
import { StatusWindowApp } from "./apps/status-window.mjs";
import { ClassQuizApp } from "./apps/class-quiz.mjs";
import { GmDashboardApp } from "./apps/gm-dashboard.mjs";
import { SystemMessageApp } from "./apps/system-message.mjs";
import { SystemMessageComposerApp } from "./apps/system-message-composer.mjs";
import { MessageHistoryApp } from "./apps/message-history.mjs";
import { CustomQuizApp } from "./apps/custom-quiz.mjs";
import { CustomQuizEditorApp } from "./apps/custom-quiz-editor.mjs";
import { InvestigationBoardApp } from "./apps/investigation-board.mjs";

function resolveTargetActor(explicitActor = null) {
  if (explicitActor) return explicitActor;
  const controlled = canvas?.tokens?.controlled?.[0]?.actor;
  if (controlled?.type === "character") return controlled;

  const openInstances = Array.from(foundry.applications?.instances?.values?.() ?? []);
  for (const app of openInstances) {
    const doc = app?.document;
    if (doc?.documentName === "Actor" && doc.type === "character" && (game.user?.isGM || doc.isOwner)) {
      return doc;
    }
  }

  if (game.user?.character) return game.user.character;
  return game.actors?.find((a) => a.type === "character" && a.isOwner) ?? null;
}

Hooks.once("init", () => {
  console.log(`${MODULE_ID} | Initialisation du Système Isekai Lumiel`);

  game.settings.register(MODULE_ID, "allowPlayersViewOthers", {
    name: "LUMIEL.Settings.AllowPlayersViewOthers.Name",
    hint: "LUMIEL.Settings.AllowPlayersViewOthers.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "postAwakeningToChat", {
    name: "LUMIEL.Settings.PostAwakeningToChat.Name",
    hint: "LUMIEL.Settings.PostAwakeningToChat.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "playSystemSounds", {
    name: "LUMIEL.Settings.PlaySystemSounds.Name",
    hint: "LUMIEL.Settings.PlaySystemSounds.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "introNarrative", {
    scope: "world",
    config: false,
    type: String,
    default: DEFAULT_INTRO_NARRATIVE
  });

  game.settings.register(MODULE_ID, "excludedPacks", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "excludedClassUuids", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "customTitles", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "systemMessageHistory", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "customQuizzes", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "investigations", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "investigationVault", {
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "discoveredClassesCache", {
    scope: "world",
    config: false,
    type: Object,
    default: { allClasses: [], deduplicatedClasses: [], packsSummary: [], updatedAt: 0 }
  });

  game.settings.register(MODULE_ID, "resolvedIconsCache", {
    scope: "world",
    config: false,
    type: Object,
    default: { version: 0, icons: {}, customPool: [] }
  });

  game.settings.registerMenu(MODULE_ID, "gmDashboardMenu", {
    name: "LUMIEL.Settings.GmMenu.Name",
    label: "LUMIEL.Settings.GmMenu.Label",
    hint: "LUMIEL.Settings.GmMenu.Hint",
    icon: "fa-solid fa-sliders",
    type: GmDashboardApp,
    restricted: true
  });

  registerQueries();
  registerCustomQuizQueries();
  registerInvestigationQueries();
});

Hooks.once("setup", () => {
  game.keybindings.register(MODULE_ID, "openStatusWindow", {
    name: "LUMIEL.Keybindings.OpenStatus.Name",
    hint: "LUMIEL.Keybindings.OpenStatus.Hint",
    editable: [{ key: "KeyK", modifiers: ["Shift"] }],
    onDown: () => {
      const actor = resolveTargetActor();
      StatusWindowApp.openForActor(actor);
    }
  });

  game.keybindings.register(MODULE_ID, "openGmDashboard", {
    name: "LUMIEL.Keybindings.OpenGmDashboard.Name",
    hint: "LUMIEL.Keybindings.OpenGmDashboard.Hint",
    editable: [{ key: "KeyL", modifiers: ["Control", "Shift"] }],
    restricted: true,
    onDown: () => {
      GmDashboardApp.open();
    }
  });

  game.keybindings.register(MODULE_ID, "openSystemMessageComposer", {
    name: "LUMIEL.Keybindings.OpenMessageComposer.Name",
    hint: "LUMIEL.Keybindings.OpenMessageComposer.Hint",
    editable: [{ key: "KeyM", modifiers: ["Control", "Shift"] }],
    restricted: true,
    onDown: () => {
      SystemMessageComposerApp.open({ target: "all" });
    }
  });

  game.keybindings.register(MODULE_ID, "openMessageHistory", {
    name: "LUMIEL.Keybindings.OpenMessageHistory.Name",
    hint: "LUMIEL.Keybindings.OpenMessageHistory.Hint",
    editable: [{ key: "KeyM", modifiers: ["Shift"] }],
    onDown: () => {
      MessageHistoryApp.open();
    }
  });

  game.keybindings.register(MODULE_ID, "openInvestigationBoard", {
    name: "LUMIEL.Keybindings.OpenInvestigationBoard.Name",
    hint: "LUMIEL.Keybindings.OpenInvestigationBoard.Hint",
    editable: [{ key: "KeyE", modifiers: ["Shift"] }],
    onDown: () => {
      InvestigationBoardApp.open();
    }
  });

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = {
      openStatus: (actor) => StatusWindowApp.openForActor(resolveTargetActor(actor)),
      openQuiz: (actor, options = {}) => {
        const target = resolveTargetActor(actor);
        if (!target) return null;
        return ClassQuizApp.openForActor(target, options);
      },
      openGmDashboard: () => GmDashboardApp.open(),
      openSystemMessageComposer: (target) => SystemMessageComposerApp.open(target),
      openMessageHistory: (options = {}) => MessageHistoryApp.open(options),
      openInvestigationBoard: (investigationId = null, options = {}) =>
        InvestigationBoardApp.open(investigationId, options),
      pushInvestigationToAllPlayers,
      getInvestigations,
      getInvestigationVault,
      sendSystemMessage,
      sendPlayerMessageToAdmin,
      showSystemMessage: (payload) => SystemMessageApp.show(payload),
      openCustomQuizEditor: (quizId = null) => CustomQuizEditorApp.open(quizId),
      openCustomQuiz: (quizId, actor = null, options = {}) => CustomQuizApp.open(quizId, actor, options),
      pushCustomQuizToActor,
      pushCustomQuizToAllPlayers,
      getCustomQuizzes,
      pushQuizToActor: (actor, options = {}) => pushQuizToActor(resolveTargetActor(actor), options),
      pushQuizToAllPlayers,
      setRank: (actor, rank, options) => setActorRank(resolveTargetActor(actor), rank, options),
      grantTitle: (actor, title, options) => grantActorTitle(resolveTargetActor(actor), title, options),
      equipTitle: (actor, titleId) => equipActorTitle(resolveTargetActor(actor), titleId),
      removeTitle: (actor, titleId) => removeActorTitle(resolveTargetActor(actor), titleId),
      syncTitleEffects: (actor) => syncActorTitleEffects(resolveTargetActor(actor)),
      resetAwakening: (actor) => resetActorAwakening(resolveTargetActor(actor)),
      refreshClasses: () => refreshAndCacheClasses(),
      discoverClasses: (options) => discoverAllClasses(options),
      syncTrollCompendium: (options) => ensureTrollCompendium(options),
      openTrollCompendium: () => openTrollCompendium(),
      refreshIcons: () => ensureResolvedIcons({ forceRefresh: true }),
      getLumielData: (actor) => getLumielData(resolveTargetActor(actor)),
      showSystemAlert
    };
  }
});

Hooks.once("ready", async () => {
  registerSocketListeners();
  registerTitleEffectHooks();
  if (game.user.isGM) {
    const savedIntro = game.settings.get(MODULE_ID, "introNarrative");
    if (typeof savedIntro === "string" && savedIntro.startsWith(LEGACY_INTRO_PREFIX)) {
      await game.settings.set(MODULE_ID, "introNarrative", DEFAULT_INTRO_NARRATIVE);
    }

    try {
      await ensureResolvedIcons({ forceRefresh: false });
    } catch (err) {
      console.warn(`${MODULE_ID} | Échec de résolution initiale des icônes:`, err);
    }

    ensureTrollCompendium({ forceRebuild: false, silent: true })
      .then((res) => {
        if (!res.skipped) {
          console.log(`${MODULE_ID} | Compendium des Classes Débiles synchronisé (${res.created} classes).`);
        }
      })
      .catch((err) => {
        console.warn(`${MODULE_ID} | Échec de synchronisation du compendium des Classes Débiles:`, err);
      });

    for (const actor of game.actors ?? []) {
      if (actor.type !== "character") continue;
      upgradeExistingActorTrollIcons(actor).catch((err) => {
        console.warn(`${MODULE_ID} | Mise à jour des icônes de classe ignorée pour ${actor.name}:`, err);
      });
      if (actorNeedsTitleEffectSync(actor)) {
        syncActorTitleEffects(actor).catch((err) => {
          console.warn(`${MODULE_ID} | Synchronisation initiale des effets de Titres ignorée pour ${actor.name}:`, err);
        });
      }
    }

    refreshAndCacheClasses()
      .then((cache) => {
        console.log(
          `${MODULE_ID} | Catalogue actualisé : ${cache.allClasses.length} classe(s) dans ${cache.packsSummary.length} source(s).`
        );
      })
      .catch((err) => {
        console.warn(`${MODULE_ID} | Échec du scan initial des classes:`, err);
      });
  }
});

Hooks.on("getHeaderControlsActorSheetV2", (app, controls) => {
  const actor = app.document;
  if (!actor || actor.type !== "character") return;

  const canOthersView = game.settings.get(MODULE_ID, "allowPlayersViewOthers");
  controls.push({
    label: "LUMIEL.Controls.HeaderStatus",
    icon: "fa-solid fa-microchip",
    visible: () => game.user.isGM || actor.isOwner || canOthersView,
    onClick: () => StatusWindowApp.openForActor(actor)
  });

  controls.push({
    label: "LUMIEL.Controls.HeaderQuiz",
    icon: "fa-solid fa-clipboard-question",
    visible: () => game.user.isGM,
    onClick: () => pushQuizToActor(actor)
  });

  controls.push({
    label: "LUMIEL.Controls.HeaderMessage",
    icon: "fa-solid fa-tower-broadcast",
    visible: () => game.user.isGM,
    onClick: () => SystemMessageComposerApp.open({ actor })
  });
});

Hooks.on("getSceneControlButtons", (controls) => {
  const tokenControls = controls.tokens ?? controls.token;
  if (!tokenControls?.tools) return;

  tokenControls.tools["lumiel-status"] = {
    name: "lumiel-status",
    title: "LUMIEL.Controls.SceneStatus",
    icon: "fa-solid fa-microchip",
    order: 90,
    button: true,
    onChange: () => {
      const actor = resolveTargetActor();
      StatusWindowApp.openForActor(actor);
    }
  };

  tokenControls.tools["lumiel-inbox"] = {
    name: "lumiel-inbox",
    title: "LUMIEL.Controls.SceneInbox",
    icon: "fa-solid fa-inbox",
    order: 91,
    button: true,
    onChange: () => {
      MessageHistoryApp.open();
    }
  };

  tokenControls.tools["lumiel-investigation"] = {
    name: "lumiel-investigation",
    title: "LUMIEL.Controls.SceneInvestigation",
    icon: "fa-solid fa-magnifying-glass-chart",
    order: 92,
    button: true,
    onChange: () => {
      InvestigationBoardApp.open();
    }
  };

  if (game.user.isGM) {
    tokenControls.tools["lumiel-gm"] = {
      name: "lumiel-gm",
      title: "LUMIEL.Controls.SceneGm",
      icon: "fa-solid fa-sliders",
      order: 93,
      button: true,
      onChange: () => {
        GmDashboardApp.open();
      }
    };

    tokenControls.tools["lumiel-message"] = {
      name: "lumiel-message",
      title: "LUMIEL.Controls.SceneMessage",
      icon: "fa-solid fa-tower-broadcast",
      order: 94,
      button: true,
      onChange: () => {
        SystemMessageComposerApp.open({ target: "all" });
      }
    };
  }
});
