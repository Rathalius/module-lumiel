import {
  MODULE_ID,
  SYSTEM_MESSAGE_STYLES,
  getSystemMessageStyle
} from "../constants.mjs";
import { sendSystemMessage } from "../socket.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function resolveInitialTarget({ target = null, actor = null, user = null } = {}) {
  if (user instanceof User) {
    return `user:${user.id}`;
  }
  if (target instanceof User) {
    return `user:${target.id}`;
  }

  const resolvedActor = actor instanceof Actor
    ? actor
    : (target instanceof Actor ? target : null);

  if (resolvedActor) {
    const matchedUsers = game.users
      .filter(
        (u) => !u.isGM && (u.character?.id === resolvedActor.id || resolvedActor.testUserPermission(u, "OWNER"))
      )
      .sort((a, b) => {
        const activeDiff = Number(b.active) - Number(a.active);
        if (activeDiff !== 0) return activeDiff;
        const assignedDiff = Number(b.character?.id === resolvedActor.id) - Number(a.character?.id === resolvedActor.id);
        if (assignedDiff !== 0) return assignedDiff;
        return a.name.localeCompare(b.name, "fr");
      });

    if (matchedUsers.length > 0) {
      return `user:${matchedUsers[0].id}`;
    }
    return `actor:${resolvedActor.id}`;
  }

  if (typeof target === "string" && target.trim()) {
    return target.trim();
  }

  return "all";
}

/**
 * Compositeur MJ permettant d'envoyer une fenêtre de Message du Système
 * à un joueur précis ou à tous les joueurs connectés.
 */
