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
      acknowledge: SystemMessageApp.#onAcknowledge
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
    const sentAt = String(this.messageData?.sentAt ?? "").trim();

    return {
      header,
      title,
      body,
      footer,
      recipientLabel,
      isPrivate,
      sentAt,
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
    }
  }

  static async #onAcknowledge() {
    playSystemSound("notify");
    await this.close();
  }
}
