import { MODULE_ID } from "../constants.mjs";
import {
  getCustomQuizById,
  scoreCustomQuizOutcomes,
  claimCustomQuizOutcomeForPlayer
} from "../custom-quizzes.mjs";
import { showSystemAlert, playSystemSound } from "../system-overlay.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interface holographique joueur pour passer un QCM Personnalisé du MJ
 * et débloquer exclusivement un Arbre de Compétence / Skill Tree TheRipper93.
 */
export class CustomQuizApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["module-lumiel", "lumiel-app", "lumiel-quiz-app", "lumiel-custom-quiz-app"],
    tag: "div",
    window: {
      title: "LUMIEL.CustomQuiz.WindowTitle",
      icon: "fa-solid fa-diagram-project",
      resizable: true
    },
    position: {
      width: 780,
      height: 640
    },
    actions: {
      startQuiz: CustomQuizApp.#onStartQuiz,
      answerQuestion: CustomQuizApp.#onAnswerQuestion,
      previousStep: CustomQuizApp.#onPreviousStep,
      switchToRealMode: CustomQuizApp.#onSwitchToRealMode,
      openLinkedDoc: CustomQuizApp.#onOpenLinkedDoc,
      openSheet: CustomQuizApp.#onOpenSheet,
      closeQuiz: CustomQuizApp.#onCloseQuiz
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/custom-quiz.hbs"
    }
  };

  constructor(quiz, actor = null, options = {}) {
    super(options);
    this.quizId = quiz.id;
    this.quiz = quiz;
    this.actor = actor;
    this.previewMode = Boolean(options.previewMode);

    this.questionIndex = 0;
    this.answers = [];
    this.lastQuip = "";
    this.isSubmitting = false;

    if (options.existingOutcome) {
      this.phase = "complete";
      this.resultData = {
        outcome: options.existingOutcome,
        grantedDocs: options.existingOutcome.linkedDocs ?? [],
        alreadyCompleted: true
      };
    } else if (options.exhausted) {
      this.phase = "exhausted";
      this.resultData = null;
    } else {
      this.phase = String(quiz.introText ?? "").trim() ? "intro" : "questions";
      this.resultData = null;
    }
  }

  get title() {
    const modeTag = this.previewMode ? " [APERÇU MJ]" : "";
    const subject = this.actor?.name || game.user?.name || "Sujet";
    return `SYSTÈME // ${this.quiz?.title || "ÉVEIL"} — ${subject}${modeTag}`;
  }

  static open(quizId, actor = null, { previewMode = false } = {}) {
    const quiz = getCustomQuizById(quizId);
    if (!quiz) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizNotFound"));
      return null;
    }

    const targetActor =
      actor ??
      game.user?.character ??
      game.actors?.find((a) => a.type === "character" && a.isOwner) ??
      null;

    const completionKey = targetActor?.id || (game.user?.id ? `user:${game.user.id}` : null);
    const appId = `module-lumiel-custom-quiz-${quiz.id}-${completionKey || "local"}`;

    let existingOutcome = null;
    let exhausted = false;
    if (!previewMode && completionKey && quiz.completions?.[completionKey]?.outcomeId) {
      const compId = quiz.completions[completionKey].outcomeId;
      existingOutcome = quiz.outcomes?.find((o) => o.id === compId) ?? null;
    }

    if (!previewMode && !existingOutcome && quiz.uniqueResults) {
      const hasAnyAvailable = (quiz.outcomes ?? []).some((o) => !o.claimedBy);
      if (!hasAnyAvailable) {
        exhausted = true;
      }
    }

    const instances = typeof CustomQuizApp.instances === "function"
      ? CustomQuizApp.instances()
      : Array.from(foundry.applications?.instances?.values?.() ?? []).filter(
          (a) => a instanceof CustomQuizApp
        );

    for (const app of instances) {
      if (app.id === appId || (app.quizId === quiz.id && app.actor?.id === targetActor?.id)) {
        app.previewMode = Boolean(previewMode);
        Promise.resolve(app.render({ force: true }))
          .then(() => app.bringToFront?.())
          .catch((err) => {
            console.error(`${MODULE_ID} | Erreur lors de l'ouverture du QCM personnalisé:`, err);
          });
        return app;
      }
    }

    const app = new CustomQuizApp(quiz, targetActor, {
      id: appId,
      previewMode,
      existingOutcome,
      exhausted
    });
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors du rendu de CustomQuizApp:`, err);
      });
    return app;
  }

  async _prepareContext() {
    const latest = getCustomQuizById(this.quizId);
    if (latest) this.quiz = latest;

    const questions = this.quiz.questions ?? [];
    const totalQuestions = questions.length;
    const currentQuestion = questions[this.questionIndex] ?? null;
    const questionProgressPercent = totalQuestions > 0
      ? Math.round(((this.questionIndex + 1) / totalQuestions) * 100)
      : 100;

    const hasIntro = Boolean(String(this.quiz.introText ?? "").trim());
    const introParagraphs = String(this.quiz.introText ?? "")
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const outcome = this.resultData?.outcome ?? null;
    const grantedDocs = (this.resultData?.grantedDocs ?? []).map((d) => ({
      ...d,
      isItem: d.type === "Item"
    }));
    const hasSkillTreeDoc = grantedDocs.some((d) => !d.isItem && !d.missing);

    return {
      quizTitle: this.quiz.title,
      actorName: this.actor?.name || game.user?.name || "Voyageur",
      hasActor: Boolean(this.actor),
      previewMode: this.previewMode,
      isIntro: this.phase === "intro",
      isQuestions: this.phase === "questions",
      isComplete: this.phase === "complete",
      isExhausted: this.phase === "exhausted",
      hasIntro,
      introParagraphs,
      currentQuestion,
      questionCounterText: game.i18n.format("LUMIEL.Quiz.QuestionCounter", {
        current: this.questionIndex + 1,
        total: totalQuestions
      }),
      questionProgressPercent,
      canGoBack: this.questionIndex > 0 || hasIntro,
      lastQuip: this.lastQuip,
      isSubmitting: this.isSubmitting,
      outcome,
      outcomeColor: outcome?.color || "#00e5ff",
      grantedDocs,
      hasSkillTreeDoc,
      alreadyCompleted: Boolean(this.resultData?.alreadyCompleted)
    };
  }

  static async #onStartQuiz() {
    playSystemSound("notify");
    this.phase = "questions";
    this.questionIndex = 0;
    this.lastQuip = "";
    this.render({ force: false });
  }

  static async #onAnswerQuestion(event, target) {
    if (this.isSubmitting) return;
    const optionId = target.dataset.optionId;
    const questions = this.quiz.questions ?? [];
    const question = questions[this.questionIndex];
    const option = question?.options?.find((o) => o.id === optionId);
    if (!option) return;

    playSystemSound("notify");
    this.answers[this.questionIndex] = option;
    this.lastQuip = option.quip || "";

    if (this.questionIndex + 1 < questions.length) {
      this.questionIndex += 1;
      this.render({ force: false });
      return;
    }

    const latestQuiz = getCustomQuizById(this.quizId) ?? this.quiz;
    this.quiz = latestQuiz;
    const scored = scoreCustomQuizOutcomes(latestQuiz, this.answers);

    if (this.previewMode) {
      const picked = scored.find((s) => s.available) ?? scored[0];
      if (!picked) {
        this.phase = "exhausted";
      } else {
        this.resultData = {
          outcome: picked.outcome,
          grantedDocs: picked.outcome.linkedDocs ?? [],
          alreadyCompleted: false
        };
        this.phase = "complete";
        showSystemAlert({
          variant: "awakening",
          header: `APERÇU // ${latestQuiz.title}`,
          title: picked.outcome.name,
          subtitle: `${this.actor?.name || game.user?.name} • Mode Aperçu MJ`,
          detail: picked.outcome.grantTitle ? `Titre : « ${picked.outcome.grantTitle} »` : picked.outcome.tagline,
          color: picked.outcome.color || "#00e5ff",
          sound: "awakening",
          duration: 4500
        });
      }
      this.render({ force: false });
      return;
    }

    this.isSubmitting = true;
    this.render({ force: false });
    try {
      const res = await claimCustomQuizOutcomeForPlayer({
        quizId: this.quizId,
        actor: this.actor,
        rankedOutcomeIds: scored.map((s) => s.outcome.id),
        answers: this.answers.map((a) => a.id)
      });

      if (res?.ok && res.outcome) {
        this.resultData = {
          outcome: res.outcome,
          grantedDocs: res.grantedDocs ?? [],
          alreadyCompleted: Boolean(res.alreadyCompleted)
        };
        this.phase = "complete";

        showSystemAlert({
          variant: "awakening",
          header: `ÉVEIL UNIQUE // ${latestQuiz.title}`,
          title: res.outcome.name,
          subtitle: `${this.actor?.name || game.user?.name} • Matrice Scellée`,
          detail: res.outcome.grantTitle
            ? `Titre débloqué : « ${res.outcome.grantTitle} »`
            : "Arbre de Compétence déverrouillé sur votre fiche.",
          color: res.outcome.color || "#00e5ff",
          sound: "awakening",
          duration: 5000
        });
      } else if (res?.reason === "no-outcomes-left") {
        this.phase = "exhausted";
      } else {
        ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
      }
    } finally {
      this.isSubmitting = false;
      this.render({ force: false });
    }
  }

  static async #onPreviousStep() {
    if (this.phase !== "questions" || this.isSubmitting) return;
    if (this.questionIndex > 0) {
      this.questionIndex -= 1;
      this.lastQuip = this.answers[this.questionIndex - 1]?.quip || "";
    } else if (String(this.quiz.introText ?? "").trim()) {
      this.phase = "intro";
      this.lastQuip = "";
    }
    this.render({ force: false });
  }

  static async #onSwitchToRealMode() {
    this.previewMode = false;
    this.render({ force: false });
  }

  static async #onOpenLinkedDoc(event, target) {
    const uuid = target.dataset.docUuid;
    if (!uuid) return;
    try {
      const doc = await fromUuid(uuid);
      if (doc?.sheet) {
        doc.sheet.render({ force: true });
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Ouverture du document impossible (${uuid}):`, err);
    }
  }

  static async #onOpenSheet() {
    this.actor?.sheet?.render({ force: true });
  }

  static async #onCloseQuiz() {
    await this.close();
  }
}
