import { MODULE_ID, getSystemMessageStyle } from "../constants.mjs";
import { playSystemSound } from "../system-overlay.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Fenêtre holographique (style Fenêtre de Statut Isekai) affichant
 * un message envoyé directement par le MJ à un ou tous les joueurs.
 */
export class SystemMessageApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["module-lumiel", "lumiel-app", "lumiel-sysmsg-app"],
    tag: "div",
    window: {
      title: "LUMIEL.SystemMessage.WindowTitle",
      icon: "fa-solid fa-microchip",
      resizable: true
    },
    position: {
      width: 540,
      height: "auto"
    },
    actions: {
      acknowledge: SystemMessageApp.#onAcknowledge,
      toggleReply: SystemMessageApp.#onToggleReply,
      sendInlineReply: SystemMessageApp.#onSendInlineReply,
      replyToPlayer: SystemMessageApp.#onReplyToPlayer,
      openHistory: SystemMessageApp.#onOpenHistory
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/system-message.hbs"
    }
  };

  constructor(messageData = {}, options = {}) {
    options.id = `module-lumiel-sysmsg-${messageData?.id || foundry.utils.randomID(8)}`;
    super(options);
    this.messageData = messageData ?? {};
    this.styleInfo = getSystemMessageStyle(this.messageData.style);
    this.isReplying = false;
  }

  get title() {
    const header = String(this.messageData?.header ?? "").trim() || this.styleInfo.defaultHeader;
    return `SYSTÈME // ${header}`;
  }

  /**
   * Affiche la fenêtre holographique de message Système et joue l'effet sonore associé.
   * @param {object} messageData
   * @returns {SystemMessageApp}
   */
  static show(messageData = {}) {
    const styleInfo = getSystemMessageStyle(messageData?.style);
    const openCount = Array.from(foundry.applications?.instances?.values?.() ?? [])
      .filter((a) => a instanceof SystemMessageApp)
      .length;

    const options = {};
    if (openCount > 0) {
      const offset = (openCount % 5) * 24;
      const width = SystemMessageApp.DEFAULT_OPTIONS.position?.width ?? 540;
      const vw = globalThis.window?.innerWidth ?? 1280;
      const vh = globalThis.window?.innerHeight ?? 800;
      options.position = {
        left: Math.max(40, Math.round((vw - width) / 2) + offset),
        top: Math.max(40, Math.round(vh * 0.22) + offset)
      };
    }

    const app = new SystemMessageApp(messageData, options);
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors du rendu de SystemMessageApp:`, err);
      });

    if (messageData?.playSound !== false) {
      playSystemSound(styleInfo.sound);
    }
    return app;
  }

  async _prepareContext() {
    const header = String(this.messageData?.header ?? "").trim() || this.styleInfo.defaultHeader;
    const title = String(this.messageData?.title ?? "").trim() || this.styleInfo.defaultTitle;
    const body = String(this.messageData?.body ?? "").trim();
    const footer = String(this.messageData?.footer ?? "").trim();
    const recipientLabel = String(this.messageData?.recipientLabel ?? "").trim() || "Tous les joueurs";
    const isPrivate = Boolean(this.messageData?.isPrivate);
    const sentAt = String(this.messageData?.sentDateTime || this.messageData?.sentAt || "").trim();
    const direction = this.messageData?.direction || "gm-to-player";
    const isFromPlayer = direction === "player-to-gm";
    const senderName = String(this.messageData?.senderName ?? "").trim() || (isFromPlayer ? "Joueur" : "SYSTÈME");
    const replyToTitle = String(this.messageData?.replyToTitle ?? "").trim();
    const canReplyAsPlayer = Boolean(!game.user?.isGM && !isFromPlayer);
    const canReplyAsGM = Boolean(game.user?.isGM && isFromPlayer && this.messageData?.senderUserId);

    return {
      header,
      title,
      body,
      footer,
      recipientLabel,
      isPrivate,
      sentAt,
      direction,
      isFromPlayer,
      senderName,
      replyToTitle,
      canReplyAsPlayer,
      canReplyAsGM,
      style: this.styleInfo,
      isGlitch: Boolean(this.styleInfo.glitch)
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if (this.element) {
      this.element.dataset.lumielStyle = this.styleInfo.id;
      this.element.style.setProperty("--lumiel-msg-color", this.styleInfo.color);
      this.element.style.setProperty("--lumiel-msg-glow", this.styleInfo.glow);

      const textarea = this.element.querySelector("textarea[name='inlineReplyBody']");
      if (textarea && !textarea.dataset.lumielBound) {
        textarea.dataset.lumielBound = "1";
        textarea.addEventListener("keydown", (event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
            event.preventDefault();
            this.#submitInlineReply();
          }
        });
      }
    }
  }

  async #submitInlineReply() {
    if (this.isReplying || !this.element) return;
    const textarea = this.element.querySelector("textarea[name='inlineReplyBody']");
    const body = textarea?.value ?? "";
    const api = game.modules.get(MODULE_ID)?.api;
    if (!api?.sendPlayerMessageToAdmin) return;

    const baseTitle = String(this.messageData?.title || this.messageData?.header || "").trim();
    const replyTitle = baseTitle
      ? (baseTitle.startsWith("Re:") ? baseTitle : `Re: ${baseTitle}`)
      : "Réponse à l'Administrateur";

    this.isReplying = true;
    try {
      const sent = await api.sendPlayerMessageToAdmin({
        title: replyTitle,
        body,
        replyToId: this.messageData?.id ?? null,
        replyToTitle: baseTitle
      });
      if (sent) {
        await this.close();
      }
    } finally {
      this.isReplying = false;
    }
  }

  static async #onAcknowledge() {
    playSystemSound("notify");
    await this.close();
  }

  static async #onToggleReply() {
    const box = this.element?.querySelector("[data-lumiel-inline-reply]");
    if (!box) return;
    box.hidden = !box.hidden;
    if (!box.hidden) {
      box.querySelector("textarea[name='inlineReplyBody']")?.focus();
    }
    this.setPosition?.({ height: "auto" });
  }

  static async #onSendInlineReply() {
    await this.#submitInlineReply();
  }

  static async #onReplyToPlayer() {
    if (!game.user?.isGM) return;
    const senderUserId = this.messageData?.senderUserId;
    if (!senderUserId) return;
    const api = game.modules.get(MODULE_ID)?.api;
    api?.openSystemMessageComposer?.({
      target: `user:${senderUserId}`,
      user: game.users.get(senderUserId) ?? null,
      replyTo: {
        id: this.messageData?.id ?? null,
        title: this.messageData?.title || this.messageData?.header || "Demande joueur",
        senderName: this.messageData?.senderName || "Joueur"
      }
    });
  }

  static async #onOpenHistory() {
    game.modules.get(MODULE_ID)?.api?.openMessageHistory?.();
  }
}
