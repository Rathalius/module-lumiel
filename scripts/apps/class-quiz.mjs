import {
  MODULE_ID,
  ARCHETYPES,
  DEFAULT_TITLES,
  DEFAULT_INTRO_NARRATIVE,
  getLumielData
} from "../constants.mjs";
import {
  ORIGIN_MEMORIES,
  QUIZ_QUESTIONS,
  scoreDiscoveredClasses
} from "../quiz-data.mjs";
import {
  getAvailableClassesForQuiz,
  resolveClassItemData
} from "../class-discovery.mjs";
import {
  pickTrollClassForProfile
} from "../troll-classes.mjs";
import {
  resolveTrollClassItemData,
  applyClassItemToActor
} from "../troll-compendium.mjs";
import { getTrollClassIcon, getTitleIcon } from "../icon-resolver.mjs";
import { showSystemAlert, playSystemSound } from "../system-overlay.mjs";
import {
  SOCKET_EVENTS,
  emitToSocket,
  updateActorLumielFlags,
  grantActorTitle,
  setActorRank,
  postAwakeningChatCard
} from "../socket.mjs";
import { StatusWindowApp } from "./status-window.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const SPELLCASTING_LABELS = {
  none: "Martiale",
  full: "Lanceur complet",
  half: "Demi-lanceur",
  third: "Tiers-lanceur",
  pact: "Pacte occulte",
  artificer: "Magitech / Artificier"
};

