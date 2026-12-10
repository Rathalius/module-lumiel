import { MODULE_ID } from "../constants.mjs";
import {
  createBlankCustomQuiz,
  createBlankOutcome,
  getCustomQuizById,
  saveCustomQuiz,
  unclaimCustomQuizOutcome
} from "../custom-quizzes.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Éditeur visuel MJ de QCM Personnalisés (avec Skill Trees TheRipper93
 * glisser-déposer et résultats uniques exclusifs par joueur).
 */
export class CustomQuizEditorApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["module-lumiel", "lumiel-app", "lumiel-quiz-editor-app"],
    tag: "div",
    window: {
      title: "LUMIEL.CustomQuizEditor.WindowTitle",
      icon: "fa-solid fa-diagram-project",
      resizable: true
    },
    position: {
      width: 900,
      height: 720
    },
    actions: {
      switchTab: CustomQuizEditorApp.#onSwitchTab,
      addOutcome: CustomQuizEditorApp.#onAddOutcome,
      removeOutcome: CustomQuizEditorApp.#onRemoveOutcome,
      addLinkedDocFromSelect: CustomQuizEditorApp.#onAddLinkedDocFromSelect,
      removeLinkedDoc: CustomQuizEditorApp.#onRemoveLinkedDoc,
      unclaimOutcome: CustomQuizEditorApp.#onUnclaimOutcome,
      addQuestion: CustomQuizEditorApp.#onAddQuestion,
      removeQuestion: CustomQuizEditorApp.#onRemoveQuestion,
      moveQuestionUp: CustomQuizEditorApp.#onMoveQuestionUp,
      moveQuestionDown: CustomQuizEditorApp.#onMoveQuestionDown,
      addOption: CustomQuizEditorApp.#onAddOption,
      removeOption: CustomQuizEditorApp.#onRemoveOption,
      saveQuiz: CustomQuizEditorApp.#onSaveQuiz,
      previewQuiz: CustomQuizEditorApp.#onPreviewQuiz,
      closeEditor: CustomQuizEditorApp.#onCloseEditor
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/custom-quiz-editor.hbs"
    }
  };

  constructor(quizData, options = {}) {
    options.id = `module-lumiel-custom-quiz-editor-${quizData.id}`;
    super(options);
    this.quiz = foundry.utils.deepClone(quizData);
    this.activeTab = "settings";
  }

  get title() {
    return `ÉDITEUR QCM // ${this.quiz?.title || "Nouveau QCM"}`;
  }

  static open(quizId = null) {
    if (!game.user?.isGM) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
      return null;
    }

    const existing = quizId ? getCustomQuizById(quizId) : null;
    const quizData = existing ? foundry.utils.deepClone(existing) : createBlankCustomQuiz();
    const targetId = `module-lumiel-custom-quiz-editor-${quizData.id}`;

    const instances = typeof CustomQuizEditorApp.instances === "function"
      ? CustomQuizEditorApp.instances()
      : Array.from(foundry.applications?.instances?.values?.() ?? []).filter(
          (a) => a instanceof CustomQuizEditorApp
        );

    for (const app of instances) {
      if (app.id === targetId || app.quiz?.id === quizData.id) {
        if (existing) {
          app.quiz = foundry.utils.deepClone(existing);
        }
        Promise.resolve(app.render({ force: true }))
          .then(() => app.bringToFront?.())
          .catch((err) => {
            console.error(`${MODULE_ID} | Erreur lors de l'ouverture de l'éditeur:`, err);
          });
        return app;
      }
    }

    const app = new CustomQuizEditorApp(quizData);
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors du rendu de CustomQuizEditorApp:`, err);
      });
    return app;
  }

  #captureFormState() {
    const el = this.element;
    if (!el) return;

    const titleInput = el.querySelector("input[name='quizTitle']");
    if (titleInput) {
      this.quiz.title = titleInput.value;
      const introEl = el.querySelector("textarea[name='introText']");
      if (introEl) this.quiz.introText = introEl.value;
      const uniqueEl = el.querySelector("input[name='uniqueResults']");
      if (uniqueEl) this.quiz.uniqueResults = uniqueEl.checked;
      const ownerEl = el.querySelector("select[name='ownershipLevel']");
      if (ownerEl) this.quiz.ownershipLevel = Number(ownerEl.value) || 3;
      const chatEl = el.querySelector("input[name='postToChat']");
      if (chatEl) this.quiz.postToChat = chatEl.checked;
    }

    const outcomeCards = el.querySelectorAll("[data-lumiel-outcome-card]");
    if (outcomeCards.length > 0) {
      for (const card of outcomeCards) {
        const outcomeId = card.dataset.lumielOutcomeCard;
        const out = this.quiz.outcomes.find((o) => o.id === outcomeId);
        if (!out) continue;
        out.name = card.querySelector("input[name='outcomeName']")?.value ?? out.name;
        out.color = card.querySelector("input[name='outcomeColor']")?.value ?? out.color;
        out.tagline = card.querySelector("input[name='outcomeTagline']")?.value ?? out.tagline;
        out.description = card.querySelector("textarea[name='outcomeDesc']")?.value ?? out.description;
        out.grantTitle = card.querySelector("input[name='outcomeTitle']")?.value ?? out.grantTitle;
      }
    }

    const questionCards = el.querySelectorAll("[data-lumiel-question-card]");
    if (questionCards.length > 0) {
      for (const qCard of questionCards) {
        const qId = qCard.dataset.lumielQuestionCard;
        const question = this.quiz.questions.find((q) => q.id === qId);
        if (!question) continue;
        question.prompt = qCard.querySelector("textarea[name='questionPrompt']")?.value ?? question.prompt;

        for (const optRow of qCard.querySelectorAll("[data-lumiel-option-row]")) {
          const optId = optRow.dataset.lumielOptionRow;
          const opt = question.options.find((o) => o.id === optId);
          if (!opt) continue;
          opt.text = optRow.querySelector("input[name='optionText']")?.value ?? opt.text;
          opt.quip = optRow.querySelector("input[name='optionQuip']")?.value ?? opt.quip;
          opt.weights ??= {};
          for (const weightInp of optRow.querySelectorAll("input[data-weight-outcome]")) {
            const outId = weightInp.dataset.weightOutcome;
            const num = Number(weightInp.value ?? 0);
            opt.weights[outId] = Number.isNaN(num) ? 0 : Math.max(0, Math.min(10, Math.round(num)));
          }
        }
      }
    }
  }

  async #linkUuidToOutcome(outcomeId, uuid) {
    if (!outcomeId || !uuid) return;
    const outcome = this.quiz.outcomes.find((o) => o.id === outcomeId);
    if (!outcome) return;

    let doc = null;
    try {
      doc = await fromUuid(uuid);
    } catch (err) {
      console.warn(`${MODULE_ID} | Résolution impossible pour le document glissé ${uuid}:`, err);
    }

    if (!doc) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizDocInvalid"));
      return;
    }

    if (doc.documentName === "JournalEntryPage" && doc.parent) {
      doc = doc.parent;
    }

    const resolvedUuid = doc.uuid;
    outcome.linkedDocs ??= [];
    if (outcome.linkedDocs.some((d) => d.uuid === resolvedUuid)) {
      ui.notifications?.info(
        game.i18n.format("LUMIEL.Notifications.CustomQuizDocAlreadyLinked", { name: doc.name })
      );
      return;
    }

    const defaultImg =
      doc.documentName === "Item" ? "icons/svg/item-bag.svg" : "icons/svg/book.svg";
    const entry = {
      uuid: resolvedUuid,
      name: doc.name || "Document",
      type: doc.documentName || "JournalEntry",
      img: doc.img || defaultImg
    };
    outcome.linkedDocs.push(entry);

    if (/^Arbre de Compétence #\d+$/.test((outcome.name || "").trim())) {
      outcome.name = entry.name;
    }
    if (!outcome.img && entry.img) {
      outcome.img = entry.img;
    }

    this.render({ force: false });
  }

  async _prepareContext() {
    const worldJournals = Array.from(game.journal ?? [])
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((j) => ({ uuid: j.uuid, name: j.name }));

    const outcomes = (this.quiz.outcomes ?? []).map((out, idx) => ({
      ...out,
      index: idx + 1,
      linkedDocs: (out.linkedDocs ?? []).map((doc) => ({
        ...doc,
        isItem: doc.type === "Item",
        grantModeLabel: doc.type === "Item" ? "Objet → Fiche PJ" : `${doc.type || "Journal"} → OWNER`
      })),
      hasClaimer: Boolean(out.claimedBy),
      claimerLabel: out.claimedBy
        ? `${out.claimedBy.actorName || out.claimedBy.userName || "Joueur"}`
        : ""
    }));

    const questions = (this.quiz.questions ?? []).map((q, qIdx) => ({
      ...q,
      index: qIdx + 1,
      isFirst: qIdx === 0,
      isLast: qIdx === (this.quiz.questions?.length ?? 1) - 1,
      options: (q.options ?? []).map((opt, oIdx) => ({
        ...opt,
        index: oIdx + 1,
        weightChips: outcomes.map((out) => {
          const val = Number(opt.weights?.[out.id] ?? 0);
          return {
            outcomeId: out.id,
            outcomeName: out.name,
            color: out.color || "#00e5ff",
            value: Number.isNaN(val) ? 0 : val,
            isPositive: val > 0
          };
        })
      }))
    }));

    const ownershipChoices = [
      { value: 3, label: "Propriétaire (OWNER — Requis pour modifier/utiliser un Skill Tree)", selected: Number(this.quiz.ownershipLevel) === 3 },
      { value: 2, label: "Observateur (OBSERVER — Lecture seule)", selected: Number(this.quiz.ownershipLevel) === 2 }
    ];

    return {
      quiz: this.quiz,
      activeTab: this.activeTab,
      isSettingsTab: this.activeTab === "settings",
      isOutcomesTab: this.activeTab === "outcomes",
      isQuestionsTab: this.activeTab === "questions",
      outcomesCount: outcomes.length,
      questionsCount: questions.length,
      outcomes,
      questions,
      worldJournals,
      ownershipChoices
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);

    const dropzones = this.element?.querySelectorAll("[data-lumiel-drop-outcome]") ?? [];
    for (const zone of dropzones) {
      if (zone.dataset.lumielDropBound) continue;
      zone.dataset.lumielDropBound = "1";

      zone.addEventListener("dragover", (event) => {
        event.preventDefault();
        zone.classList.add("is-dragover");
      });

      zone.addEventListener("dragleave", () => {
        zone.classList.remove("is-dragover");
      });

      zone.addEventListener("drop", async (event) => {
        event.preventDefault();
        zone.classList.remove("is-dragover");

        const TextEditorImpl =
          foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
        let data = TextEditorImpl?.getDragEventData?.(event) ?? null;
        if (!data || !data.uuid) {
          try {
            const raw = event.dataTransfer?.getData("text/plain");
            if (raw) data = JSON.parse(raw);
          } catch {
            data = null;
          }
        }

        const uuid = data?.uuid || (data?.type && data?.id ? `${data.type}.${data.id}` : null);
        if (!uuid) {
          ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizDocInvalid"));
          return;
        }

        this.#captureFormState();
        const outcomeId = zone.dataset.lumielDropOutcome;
        await this.#linkUuidToOutcome(outcomeId, uuid);
      });
    }
  }

  static async #onSwitchTab(event, target) {
    const tab = target.dataset.tab;
    if (!tab) return;
    this.#captureFormState();
    this.activeTab = tab;
    this.render({ force: false });
  }

  static async #onAddOutcome() {
    this.#captureFormState();
    this.quiz.outcomes.push(createBlankOutcome(this.quiz.outcomes.length));
    this.activeTab = "outcomes";
    this.render({ force: false });
  }

  static async #onRemoveOutcome(event, target) {
    const outcomeId = target.dataset.outcomeId;
    if (!outcomeId) return;
    this.#captureFormState();
    this.quiz.outcomes = this.quiz.outcomes.filter((o) => o.id !== outcomeId);
    for (const q of this.quiz.questions) {
      for (const opt of q.options) {
        if (opt.weights && outcomeId in opt.weights) {
          delete opt.weights[outcomeId];
        }
      }
    }
    this.render({ force: false });
  }

  static async #onAddLinkedDocFromSelect(event, target) {
    const outcomeId = target.dataset.outcomeId;
    if (!outcomeId) return;
    const select = this.element?.querySelector(`select[data-pick-journal='${outcomeId}']`);
    const uuid = select?.value;
    if (!uuid) return;
    this.#captureFormState();
    await this.#linkUuidToOutcome(outcomeId, uuid);
  }

  static async #onRemoveLinkedDoc(event, target) {
    const outcomeId = target.dataset.outcomeId;
    const docUuid = target.dataset.docUuid;
    if (!outcomeId || !docUuid) return;
    this.#captureFormState();
    const outcome = this.quiz.outcomes.find((o) => o.id === outcomeId);
    if (!outcome) return;
    outcome.linkedDocs = (outcome.linkedDocs ?? []).filter((d) => d.uuid !== docUuid);
    this.render({ force: false });
  }

  static async #onUnclaimOutcome(event, target) {
    const outcomeId = target.dataset.outcomeId;
    if (!outcomeId) return;
    this.#captureFormState();
    const out = this.quiz.outcomes.find((o) => o.id === outcomeId);
    if (out) out.claimedBy = null;
    const nextComp = {};
    for (const [k, comp] of Object.entries(this.quiz.completions ?? {})) {
      if (comp?.outcomeId !== outcomeId) nextComp[k] = comp;
    }
    this.quiz.completions = nextComp;
    if (getCustomQuizById(this.quiz.id)) {
      await unclaimCustomQuizOutcome(this.quiz.id, outcomeId);
    }
    this.render({ force: false });
  }

  static async #onAddQuestion() {
    this.#captureFormState();
    this.quiz.questions.push({
      id: foundry.utils.randomID(8),
      prompt: `Question ${this.quiz.questions.length + 1}…`,
      options: [
        { id: foundry.utils.randomID(8), text: "Réponse A", quip: "", weights: {} },
        { id: foundry.utils.randomID(8), text: "Réponse B", quip: "", weights: {} }
      ]
    });
    this.activeTab = "questions";
    this.render({ force: false });
  }

  static async #onRemoveQuestion(event, target) {
    const qId = target.dataset.questionId;
    if (!qId) return;
    this.#captureFormState();
    this.quiz.questions = this.quiz.questions.filter((q) => q.id !== qId);
    this.render({ force: false });
  }

  static async #onMoveQuestionUp(event, target) {
    const qId = target.dataset.questionId;
    this.#captureFormState();
    const idx = this.quiz.questions.findIndex((q) => q.id === qId);
    if (idx > 0) {
      const [item] = this.quiz.questions.splice(idx, 1);
      this.quiz.questions.splice(idx - 1, 0, item);
      this.render({ force: false });
    }
  }

  static async #onMoveQuestionDown(event, target) {
    const qId = target.dataset.questionId;
    this.#captureFormState();
    const idx = this.quiz.questions.findIndex((q) => q.id === qId);
    if (idx >= 0 && idx < this.quiz.questions.length - 1) {
      const [item] = this.quiz.questions.splice(idx, 1);
      this.quiz.questions.splice(idx + 1, 0, item);
      this.render({ force: false });
    }
  }

  static async #onAddOption(event, target) {
    const qId = target.dataset.questionId;
    this.#captureFormState();
    const question = this.quiz.questions.find((q) => q.id === qId);
    if (!question) return;
    question.options.push({
      id: foundry.utils.randomID(8),
      text: `Réponse ${String.fromCharCode(65 + (question.options.length % 26))}`,
      quip: "",
      weights: {}
    });
    this.render({ force: false });
  }

  static async #onRemoveOption(event, target) {
    const qId = target.dataset.questionId;
    const optId = target.dataset.optionId;
    this.#captureFormState();
    const question = this.quiz.questions.find((q) => q.id === qId);
    if (!question || question.options.length <= 1) return;
    question.options = question.options.filter((o) => o.id !== optId);
    this.render({ force: false });
  }

  static async #onSaveQuiz() {
    this.#captureFormState();
    if (!this.quiz.outcomes?.length || !this.quiz.questions?.length) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizIncomplete"));
      return;
    }
    const saved = await saveCustomQuiz(this.quiz);
    if (saved) {
      this.quiz = foundry.utils.deepClone(saved);
      ui.notifications?.info(
        game.i18n.format("LUMIEL.Notifications.CustomQuizSaved", { quiz: saved.title })
      );
      this.render({ force: false });
    }
  }

  static async #onPreviewQuiz() {
    this.#captureFormState();
    if (!this.quiz.outcomes?.length || !this.quiz.questions?.length) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizIncomplete"));
      return;
    }
    const saved = await saveCustomQuiz(this.quiz);
    if (!saved) return;
    this.quiz = foundry.utils.deepClone(saved);
    const previewActor =
      canvas?.tokens?.controlled?.[0]?.actor ??
      game.actors?.find((a) => a.type === "character") ??
      null;
    game.modules.get(MODULE_ID)?.api?.openCustomQuiz?.(saved.id, previewActor, {
      previewMode: true
    });
  }

  static async #onCloseEditor() {
    await this.close();
  }
}