export class SystemMessageComposerApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "module-lumiel-sysmsg-composer",
    classes: ["module-lumiel", "lumiel-app", "lumiel-composer-app"],
    tag: "div",
    window: {
      title: "LUMIEL.SystemMessage.ComposerTitle",
      icon: "fa-solid fa-tower-broadcast",
      resizable: true
    },
    position: {
      width: 600,
      height: "auto"
    },
    actions: {
      selectStyle: SystemMessageComposerApp.#onSelectStyle,
      clearReplyContext: SystemMessageComposerApp.#onClearReplyContext,
      sendMessage: SystemMessageComposerApp.#onSendMessage,
      closeComposer: SystemMessageComposerApp.#onCloseComposer
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/system-message-composer.hbs"
    }
  };

  constructor(options = {}) {
    super(options);
    this.selectedTarget = options.initialTarget || "all";
    this.selectedStyle = options.initialStyle || "system";
    this.replyTo = options.replyTo ?? null;
    this.isSending = false;
  }

  /**
   * Ouvre (ou ramène au premier plan) le compositeur de Message Système.
   * Accepte `{ target, actor, user, style, replyTo }` ou directement un Actor / User / string.
   * @param {object|Actor|User|string} rawOptions
   * @returns {SystemMessageComposerApp|null}
   */
  static open(rawOptions = {}) {
    if (!game.user?.isGM) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
      return null;
    }

    let opts = {};
    if (typeof rawOptions === "string") {
      opts = { target: rawOptions };
    } else if (rawOptions instanceof Actor) {
      opts = { actor: rawOptions };
    } else if (rawOptions instanceof User) {
      opts = { user: rawOptions };
    } else if (rawOptions && typeof rawOptions === "object") {
      opts = rawOptions;
    }

    const initialTarget = resolveInitialTarget(opts);
    const initialStyle = opts.style ? getSystemMessageStyle(opts.style).id : null;
    const replyTo = opts.replyTo ?? null;

    const instances = typeof SystemMessageComposerApp.instances === "function"
      ? SystemMessageComposerApp.instances()
      : Array.from(foundry.applications?.instances?.values?.() ?? []).filter(
          (a) => a instanceof SystemMessageComposerApp
        );

    for (const app of instances) {
      app.selectedTarget = initialTarget;
      if (initialStyle) app.selectedStyle = initialStyle;
      app.replyTo = replyTo;
      Promise.resolve(app.render({ force: true }))
        .then(() => app.bringToFront?.())
        .catch((err) => {
          console.error(`${MODULE_ID} | Erreur lors de la réouverture du compositeur:`, err);
        });
      return app;
    }

    const app = new SystemMessageComposerApp({
      initialTarget,
      initialStyle: initialStyle || "system",
      replyTo
    });
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors de l'ouverture du compositeur:`, err);
      });
    return app;
  }

  async _prepareContext() {
    const players = game.users
      .filter((u) => !u.isGM)
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "fr"));

    const onlineCount = players.filter((u) => u.active).length;

    const recipientOptions = players.map((u) => {
      const value = `user:${u.id}`;
      const charPart = u.character ? ` — ${u.character.name}` : "";
      const statusTag = u.active ? "EN LIGNE" : "HORS LIGNE";
      return {
        value,
        label: `${u.name}${charPart} [${statusTag}]`,
        selected: this.selectedTarget === value
      };
    });

    if (typeof this.selectedTarget === "string" && this.selectedTarget.startsWith("actor:")) {
      const actor = game.actors.get(this.selectedTarget.slice(6));
      if (actor) {
        recipientOptions.unshift({
          value: this.selectedTarget,
          label: `${actor.name} [AUCUN JOUEUR LIÉ]`,
          selected: true
        });
      }
    }

    const currentStyle = getSystemMessageStyle(this.selectedStyle);
    const styles = SYSTEM_MESSAGE_STYLES.map((st) => ({
      ...st,
      isSelected: st.id === currentStyle.id
    }));

    return {
      onlineCount,
      isAllSelected: this.selectedTarget === "all",
      recipientOptions,
      styles,
      currentStyle,
      replyTo: this.replyTo
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const currentStyle = getSystemMessageStyle(this.selectedStyle);
    this.element?.style.setProperty("--lumiel-composer-accent", currentStyle.color);

    const targetSelect = this.element?.querySelector("select[name='msgTarget']");
    if (targetSelect && !targetSelect.dataset.lumielBound) {
      targetSelect.dataset.lumielBound = "1";
      targetSelect.addEventListener("change", () => {
        this.selectedTarget = targetSelect.value || "all";
      });
    }

    const textarea = this.element?.querySelector("textarea[name='msgBody']");
    if (textarea && !textarea.dataset.lumielBound) {
      textarea.dataset.lumielBound = "1";
      textarea.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          this.#submitCurrentForm();
        }
      });
    }
  }

  async #submitCurrentForm() {
    if (this.isSending || !this.element) return;

    const target = this.element.querySelector("select[name='msgTarget']")?.value || "all";
    const header = this.element.querySelector("input[name='msgHeader']")?.value || "";
    const title = this.element.querySelector("input[name='msgTitle']")?.value || "";
    const body = this.element.querySelector("textarea[name='msgBody']")?.value || "";
    const footer = this.element.querySelector("input[name='msgFooter']")?.value || "";
    const playSound = this.element.querySelector("input[name='playSound']")?.checked ?? true;
    const showSelfPreview = this.element.querySelector("input[name='showSelfPreview']")?.checked ?? true;
    const postToChat = this.element.querySelector("input[name='postToChat']")?.checked ?? false;

    this.selectedTarget = target;
    this.isSending = true;
    try {
      const result = await sendSystemMessage({
        target,
        style: this.selectedStyle,
        header,
        title,
        body,
        footer,
        replyToId: this.replyTo?.id ?? null,
        replyToTitle: this.replyTo?.title ?? "",
        playSound,
        showSelfPreview,
        postToChat
      });
      if (result) {
        this.replyTo = null;
        await this.close();
      }
    } finally {
      this.isSending = false;
    }
  }

  static async #onClearReplyContext() {
    this.replyTo = null;
    this.element?.querySelector("[data-lumiel-reply-context]")?.remove();
  }

  static async #onSelectStyle(event, target) {
    const styleId = target.dataset.styleId;
    if (!styleId) return;
    const styleInfo = getSystemMessageStyle(styleId);
    this.selectedStyle = styleInfo.id;

    const buttons = this.element?.querySelectorAll("[data-action='selectStyle']") ?? [];
    for (const btn of buttons) {
      const active = btn.dataset.styleId === styleInfo.id;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }

    const headerInput = this.element?.querySelector("input[name='msgHeader']");
    if (headerInput) {
      headerInput.placeholder = styleInfo.defaultHeader;
    }

    const titleInput = this.element?.querySelector("input[name='msgTitle']");
    if (titleInput) {
      titleInput.placeholder = styleInfo.defaultTitle;
    }

    this.element?.style.setProperty("--lumiel-composer-accent", styleInfo.color);
  }

  static async #onSendMessage() {
    await this.#submitCurrentForm();
  }

  static async #onCloseComposer() {
    await this.close();
  }
}