export class ClassQuizApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["module-lumiel", "lumiel-app", "lumiel-quiz-app"],
    tag: "div",
    window: {
      title: "LUMIEL.Quiz.Title",
      icon: "fa-solid fa-clipboard-question",
      resizable: true
    },
    position: {
      width: 820,
      height: 700
    },
    actions: {
      startQuiz: ClassQuizApp.#onStartQuiz,
      selectMemory: ClassQuizApp.#onSelectMemory,
      answerQuestion: ClassQuizApp.#onAnswerQuestion,
      previousStep: ClassQuizApp.#onPreviousStep,
      toggleAllClasses: ClassQuizApp.#onToggleAllClasses,
      pickCalibrationClass: ClassQuizApp.#onPickCalibrationClass,
      confirmRealClass: ClassQuizApp.#onConfirmRealClass,
      confirmTrollClass: ClassQuizApp.#onConfirmTrollClass,
      openStatusAfterQuiz: ClassQuizApp.#onOpenStatusAfterQuiz,
      closeQuiz: ClassQuizApp.#onCloseQuiz,
      switchToRealMode: ClassQuizApp.#onSwitchToRealMode
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/class-quiz.hbs"
    }
  };

  constructor(actor, options = {}) {
    options.id = `module-lumiel-quiz-${actor.id}`;
    super(options);
    this.actor = actor;
    this.previewMode = Boolean(options.previewMode);

    this.phase = "intro";
    this.questionIndex = 0;
    this.selectedMemory = null;
    this.answers = [];
    this.lastQuip = "";
    this.rankedClasses = [];
    this.chosenRealClass = null;
    this.offeredTrollClass = null;
    this.showAllClasses = false;
    this.isSubmitting = false;
    this.completionResult = null;
  }

  get title() {
    const modeTag = this.previewMode ? " [APERÇU MJ]" : "";
    return `SYSTÈME // PROTOCOLE D'ÉVEIL — ${this.actor.name}${modeTag}`;
  }

  static openForActor(actor, { previewMode = false } = {}) {
    if (!actor) return null;

    if (!previewMode && !game.user.isGM) {
      const lumiel = getLumielData(actor);
      if (lumiel.awakening?.completed) {
        ui.notifications?.info(
          game.i18n.format("LUMIEL.Notifications.AlreadyAwakened", { actor: actor.name })
        );
        return StatusWindowApp.openForActor(actor);
      }
    }

    const instances = typeof ClassQuizApp.instances === "function"
      ? ClassQuizApp.instances()
      : Array.from(foundry.applications.instances.values()).filter((a) => a instanceof ClassQuizApp);

    for (const app of instances) {
      if (app.actor?.id === actor.id) {
        app.previewMode = previewMode;
        app.render({ force: true });
        app.bringToFront();
        return app;
      }
    }

    const app = new ClassQuizApp(actor, { previewMode });
    app.render({ force: true });
    return app;
  }

  #computeProfileTotals() {
    const archetypeScores = Object.fromEntries(Object.keys(ARCHETYPES).map((k) => [k, 0]));
    const classBoosts = {};
    const trollTags = {};
    const reasonSnippets = [];

    if (this.selectedMemory) {
      for (const [k, v] of Object.entries(this.selectedMemory.weights ?? {})) {
        archetypeScores[k] = (archetypeScores[k] ?? 0) + Number(v ?? 0);
      }
      for (const [tag, v] of Object.entries(this.selectedMemory.trollTags ?? {})) {
        trollTags[tag] = (trollTags[tag] ?? 0) + Number(v ?? 0);
      }
      if (this.selectedMemory.reasonTag) {
        reasonSnippets.push({
          text: this.selectedMemory.reasonTag,
          trollTags: this.selectedMemory.trollTags ?? {}
        });
      }
    }

    for (const ans of this.answers) {
      if (!ans) continue;
      for (const [k, v] of Object.entries(ans.weights ?? {})) {
        archetypeScores[k] = (archetypeScores[k] ?? 0) + Number(v ?? 0);
      }
      for (const [clsKey, boost] of Object.entries(ans.classBoosts ?? {})) {
        classBoosts[clsKey] = (classBoosts[clsKey] ?? 0) + Number(boost ?? 0);
      }
      for (const [tag, v] of Object.entries(ans.trollTags ?? {})) {
        trollTags[tag] = (trollTags[tag] ?? 0) + Number(v ?? 0);
      }
      if (ans.reasonTag) {
        reasonSnippets.push({
          text: ans.reasonTag,
          trollTags: ans.trollTags ?? {}
        });
      }
    }

    return { archetypeScores, classBoosts, trollTags, reasonSnippets };
  }

  #notifyProgress(stepNumber) {
    if (this.previewMode) return;
    emitToSocket(SOCKET_EVENTS.QUIZ_PROGRESS, {
      actorId: this.actor.id,
      phase: this.phase,
      step: stepNumber,
      totalSteps: QUIZ_QUESTIONS.length + 2
    });
  }

  async _prepareContext() {
    const rawIntro = game.settings.get(MODULE_ID, "introNarrative") || DEFAULT_INTRO_NARRATIVE;
    const introParagraphs = rawIntro
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const stepPhases = [
      { id: "intro", label: game.i18n.localize("LUMIEL.Quiz.StepIntro"), active: this.phase === "intro", done: this.phase !== "intro" },
      { id: "memory", label: game.i18n.localize("LUMIEL.Quiz.StepMemory"), active: this.phase === "memory", done: ["questions", "calibration", "verdict", "complete"].includes(this.phase) },
      { id: "questions", label: game.i18n.localize("LUMIEL.Quiz.StepQuestions"), active: this.phase === "questions", done: ["calibration", "verdict", "complete"].includes(this.phase) },
      { id: "calibration", label: game.i18n.localize("LUMIEL.Quiz.StepCalibration"), active: this.phase === "calibration", done: ["verdict", "complete"].includes(this.phase) },
      { id: "verdict", label: game.i18n.localize("LUMIEL.Quiz.StepVerdict"), active: this.phase === "verdict", done: this.phase === "complete" },
      { id: "complete", label: game.i18n.localize("LUMIEL.Quiz.StepComplete"), active: this.phase === "complete", done: false }
    ];

    const currentQuestion = QUIZ_QUESTIONS[this.questionIndex] ?? null;
    const totalQuestions = QUIZ_QUESTIONS.length;
    const questionProgressPercent = Math.round(((this.questionIndex + 1) / totalQuestions) * 100);

    const topCandidates = this.rankedClasses.slice(0, 4).map((cls, idx) => ({
      ...cls,
      isBest: idx === 0,
      spellcastingLabel: SPELLCASTING_LABELS[cls.spellcasting] ?? cls.spellcasting,
      archetypeLabel: ARCHETYPES[cls.archetype]?.label ?? "Polyvalent"
    }));

    const allCatalogClasses = this.rankedClasses.map((cls) => ({
      ...cls,
      spellcastingLabel: SPELLCASTING_LABELS[cls.spellcasting] ?? cls.spellcasting,
      archetypeLabel: ARCHETYPES[cls.archetype]?.label ?? "Polyvalent",
      isSelected: cls.uuid === this.chosenRealClass?.uuid
    }));

    const chosenRealDisplay = this.chosenRealClass
      ? {
          ...this.chosenRealClass,
          spellcastingLabel: SPELLCASTING_LABELS[this.chosenRealClass.spellcasting] ?? this.chosenRealClass.spellcasting
        }
      : null;

    return {
      actorName: this.actor.name,
      previewMode: this.previewMode,
      phase: this.phase,
      isIntro: this.phase === "intro",
      isMemory: this.phase === "memory",
      isQuestions: this.phase === "questions",
      isCalibration: this.phase === "calibration",
      isVerdict: this.phase === "verdict",
      isComplete: this.phase === "complete",
      stepPhases,
      introParagraphs,
      memories: ORIGIN_MEMORIES,
      selectedMemory: this.selectedMemory,
      currentQuestion,
      questionNumber: this.questionIndex + 1,
      totalQuestions,
      questionCounterText: game.i18n.format("LUMIEL.Quiz.QuestionCounter", {
        current: this.questionIndex + 1,
        total: totalQuestions
      }),
      questionProgressPercent,
      lastQuip: this.lastQuip,
      totalClassesCount: this.rankedClasses.length,
      calibrationSubtitle: game.i18n.format("LUMIEL.Quiz.CalibrationSubtitle", {
        count: this.rankedClasses.length
      }),
      topCandidates,
      showAllClasses: this.showAllClasses,
      toggleClassesLabel: this.showAllClasses
        ? game.i18n.localize("LUMIEL.Quiz.ToggleAllClassesHide")
        : game.i18n.format("LUMIEL.Quiz.ToggleAllClassesShow", { count: this.rankedClasses.length }),
      allCatalogClasses,
      chosenRealClass: chosenRealDisplay,
      offeredTrollClass: this.offeredTrollClass
        ? {
            ...this.offeredTrollClass,
            img: getTrollClassIcon(this.offeredTrollClass),
            title: this.offeredTrollClass.title
              ? {
                  ...this.offeredTrollClass.title,
                  img: getTitleIcon(this.offeredTrollClass.title)
                }
              : null
          }
        : null,
      isSubmitting: this.isSubmitting,
      completionResult: this.completionResult
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const searchInput = this.element.querySelector("[data-lumiel-class-search]");
    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        const query = event.target.value.trim().toLowerCase();
        const rows = this.element.querySelectorAll("[data-lumiel-catalog-row]");
        for (const row of rows) {
          const haystack = (row.dataset.searchText || "").toLowerCase();
          row.hidden = Boolean(query && !haystack.includes(query));
        }
      });
    }
  }

  static async #onStartQuiz() {
    playSystemSound("notify");
    this.phase = "memory";
    this.lastQuip = "";
    this.#notifyProgress(1);
    this.render({ force: false });
  }

  static async #onSelectMemory(event, target) {
    const memoryId = target.dataset.memoryId;
    const found = ORIGIN_MEMORIES.find((m) => m.id === memoryId);
    if (!found) return;
    playSystemSound("notify");
    this.selectedMemory = found;
    this.lastQuip = found.quip;
    this.phase = "questions";
    this.questionIndex = 0;
    this.#notifyProgress(2);
    this.render({ force: false });
  }

  static async #onAnswerQuestion(event, target) {
    const optionId = target.dataset.optionId;
    const question = QUIZ_QUESTIONS[this.questionIndex];
    const option = question?.options?.find((o) => o.id === optionId);
    if (!option) return;

    playSystemSound("notify");
    this.answers[this.questionIndex] = option;
    this.lastQuip = option.systemQuip || "";

    if (this.questionIndex + 1 < QUIZ_QUESTIONS.length) {
      this.questionIndex += 1;
      this.#notifyProgress(2 + this.questionIndex);
      this.render({ force: false });
      return;
    }

    const available = await getAvailableClassesForQuiz();
    const { archetypeScores, classBoosts, trollTags, reasonSnippets } = this.#computeProfileTotals();
    this.rankedClasses = scoreDiscoveredClasses(available, archetypeScores, classBoosts);
    this.chosenRealClass = this.rankedClasses[0] ?? null;
    this.offeredTrollClass = pickTrollClassForProfile({
      trollTags,
      archetypeScores,
      memoryId: this.selectedMemory?.id,
      realClassEntry: this.chosenRealClass,
      reasonSnippets
    });
    this.phase = "calibration";
    this.#notifyProgress(QUIZ_QUESTIONS.length + 2);
    this.render({ force: false });
  }

  static async #onPreviousStep() {
    if (this.phase === "memory") {
      this.phase = "intro";
      this.lastQuip = "";
    } else if (this.phase === "questions") {
      if (this.questionIndex > 0) {
        this.questionIndex -= 1;
        this.lastQuip = this.answers[this.questionIndex - 1]?.systemQuip || this.selectedMemory?.quip || "";
      } else {
        this.phase = "memory";
        this.lastQuip = "";
      }
    } else if (this.phase === "calibration") {
      this.phase = "questions";
      this.questionIndex = QUIZ_QUESTIONS.length - 1;
    } else if (this.phase === "verdict") {
      this.phase = "calibration";
    }
    this.render({ force: false });
  }

  static async #onToggleAllClasses() {
    this.showAllClasses = !this.showAllClasses;
    this.render({ force: false });
  }

  static async #onPickCalibrationClass(event, target) {
    const uuid = target.dataset.classUuid;
    const picked = this.rankedClasses.find((c) => c.uuid === uuid);
    if (!picked) return;

    const { archetypeScores, trollTags, reasonSnippets } = this.#computeProfileTotals();
    this.chosenRealClass = picked;
    this.offeredTrollClass = pickTrollClassForProfile({
      trollTags,
      archetypeScores,
      memoryId: this.selectedMemory?.id,
      realClassEntry: picked,
      reasonSnippets
    });
    this.phase = "verdict";
    playSystemSound("notify");
    this.render({ force: false });
  }

  static async #onConfirmRealClass() {
    if (this.isSubmitting || !this.chosenRealClass) return;

    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.Quiz.ConfirmRealTitle") },
      content: game.i18n.format("LUMIEL.Quiz.ConfirmRealBody", {
        className: foundry.utils.escapeHTML(this.chosenRealClass.name),
        actorName: foundry.utils.escapeHTML(this.actor.name)
      }),
      yes: { label: "Sceller ma Classe 5.5", icon: "fa-solid fa-check", callback: () => true },
      no: { label: "Attendre", icon: "fa-solid fa-arrow-left", callback: () => false }
    });
    if (!confirmed) return;

    this.isSubmitting = true;
    this.render({ force: false });

    let pendingManager = null;
    try {
      if (!this.previewMode) {
        const classData = await resolveClassItemData(this.chosenRealClass.uuid);
        if (!classData) {
          ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.ClassFetchFailed"));
          this.isSubmitting = false;
          this.render({ force: false });
          return;
        }

        const applyResult = await applyClassItemToActor(this.actor, classData);
        pendingManager = applyResult?.manager ?? null;

        const lumielBefore = getLumielData(this.actor);
        const originTitle = this.selectedMemory?.title ?? null;
        if (originTitle) {
          await grantActorTitle(this.actor, originTitle, { equip: true, notify: false });
        }
        const awakenedTitle = DEFAULT_TITLES.find((t) => t.id === "eveille-entrepot") ?? {
          id: "eveille-entrepot",
          name: "Éveillé de l'Entrepôt",
          rarity: "uncommon",
          description: "A survécu au questionnaire d'admission du Système et débloqué sa première classe véritable.",
          bonusLabel: "+1 Tests de compétence",
          changes: [{ key: "system.rolls.ability.skill.bonus", type: "add", value: "+1", phase: "initial" }]
        };
        await grantActorTitle(
          this.actor,
          awakenedTitle,
          { equip: !originTitle, notify: false }
        );

        await updateActorLumielFlags(this.actor, {
          originMemory: this.selectedMemory
            ? { id: this.selectedMemory.id, shortLabel: this.selectedMemory.shortLabel }
            : null,
          awakening: {
            completed: true,
            inProgress: false,
            chosenType: "real",
            chosenClassName: this.chosenRealClass.name,
            chosenClassUuid: this.chosenRealClass.uuid,
            offeredRealClass: this.chosenRealClass.name,
            offeredTrollClass: this.offeredTrollClass?.name ?? null,
            answers: this.answers.map((a) => a.id)
          }
        });

        const rankLabel = lumielBefore.rank || "F";
        await postAwakeningChatCard(this.actor, {
          className: this.chosenRealClass.name,
          isTroll: false,
          originTitleName: originTitle?.name ?? null,
          assignedTitleName: "Éveillé de l'Entrepôt",
          rankLabel
        });

        emitToSocket(SOCKET_EVENTS.QUIZ_COMPLETED, {
          actorId: this.actor.id,
          actorName: this.actor.name,
          className: this.chosenRealClass.name,
          isTroll: false
        });
      }

      showSystemAlert({
        variant: "awakening",
        header: game.i18n.localize("LUMIEL.Alerts.AwakeningHeader"),
        title: this.chosenRealClass.name,
        subtitle: `${this.actor.name} • Voie Officielle D&D 5.5`,
        detail: this.selectedMemory?.title
          ? `Titre d'origine équipé : « ${this.selectedMemory.title.name} »`
          : "Matrice d'éveil stabilisée.",
        color: "#00e5ff",
        sound: "awakening",
        duration: 5000
      });

      this.completionResult = {
        isTroll: false,
        className: this.chosenRealClass.name,
        subtitle: game.i18n.format("LUMIEL.Quiz.CompleteSubtitleReal", {
          className: this.chosenRealClass.name
        }),
        titleUnlocked: this.selectedMemory?.title?.name ?? "Éveillé de l'Entrepôt"
      };
      this.phase = "complete";
    } catch (err) {
      console.error(`${MODULE_ID} | Erreur lors de l'attribution de la classe:`, err);
      ui.notifications?.error(`${MODULE_ID} : impossible d'appliquer la classe (${err.message}).`);
    } finally {
      this.isSubmitting = false;
      await this.render({ force: false });
      pendingManager?.bringToFront?.();
    }
  }

  static async #onConfirmTrollClass() {
    if (this.isSubmitting || !this.offeredTrollClass) return;

    const troll = this.offeredTrollClass;
    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.Quiz.ConfirmTrollTitle") },
      content: game.i18n.format("LUMIEL.Quiz.ConfirmTrollBody", {
        className: foundry.utils.escapeHTML(troll.name),
        titleName: foundry.utils.escapeHTML(troll.title.name)
      }),
      yes: { label: "J'assume totalement", icon: "fa-solid fa-triangle-exclamation", callback: () => true },
      no: { label: "Réfléchir encore", icon: "fa-solid fa-arrow-left", callback: () => false }
    });
    if (!confirmed) return;

    this.isSubmitting = true;
    this.render({ force: false });

    let pendingManager = null;
    try {
      if (!this.previewMode) {
        const resolved = await resolveTrollClassItemData(troll);
        const applyResult = await applyClassItemToActor(
          this.actor,
          resolved.classData,
          resolved.extraItems
        );
        pendingManager = applyResult?.manager ?? null;

        const lumielBefore = getLumielData(this.actor);
        const originTitle = this.selectedMemory?.title ?? null;
        if (originTitle) {
          await grantActorTitle(this.actor, originTitle, { equip: false, notify: false });
        }
        await grantActorTitle(this.actor, troll.title, { equip: true, notify: false });

        if (!lumielBefore.rank || lumielBefore.rank === "F") {
          await setActorRank(this.actor, "???", { notify: false });
        }

        await updateActorLumielFlags(this.actor, {
          originMemory: this.selectedMemory
            ? { id: this.selectedMemory.id, shortLabel: this.selectedMemory.shortLabel }
            : null,
          awakening: {
            completed: true,
            inProgress: false,
            chosenType: "troll",
            chosenClassName: troll.name,
            chosenClassUuid: `troll:${troll.id}`,
            offeredRealClass: this.chosenRealClass?.name ?? null,
            offeredTrollClass: troll.name,
            answers: this.answers.map((a) => a.id)
          }
        });

        await postAwakeningChatCard(this.actor, {
          className: troll.name,
          isTroll: true,
          originTitleName: originTitle?.name ?? null,
          assignedTitleName: troll.title.name,
          rankLabel: lumielBefore.rank && lumielBefore.rank !== "F" ? lumielBefore.rank : "???"
        });

        emitToSocket(SOCKET_EVENTS.QUIZ_COMPLETED, {
          actorId: this.actor.id,
          actorName: this.actor.name,
          className: troll.name,
          isTroll: true
        });
      }

      showSystemAlert({
        variant: "anomaly",
        header: game.i18n.localize("LUMIEL.Alerts.AnomalyHeader"),
        title: troll.name,
        subtitle: `${this.actor.name} • Rang [???] — Erreur Critique Acceptée`,
        detail: `Titre maudit équipé : « ${troll.title.name} »`,
        color: "#ff3b9a",
        glitch: true,
        sound: "glitch",
        duration: 5500
      });

      this.completionResult = {
        isTroll: true,
        className: troll.name,
        subtitle: game.i18n.format("LUMIEL.Quiz.CompleteSubtitleTroll", {
          className: troll.name
        }),
        titleUnlocked: troll.title.name
      };
      this.phase = "complete";
    } catch (err) {
      console.error(`${MODULE_ID} | Erreur lors de l'attribution de la classe débile:`, err);
      ui.notifications?.error(`${MODULE_ID} : impossible d'appliquer la classe débile (${err.message}).`);
    } finally {
      this.isSubmitting = false;
      await this.render({ force: false });
      pendingManager?.bringToFront?.();
    }
  }

  static async #onSwitchToRealMode() {
    this.previewMode = false;
    await this.render({ force: false });
  }

  static async #onOpenStatusAfterQuiz() {
    const actor = this.actor;
    await this.close();
    StatusWindowApp.openForActor(actor);
  }

  static async #onCloseQuiz() {
    await this.close();
  }
}
