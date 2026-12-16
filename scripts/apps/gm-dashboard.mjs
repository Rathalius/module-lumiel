import {
  MODULE_ID,
  RANKS,
  RARITIES,
  ARCHETYPES,
  DEFAULT_TITLES,
  TITLE_EFFECT_PRESETS,
  DEFAULT_INTRO_NARRATIVE,
  getLumielData,
  getRankInfo,
  getRarityInfo
} from "../constants.mjs";
import { refreshAndCacheClasses } from "../class-discovery.mjs";
import { TROLL_CLASSES } from "../troll-classes.mjs";
import { ensureTrollCompendium, openTrollCompendium } from "../troll-compendium.mjs";
import {
  ensureResolvedIcons,
  getTrollClassIcon,
  getTitleIcon,
  upgradeExistingActorTrollIcons
} from "../icon-resolver.mjs";
import {
  enrichTitleData,
  sanitizeTitleChanges,
  actorNeedsTitleEffectSync,
  syncActorTitleEffects
} from "../title-effects.mjs";
import {
  liveQuizProgress,
  setActorRank,
  grantActorTitle,
  equipActorTitle,
  removeActorTitle,
  setActorSystemNote,
  resetActorAwakening,
  pushQuizToActor,
  pushQuizToAllPlayers
} from "../socket.mjs";
import {
  getCustomQuizzes,
  deleteCustomQuiz,
  resetCustomQuizClaims,
  pushCustomQuizToActor,
  pushCustomQuizToAllPlayers
} from "../custom-quizzes.mjs";
import {
  getInvestigations,
  mutateInvestigation,
  pushInvestigationToAllPlayers
} from "../investigations.mjs";
import { StatusWindowApp } from "./status-window.mjs";
import { SystemMessageComposerApp } from "./system-message-composer.mjs";
import { MessageHistoryApp } from "./message-history.mjs";
import { CustomQuizEditorApp } from "./custom-quiz-editor.mjs";
import { InvestigationBoardApp } from "./investigation-board.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

function getTitleCatalog() {
  const custom = game.settings.get(MODULE_ID, "customTitles") ?? [];
  const merged = [...DEFAULT_TITLES];
  for (const item of Array.isArray(custom) ? custom : []) {
    if (!merged.some((t) => t.id === item.id || t.name === item.name)) {
      merged.push(item);
    }
  }
  return merged.map((t) => enrichTitleData(t));
}

export class GmDashboardApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "module-lumiel-gm-dashboard",
    classes: ["module-lumiel", "lumiel-app", "lumiel-gm-dashboard"],
    tag: "div",
    window: {
      title: "LUMIEL.GmDashboard.Title",
      icon: "fa-solid fa-sliders",
      resizable: true
    },
    position: {
      width: 920,
      height: 700
    },
    actions: {
      switchTab: GmDashboardApp.#onSwitchTab,
      toggleAssignedFilter: GmDashboardApp.#onToggleAssignedFilter,
      sendAllQuiz: GmDashboardApp.#onSendAllQuiz,
      openBroadcastMessage: GmDashboardApp.#onOpenBroadcastMessage,
      openMessageHistory: GmDashboardApp.#onOpenMessageHistory,
      applyPlayerRank: GmDashboardApp.#onApplyPlayerRank,
      pushActorQuiz: GmDashboardApp.#onPushActorQuiz,
      openActorMessage: GmDashboardApp.#onOpenActorMessage,
      openActorStatus: GmDashboardApp.#onOpenActorStatus,
      manageActorTitles: GmDashboardApp.#onManageActorTitles,
      resetActorAwakening: GmDashboardApp.#onResetActorAwakening,
      manageCatalogTitles: GmDashboardApp.#onManageCatalogTitles,
      rescanClasses: GmDashboardApp.#onRescanClasses,
      togglePackExclusion: GmDashboardApp.#onTogglePackExclusion,
      toggleClassExclusion: GmDashboardApp.#onToggleClassExclusion,
      saveIntro: GmDashboardApp.#onSaveIntro,
      resetIntro: GmDashboardApp.#onResetIntro,
      previewQuiz: GmDashboardApp.#onPreviewQuiz,
      syncTrollCompendium: GmDashboardApp.#onSyncTrollCompendium,
      openTrollCompendium: GmDashboardApp.#onOpenTrollCompendium,
      createCustomQuiz: GmDashboardApp.#onCreateCustomQuiz,
      editCustomQuiz: GmDashboardApp.#onEditCustomQuiz,
      sendCustomQuizAll: GmDashboardApp.#onSendCustomQuizAll,
      sendCustomQuizOne: GmDashboardApp.#onSendCustomQuizOne,
      previewCustomQuiz: GmDashboardApp.#onPreviewCustomQuiz,
      resetCustomQuiz: GmDashboardApp.#onResetCustomQuiz,
      deleteCustomQuiz: GmDashboardApp.#onDeleteCustomQuiz,
      createInvestigation: GmDashboardApp.#onCreateInvestigation,
      openInvestigation: GmDashboardApp.#onOpenInvestigation,
      pushInvestigationAll: GmDashboardApp.#onPushInvestigationAll,
      toggleInvestigationVisibility: GmDashboardApp.#onToggleInvestigationVisibility,
      deleteInvestigation: GmDashboardApp.#onDeleteInvestigation
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/gm-dashboard.hbs"
    }
  };

  #hookEntries = [];
  #debouncedRender = null;

  constructor(options = {}) {
    super(options);
    this.activeTab = "players";
    this.onlyAssignedCharacters = false;
    this.#debouncedRender = foundry.utils.debounce(() => {
      if (this.rendered) this.render({ force: false });
    }, 150);
  }

  static open() {
    if (!game.user.isGM) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
      return null;
    }

    const instances = typeof GmDashboardApp.instances === "function"
      ? GmDashboardApp.instances()
      : Array.from(foundry.applications.instances.values()).filter((a) => a instanceof GmDashboardApp);

    for (const app of instances) {
      app.render({ force: true });
      app.bringToFront();
      return app;
    }

    const app = new GmDashboardApp();
    app.render({ force: true });
    return app;
  }

  async _prepareContext() {
    const characters = game.actors.filter((a) => a.type === "character");
    const assignedMap = new Map();
    for (const user of game.users) {
      if (!user.isGM && user.character) {
        assignedMap.set(user.character.id, user);
      }
    }

    let actorRows = characters.map((actor) => {
      const assignedUser = assignedMap.get(actor.id) ?? null;
      const ownerUsers = game.users.filter(
        (u) => !u.isGM && actor.testUserPermission(u, "OWNER")
      );
      const primaryUser = assignedUser ?? ownerUsers[0] ?? null;
      const lumiel = getLumielData(actor);
      const rankInfo = getRankInfo(lumiel.rank);
      const activeTitle = lumiel.titles.find((t) => t.id === lumiel.activeTitleId) ?? null;
      const classItems = actor.items.filter((i) => i.type === "class");
      const classLabel = classItems.length > 0
        ? classItems.map((c) => `${c.name} (${c.system?.levels ?? 1})`).join(", ")
        : game.i18n.localize("LUMIEL.GmDashboard.NoClassBadge");

      const progress = liveQuizProgress.get(actor.id);
      let quizStatusText = game.i18n.localize("LUMIEL.GmDashboard.QuizStatusPending");
      let quizStatusClass = "is-pending";
      if (lumiel.awakening?.completed) {
        quizStatusText = game.i18n.format("LUMIEL.GmDashboard.QuizStatusDone", {
          className: lumiel.awakening.chosenClassName || classLabel
        });
        quizStatusClass = lumiel.awakening.chosenType === "troll" ? "is-troll" : "is-done";
      } else if (progress) {
        quizStatusText = game.i18n.format("LUMIEL.GmDashboard.QuizStatusProgress", {
          step: progress.step,
          total: progress.totalSteps
        });
        quizStatusClass = "is-progress";
      }

      return {
        id: actor.id,
        name: actor.name,
        img: actor.img || "icons/svg/mystery-man.svg",
        hasOwner: Boolean(primaryUser),
        playerName: primaryUser?.name ?? game.i18n.localize("LUMIEL.GmDashboard.NoOwnerBadge"),
        isOnline: Boolean(primaryUser?.active),
        classLabel,
        rankInfo,
        rankChoices: RANKS.map((r) => ({ ...r, selected: r.id === rankInfo.id })),
        activeTitleName: activeTitle?.name ?? null,
        titleCount: lumiel.titles.length,
        quizStatusText,
        quizStatusClass,
        systemNote: lumiel.systemNote
      };
    });

    if (this.onlyAssignedCharacters) {
      actorRows = actorRows.filter((r) => r.hasOwner);
    }

    let cached = game.settings.get(MODULE_ID, "discoveredClassesCache");
    if (!cached?.allClasses?.length) {
      cached = await refreshAndCacheClasses();
    }

    const excludedPacks = new Set(game.settings.get(MODULE_ID, "excludedPacks") ?? []);
    const excludedUuids = new Set(game.settings.get(MODULE_ID, "excludedClassUuids") ?? []);

    const packsSummary = (cached.packsSummary ?? []).map((p) => ({
      ...p,
      included: !excludedPacks.has(p.packId)
    }));

    const allClasses = (cached.allClasses ?? []).map((c) => {
      const isExcluded = excludedPacks.has(c.packId) || excludedUuids.has(c.uuid);
      return {
        ...c,
        included: !isExcluded,
        packExcluded: excludedPacks.has(c.packId),
        archetypeLabel: ARCHETYPES[c.archetype]?.label ?? "Polyvalent"
      };
    });

    const activeCount = allClasses.filter((c) => c.included).length;

    const introText = game.settings.get(MODULE_ID, "introNarrative") || DEFAULT_INTRO_NARRATIVE;

    const customQuizzes = getCustomQuizzes().map((q) => {
      const outcomes = (q.outcomes ?? []).map((o) => ({
        id: o.id,
        name: o.name,
        color: o.color || "#00e5ff",
        docsCount: o.linkedDocs?.length ?? 0,
        isClaimed: Boolean(o.claimedBy),
        claimerLabel: o.claimedBy ? `${o.claimedBy.actorName || o.claimedBy.userName || "Joueur"}` : ""
      }));
      const claimedCount = outcomes.filter((o) => o.isClaimed).length;
      return {
        id: q.id,
        title: q.title,
        uniqueResults: Boolean(q.uniqueResults),
        questionsCount: q.questions?.length ?? 0,
        outcomesCount: outcomes.length,
        claimedCount,
        outcomes
      };
    });

    const investigations = getInvestigations().map((inv) => {
      const clues = inv.clues ?? [];
      const gmConclusions = (inv.gmBoard?.nodes ?? []).filter((n) => n.kind === "conclusion");
      return {
        id: inv.id,
        title: inv.title,
        code: inv.code || "",
        visibleToPlayers: Boolean(inv.visibleToPlayers),
        cluesCount: clues.length,
        revealedCount: clues.filter((c) => c.revealed).length,
        playerNodesCount: inv.playerBoard?.nodes?.length ?? 0,
        gmConclusionsCount: gmConclusions.length
      };
    });

    return {
      activeTab: this.activeTab,
      isPlayersTab: this.activeTab === "players",
      isClassesTab: this.activeTab === "classes",
      isConfigTab: this.activeTab === "config",
      isQuizzesTab: this.activeTab === "quizzes",
      isInvestigationsTab: this.activeTab === "investigations",
      onlyAssignedCharacters: this.onlyAssignedCharacters,
      actorRows,
      allCharacters: characters.map((a) => ({ id: a.id, name: a.name })),
      tabClassesLabel: game.i18n.format("LUMIEL.GmDashboard.TabClasses", {
        count: activeCount
      }),
      tabQuizzesLabel: game.i18n.format("LUMIEL.GmDashboard.TabQuizzes", {
        count: customQuizzes.length
      }),
      tabInvestigationsLabel: game.i18n.format("LUMIEL.GmDashboard.TabInvestigations", {
        count: investigations.length
      }),
      classCatalogHeading: game.i18n.format("LUMIEL.GmDashboard.ClassCatalogHeading", {
        activeCount,
        totalCount: allClasses.length
      }),
      packsSummary,
      allClasses,
      introText,
      trollClasses: TROLL_CLASSES.map((tr) => ({
        ...tr,
        img: getTrollClassIcon(tr)
      })),
      trollCatalogHeading: game.i18n.format("LUMIEL.GmDashboard.TrollCatalogHeading", {
        count: TROLL_CLASSES.length
      }),
      customQuizzes,
      investigations
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const refresh = () => this.#debouncedRender?.();
    for (const hookName of ["updateActor", "createItem", "deleteItem", "userConnected"]) {
      const id = Hooks.on(hookName, refresh);
      this.#hookEntries.push({ hookName, id });
    }
    const settingId = Hooks.on("updateSetting", (setting) => {
      if (
        setting?.key === `${MODULE_ID}.customQuizzes` ||
        setting?.key === `${MODULE_ID}.investigations`
      ) {
        this.#debouncedRender?.();
      }
    });
    this.#hookEntries.push({ hookName: "updateSetting", id: settingId });
  }

  async _onClose(options) {
    for (const entry of this.#hookEntries) {
      Hooks.off(entry.hookName, entry.id);
    }
    this.#hookEntries = [];
    await super._onClose(options);
  }

  static async #onSwitchTab(event, target) {
    const tab = target.dataset.tab;
    if (!tab) return;
    this.activeTab = tab;
    this.render({ force: false });
  }

  static async #onToggleAssignedFilter() {
    this.onlyAssignedCharacters = !this.onlyAssignedCharacters;
    this.render({ force: false });
  }

  static async #onSendAllQuiz() {
    pushQuizToAllPlayers();
  }

  static async #onOpenBroadcastMessage() {
    SystemMessageComposerApp.open({ target: "all" });
  }

  static async #onOpenMessageHistory() {
    MessageHistoryApp.open();
  }

  static async #onApplyPlayerRank(event, target) {
    const actorId = target.dataset.actorId;
    const actor = game.actors.get(actorId);
    const select = this.element.querySelector(`select[data-rank-select='${actorId}']`);
    if (!actor || !select) return;
    await setActorRank(actor, select.value, { notify: true });
    this.render({ force: false });
  }

  static async #onPushActorQuiz(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor) return;
    pushQuizToActor(actor);
  }

  static async #onOpenActorMessage(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor) return;
    SystemMessageComposerApp.open({ actor });
  }

  static async #onOpenActorStatus(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor) return;
    StatusWindowApp.openForActor(actor);
  }

  static async #onResetActorAwakening(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor) return;
    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.ConfirmResetTitle") },
      content: game.i18n.format("LUMIEL.GmDashboard.ConfirmResetBody", {
        actorName: foundry.utils.escapeHTML(actor.name)
      }),
      yes: { label: "Réinitialiser", icon: "fa-solid fa-rotate-left", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;
    await resetActorAwakening(actor);
    this.render({ force: false });
  }

  static async #onManageActorTitles(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (!actor) return;
    await this.#openActorTitlesDialog(actor);
    this.render({ force: false });
  }

  async #openActorTitlesDialog(actor) {
    const esc = foundry.utils.escapeHTML;
    const lumiel = getLumielData(actor);
    const catalog = getTitleCatalog();

    const catalogOptions = catalog
      .map((t) => {
        const bonusSuffix = t.bonusLabel ? ` — ${t.bonusLabel}` : "";
        return `<option value="${esc(t.id)}">${esc(t.name)} [${esc(getRarityInfo(t.rarity).label)}]${esc(bonusSuffix)}</option>`;
      })
      .join("");

    const rarityOptions = Object.values(RARITIES)
      .map((r) => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
      .join("");

    const presetOptions = TITLE_EFFECT_PRESETS
      .map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`)
      .join("");

    const enrichedActorTitles = lumiel.titles.map((t) => enrichTitleData(t));
    const existingListHtml = enrichedActorTitles.length > 0
      ? enrichedActorTitles.map((t) => {
          const isActive = t.id === lumiel.activeTitleId;
          const bonusBadge = t.bonusLabel ? ` <small class="lumiel-dialog-bonus">(${esc(t.bonusLabel)})</small>` : "";
          const iconImg = t.img ? `<img src="${esc(t.img)}" alt="" class="lumiel-dialog-title-icon" />` : "";
          return `
            <div class="lumiel-dialog-title-row">
              <span class="lumiel-dialog-title-label">${iconImg}<span><strong>« ${esc(t.name)} »</strong> <small>[${esc(getRarityInfo(t.rarity).label)}]</small>${bonusBadge}${isActive ? " — <em>ACTIF</em>" : ""}</span></span>
              <span class="lumiel-dialog-title-btns">
                ${!isActive ? `<button type="button" data-lumiel-equip="${esc(t.id)}">Équiper</button>` : ""}
                <button type="button" data-lumiel-remove="${esc(t.id)}">Retirer</button>
              </span>
            </div>
          `;
        }).join("")
      : `<p class="lumiel-muted">Aucun titre débloqué pour le moment.</p>`;

    const content = `
      <div class="lumiel-dialog-box">
        <h4>Titres actuels de ${esc(actor.name)}</h4>
        <div class="lumiel-dialog-titles-list">${existingListHtml}</div>
        <hr>
        <h4>${esc(game.i18n.localize("LUMIEL.GmDashboard.SelectCatalogTitle"))}</h4>
        <div class="form-group">
          <select name="catalogTitleId">${catalogOptions}</select>
        </div>
        <hr>
        <h4>${esc(game.i18n.localize("LUMIEL.GmDashboard.CreateCustomTitle"))}</h4>
        <div class="form-group">
          <input type="text" name="customName" placeholder="${esc(game.i18n.localize("LUMIEL.GmDashboard.TitleNamePlaceholder"))}" />
        </div>
        <div class="form-group">
          <select name="customRarity">${rarityOptions}</select>
        </div>
        <div class="form-group">
          <input type="text" name="customDesc" placeholder="${esc(game.i18n.localize("LUMIEL.GmDashboard.TitleDescPlaceholder"))}" />
        </div>
        <div class="form-group">
          <label>${esc(game.i18n.localize("LUMIEL.GmDashboard.CustomEffectPresetLabel"))}</label>
          <select name="customEffectPreset">${presetOptions}</select>
        </div>
        <div class="lumiel-custom-effect-row" data-lumiel-custom-effect hidden>
          <input type="text" name="customEffectKey" placeholder="${esc(game.i18n.localize("LUMIEL.GmDashboard.CustomEffectKeyPlaceholder"))}" />
          <input type="text" name="customEffectValue" placeholder="${esc(game.i18n.localize("LUMIEL.GmDashboard.CustomEffectValuePlaceholder"))}" />
        </div>
        <label class="lumiel-dialog-check">
          <input type="checkbox" name="equipNow" checked />
          ${esc(game.i18n.localize("LUMIEL.GmDashboard.EquipImmediately"))}
        </label>
        <label class="lumiel-dialog-check">
          <input type="checkbox" name="saveToCatalog" checked />
          ${esc(game.i18n.localize("LUMIEL.GmDashboard.SaveToCatalog"))}
        </label>
        <hr>
        <h4>${esc(game.i18n.localize("LUMIEL.GmDashboard.SystemNoteLabel"))}</h4>
        <textarea name="systemNote" rows="2">${esc(lumiel.systemNote || "")}</textarea>
      </div>
    `;

    const action = await DialogV2.wait({
      window: {
        title: game.i18n.format("LUMIEL.GmDashboard.TitleManagerTitle", { actorName: actor.name })
      },
      position: { width: 540 },
      content,
      render: (ev, dialog) => {
        const el = dialog.element;
        el.querySelectorAll("[data-lumiel-equip]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            await equipActorTitle(actor, btn.dataset.lumielEquip);
            dialog.close();
          });
        });
        el.querySelectorAll("[data-lumiel-remove]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            await removeActorTitle(actor, btn.dataset.lumielRemove);
            dialog.close();
          });
        });
        const presetSelect = el.querySelector("select[name='customEffectPreset']");
        const customBox = el.querySelector("[data-lumiel-custom-effect]");
        if (presetSelect && customBox) {
          const updateVisibility = () => {
            customBox.hidden = presetSelect.value !== "custom";
          };
          presetSelect.addEventListener("change", updateVisibility);
          updateVisibility();
        }
      },
      buttons: [
        {
          action: "grantCatalog",
          label: "Débloquer (Catalogue)",
          icon: "fa-solid fa-award",
          callback: (event, button) => {
            const form = button.form;
            return {
              mode: "catalog",
              catalogTitleId: form.elements.catalogTitleId.value,
              equipNow: form.elements.equipNow.checked
            };
          }
        },
        {
          action: "grantCustom",
          label: "Créer & Débloquer",
          icon: "fa-solid fa-plus",
          callback: (event, button) => {
            const form = button.form;
            return {
              mode: "custom",
              name: form.elements.customName.value.trim(),
              rarity: form.elements.customRarity.value,
              description: form.elements.customDesc.value.trim(),
              effectPresetId: form.elements.customEffectPreset.value,
              customEffectKey: form.elements.customEffectKey?.value?.trim() || "",
              customEffectValue: form.elements.customEffectValue?.value?.trim() || "",
              equipNow: form.elements.equipNow.checked,
              saveToCatalog: form.elements.saveToCatalog.checked
            };
          }
        },
        {
          action: "saveNote",
          label: game.i18n.localize("LUMIEL.GmDashboard.SaveNoteButton"),
          icon: "fa-solid fa-terminal",
          callback: (event, button) => ({
            mode: "note",
            systemNote: button.form.elements.systemNote.value
          })
        }
      ],
      close: () => null
    });

    if (!action) return;

    if (action.mode === "catalog") {
      const picked = catalog.find((t) => t.id === action.catalogTitleId);
      if (picked) {
        await grantActorTitle(actor, picked, { equip: action.equipNow, notify: true });
      }
    } else if (action.mode === "custom" && action.name) {
      let changes = [];
      let bonusLabel = "";
      if (action.effectPresetId === "custom") {
        if (action.customEffectKey && action.customEffectValue) {
          changes = sanitizeTitleChanges([
            {
              key: action.customEffectKey,
              type: "add",
              value: action.customEffectValue,
              phase: "initial"
            }
          ]);
          bonusLabel = `${action.customEffectValue} (${action.customEffectKey})`;
        }
      } else {
        const preset = TITLE_EFFECT_PRESETS.find((p) => p.id === action.effectPresetId);
        if (preset) {
          changes = sanitizeTitleChanges(preset.changes);
          bonusLabel = preset.bonusLabel || "";
        }
      }

      const customId = `custom-${foundry.utils.randomID(10)}`;
      const customTitle = {
        id: customId,
        name: action.name,
        rarity: action.rarity || "common",
        description: action.description || "",
        effectPresetId: action.effectPresetId || "none",
        img: getTitleIcon({
          id: customId,
          name: action.name,
          effectPresetId: action.effectPresetId || "none"
        }),
        bonusLabel,
        changes
      };
      if (action.saveToCatalog) {
        const existingCustom = game.settings.get(MODULE_ID, "customTitles") ?? [];
        await game.settings.set(MODULE_ID, "customTitles", [...existingCustom, customTitle]);
      }
      await grantActorTitle(actor, customTitle, { equip: action.equipNow, notify: true });
    } else if (action.mode === "note") {
      await setActorSystemNote(actor, action.systemNote);
    }
  }

  static async #onManageCatalogTitles() {
    const esc = foundry.utils.escapeHTML;
    const customTitles = (game.settings.get(MODULE_ID, "customTitles") ?? []).map((t) => enrichTitleData(t));
    const listHtml = customTitles.length > 0
      ? customTitles.map((t) => {
          const iconImg = t.img ? `<img src="${esc(t.img)}" alt="" class="lumiel-dialog-title-icon" />` : "";
          return `
            <div class="lumiel-dialog-title-row">
              <span class="lumiel-dialog-title-label">${iconImg}<span><strong>« ${esc(t.name)} »</strong> [${esc(getRarityInfo(t.rarity).label)}]${t.bonusLabel ? ` <small class="lumiel-dialog-bonus">(${esc(t.bonusLabel)})</small>` : ""}</span></span>
              <button type="button" data-lumiel-del-catalog="${esc(t.id)}">${esc(game.i18n.localize("LUMIEL.GmDashboard.DeleteFromCatalog"))}</button>
            </div>
          `;
        }).join("")
      : `<p>Aucun titre personnalisé enregistré. Créez-en via « Titres / Note » sur un personnage.</p>`;

    await DialogV2.wait({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.CatalogManagerTitle") },
      position: { width: 480 },
      content: `<div class="lumiel-dialog-box">${listHtml}</div>`,
      render: (ev, dialog) => {
        dialog.element.querySelectorAll("[data-lumiel-del-catalog]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const next = customTitles.filter((t) => t.id !== btn.dataset.lumielDelCatalog);
            await game.settings.set(MODULE_ID, "customTitles", next);
            dialog.close();
          });
        });
      },
      buttons: [{ action: "ok", label: "Fermer", default: true }],
      close: () => null
    });
  }

  static async #onRescanClasses() {
    const cache = await refreshAndCacheClasses();
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.ClassCacheRefreshed", {
        count: cache.allClasses.length,
        packs: cache.packsSummary.length
      })
    );
    this.render({ force: false });
  }

  static async #onTogglePackExclusion(event, target) {
    const packId = target.dataset.packId;
    if (!packId) return;
    const current = new Set(game.settings.get(MODULE_ID, "excludedPacks") ?? []);
    if (current.has(packId)) current.delete(packId);
    else current.add(packId);
    await game.settings.set(MODULE_ID, "excludedPacks", Array.from(current));
    await refreshAndCacheClasses();
    this.render({ force: false });
  }

  static async #onToggleClassExclusion(event, target) {
    const uuid = target.dataset.classUuid;
    if (!uuid) return;
    const current = new Set(game.settings.get(MODULE_ID, "excludedClassUuids") ?? []);
    if (current.has(uuid)) current.delete(uuid);
    else current.add(uuid);
    await game.settings.set(MODULE_ID, "excludedClassUuids", Array.from(current));
    await refreshAndCacheClasses();
    this.render({ force: false });
  }

  static async #onSaveIntro() {
    const textarea = this.element.querySelector("textarea[name='introNarrative']");
    if (!textarea) return;
    await game.settings.set(MODULE_ID, "introNarrative", textarea.value.trim() || DEFAULT_INTRO_NARRATIVE);
    ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.IntroSaved"));
    this.render({ force: false });
  }

  static async #onResetIntro() {
    await game.settings.set(MODULE_ID, "introNarrative", DEFAULT_INTRO_NARRATIVE);
    ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.IntroReset"));
    this.render({ force: false });
  }

  static async #onPreviewQuiz() {
    const select = this.element.querySelector("select[name='previewActorId']");
    const actor = game.actors.get(select?.value) ?? game.actors.find((a) => a.type === "character");
    if (!actor) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoActorSelected"));
      return;
    }
    pushQuizToActor(actor, { forcePreview: true });
  }

  static async #onSyncTrollCompendium() {
    await ensureResolvedIcons({ forceRefresh: true });
    await ensureTrollCompendium({ forceRebuild: true, silent: false });
    for (const actor of game.actors ?? []) {
      if (actor.type !== "character") continue;
      await upgradeExistingActorTrollIcons(actor);
      if (actorNeedsTitleEffectSync(actor)) {
        await syncActorTitleEffects(actor);
      }
    }
    this.render({ force: false });
  }

  static async #onOpenTrollCompendium() {
    await openTrollCompendium();
  }

  static async #onCreateCustomQuiz() {
    CustomQuizEditorApp.open(null);
  }

  static async #onEditCustomQuiz(event, target) {
    const quizId = target.dataset.quizId;
    if (!quizId) return;
    CustomQuizEditorApp.open(quizId);
  }

  static async #onSendCustomQuizAll(event, target) {
    const quizId = target.dataset.quizId;
    if (!quizId) return;
    pushCustomQuizToAllPlayers(quizId);
  }

  static async #onSendCustomQuizOne(event, target) {
    const quizId = target.dataset.quizId;
    if (!quizId) return;

    const characters = game.actors
      .filter((a) => a.type === "character")
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));

    if (characters.length === 0) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoActorSelected"));
      return;
    }

    const esc = foundry.utils.escapeHTML;
    const optionsHtml = characters
      .map((a) => {
        const owner = game.users.find(
          (u) => !u.isGM && (u.character?.id === a.id || a.testUserPermission(u, "OWNER"))
        );
        const tag = owner ? `${owner.name}${owner.active ? " — EN LIGNE" : " — hors ligne"}` : "aucun joueur";
        return `<option value="${esc(a.id)}">${esc(a.name)} (${esc(tag)})</option>`;
      })
      .join("");

    const pickedActorId = await DialogV2.wait({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.SendQuizOneTitle") },
      position: { width: 420 },
      content: `
        <div class="lumiel-dialog-box">
          <p>${esc(game.i18n.localize("LUMIEL.GmDashboard.SendQuizOnePrompt"))}</p>
          <select name="targetActorId">${optionsHtml}</select>
        </div>
      `,
      buttons: [
        {
          action: "send",
          label: "Envoyer",
          icon: "fa-solid fa-paper-plane",
          default: true,
          callback: (ev, btn) => btn.form.elements.targetActorId.value
        },
        {
          action: "cancel",
          label: "Annuler",
          callback: () => null
        }
      ],
      close: () => null
    });

    if (!pickedActorId) return;
    const actor = game.actors.get(pickedActorId);
    if (actor) {
      pushCustomQuizToActor(quizId, actor, { forcePreview: false });
    }
  }

  static async #onPreviewCustomQuiz(event, target) {
    const quizId = target.dataset.quizId;
    if (!quizId) return;
    const previewActor =
      canvas?.tokens?.controlled?.[0]?.actor ??
      game.actors?.find((a) => a.type === "character") ??
      null;
    game.modules.get(MODULE_ID)?.api?.openCustomQuiz?.(quizId, previewActor, {
      previewMode: true
    });
  }

  static async #onResetCustomQuiz(event, target) {
    const quizId = target.dataset.quizId;
    const quiz = getCustomQuizzes().find((q) => q.id === quizId);
    if (!quiz) return;

    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.ConfirmResetQuizTitle") },
      content: game.i18n.format("LUMIEL.GmDashboard.ConfirmResetQuizBody", {
        quiz: foundry.utils.escapeHTML(quiz.title)
      }),
      yes: { label: "Réinitialiser", icon: "fa-solid fa-rotate-left", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await resetCustomQuizClaims(quizId);
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.CustomQuizReset", { quiz: quiz.title })
    );
    this.render({ force: false });
  }

  static async #onDeleteCustomQuiz(event, target) {
    const quizId = target.dataset.quizId;
    const quiz = getCustomQuizzes().find((q) => q.id === quizId);
    if (!quiz) return;

    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.ConfirmDeleteQuizTitle") },
      content: game.i18n.format("LUMIEL.GmDashboard.ConfirmDeleteQuizBody", {
        quiz: foundry.utils.escapeHTML(quiz.title)
      }),
      yes: { label: "Supprimer", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await deleteCustomQuiz(quizId);
    this.render({ force: false });
  }

  static async #onCreateInvestigation() {
    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Titre de l'enquête</label>
          <input type="text" name="title" placeholder="Ex : L'Incendie des Docks Éthériques" />
        </div>
        <div class="form-group">
          <label>Code dossier</label>
          <input type="text" name="code" value="DOSSIER-${Math.floor(10 + Math.random() * 89)}" />
        </div>
        <div class="form-group">
          <label>Accroche initiale pour les joueurs</label>
          <textarea name="summary" rows="3" placeholder="Contexte visible par les joueurs…"></textarea>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="visibleToPlayers" checked />
            <span>Dossier visible aux joueurs</span>
          </label>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: "Nouveau dossier d'enquête" },
      position: { width: 480 },
      content,
      buttons: [
        {
          action: "create",
          label: "Créer & Ouvrir",
          icon: "fa-solid fa-plus",
          default: true,
          callback: (ev, btn) => {
            const el = btn.form.elements;
            return {
              title: el.title.value,
              code: el.code.value,
              summary: el.summary.value,
              visibleToPlayers: el.visibleToPlayers.checked
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    const res = await mutateInvestigation("createInvestigation", result);
    this.render({ force: false });
    if (res?.investigation?.id) {
      InvestigationBoardApp.open(res.investigation.id, { boardMode: "gm" });
    }
  }

  static async #onOpenInvestigation(event, target) {
    const invId = target.dataset.investigationId || null;
    InvestigationBoardApp.open(invId);
  }

  static async #onPushInvestigationAll(event, target) {
    const invId = target.dataset.investigationId;
    if (!invId) return;
    await pushInvestigationToAllPlayers(invId);
  }

  static async #onToggleInvestigationVisibility(event, target) {
    const invId = target.dataset.investigationId;
    const inv = getInvestigations().find((i) => i.id === invId);
    if (!inv) return;
    await mutateInvestigation("updateInvestigationMeta", {
      investigationId: invId,
      visibleToPlayers: !inv.visibleToPlayers
    });
    this.render({ force: false });
  }

  static async #onDeleteInvestigation(event, target) {
    const invId = target.dataset.investigationId;
    const inv = getInvestigations().find((i) => i.id === invId);
    if (!inv) return;

    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.GmDashboard.ConfirmDeleteInvestigationTitle") },
      content: game.i18n.format("LUMIEL.GmDashboard.ConfirmDeleteInvestigationBody", {
        title: foundry.utils.escapeHTML(inv.title)
      }),
      yes: { label: "Supprimer", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation("deleteInvestigation", { investigationId: invId });
    this.render({ force: false });
  }
}
