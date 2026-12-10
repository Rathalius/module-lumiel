import {
  MODULE_ID,
  getSystemMessageStyle
} from "../constants.mjs";
import {
  getVisibleMessageHistory,
  deleteHistoryMessage,
  clearMessageHistory,
  sendPlayerMessageToAdmin
} from "../socket.mjs";
import { SystemMessageApp } from "./system-message.mjs";
import { SystemMessageComposerApp } from "./system-message-composer.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

/**
 * Boîte de transmissions holographique permettant au MJ et aux joueurs
 * de consulter l'historique des Messages Système, d'y répondre et
 * d'envoyer des demandes privées à l'Administrateur.
 */
export class MessageHistoryApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "module-lumiel-message-history",
    classes: ["module-lumiel", "lumiel-app", "lumiel-history-app"],
    tag: "div",
    window: {
      title: "LUMIEL.MessageHistory.WindowTitle",
      icon: "fa-solid fa-inbox",
      resizable: true
    },
    position: {
      width: 760,
      height: 660
    },
    actions: {
      setFilter: MessageHistoryApp.#onSetFilter,
      toggleRequestForm: MessageHistoryApp.#onToggleRequestForm,
      sendPlayerRequest: MessageHistoryApp.#onSendPlayerRequest,
      clearReplyContext: MessageHistoryApp.#onClearReplyContext,
      openGmComposer: MessageHistoryApp.#onOpenGmComposer,
      replyMessage: MessageHistoryApp.#onReplyMessage,
      reopenPopup: MessageHistoryApp.#onReopenPopup,
      deleteMessage: MessageHistoryApp.#onDeleteMessage,
      clearHistory: MessageHistoryApp.#onClearHistory
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/message-history.hbs"
    }
  };

  #hookEntries = [];
  #debouncedRender = null;

  constructor(options = {}) {
    super(options);
    this.filter = "all";
    this.playerFilter = "";
    this.requestFormOpen = Boolean(options.openRequestForm);
    this.pendingReplyTo = options.replyTo ?? null;
    this.isSending = false;
    this.#debouncedRender = foundry.utils.debounce(() => {
      if (this.rendered) this.render({ force: false });
    }, 100);
  }

  static open(options = {}) {
    const instances = typeof MessageHistoryApp.instances === "function"
      ? MessageHistoryApp.instances()
      : Array.from(foundry.applications?.instances?.values?.() ?? []).filter(
          (a) => a instanceof MessageHistoryApp
        );

    for (const app of instances) {
      if (options.openRequestForm !== undefined) {
        app.requestFormOpen = Boolean(options.openRequestForm);
      }
      if (options.replyTo !== undefined) {
        app.pendingReplyTo = options.replyTo;
      }
      Promise.resolve(app.render({ force: true }))
        .then(() => app.bringToFront?.())
        .catch((err) => {
          console.error(`${MODULE_ID} | Erreur lors de l'ouverture de l'historique:`, err);
        });
      return app;
    }

    const app = new MessageHistoryApp(options);
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors du rendu de MessageHistoryApp:`, err);
      });
    return app;
  }

  async _prepareContext() {
    const isGM = Boolean(game.user?.isGM);
    const allVisible = getVisibleMessageHistory(game.user);

    const filterDefs = isGM
      ? [
          { id: "all", label: `Tout (${allVisible.length})` },
          {
            id: "player",
            label: `Demandes joueurs (${allVisible.filter((m) => m.direction === "player-to-gm").length})`
          },
          {
            id: "gm",
            label: `Envoyés par MJ (${allVisible.filter((m) => m.direction !== "player-to-gm").length})`
          },
          {
            id: "broadcast",
            label: `Diffusions (${allVisible.filter((m) => !m.isPrivate && m.direction !== "player-to-gm").length})`
          }
        ]
      : [
          { id: "all", label: `Tout (${allVisible.length})` },
          {
            id: "private",
            label: `Privés (${allVisible.filter((m) => m.direction !== "player-to-gm" && m.isPrivate).length})`
          },
          {
            id: "broadcast",
            label: `Diffusions (${allVisible.filter((m) => m.direction !== "player-to-gm" && !m.isPrivate).length})`
          },
          {
            id: "sent",
            label: `Mes demandes (${allVisible.filter((m) => m.direction === "player-to-gm").length})`
          }
        ];

    const filters = filterDefs.map((f) => ({
      ...f,
      active: f.id === this.filter
    }));

    let filtered = allVisible.filter((msg) => {
      if (this.filter === "player") return msg.direction === "player-to-gm";
      if (this.filter === "gm") return msg.direction !== "player-to-gm";
      if (this.filter === "private") return msg.direction !== "player-to-gm" && msg.isPrivate;
      if (this.filter === "broadcast") return msg.direction !== "player-to-gm" && !msg.isPrivate;
      if (this.filter === "sent") return msg.direction === "player-to-gm";
      return true;
    });

    if (isGM && this.playerFilter) {
      filtered = filtered.filter(
        (msg) =>
          msg.senderUserId === this.playerFilter ||
          (Array.isArray(msg.recipientUserIds) && msg.recipientUserIds.includes(this.playerFilter))
      );
    }

    const playerFilterOptions = isGM
      ? game.users
          .filter((u) => !u.isGM)
          .sort((a, b) => a.name.localeCompare(b.name, "fr"))
          .map((u) => ({
            id: u.id,
            label: u.character ? `${u.name} — ${u.character.name}` : u.name,
            selected: u.id === this.playerFilter
          }))
      : [];

    const messages = filtered.map((m) => {
      const styleInfo = getSystemMessageStyle(m.style);
      const isFromPlayer = m.direction === "player-to-gm";
      const canReply = isGM ? (isFromPlayer && Boolean(m.senderUserId)) : !isFromPlayer;

      return {
        id: m.id,
        style: styleInfo,
        header: m.header || styleInfo.defaultHeader,
        title: m.title || styleInfo.defaultTitle,
        body: m.body || "",
        footer: m.footer || "",
        isPrivate: Boolean(m.isPrivate),
        isFromPlayer,
        senderName: m.senderName || (isFromPlayer ? "Joueur" : "SYSTÈME"),
        recipientLabel: m.recipientLabel || (m.isPrivate ? "Privé" : "Tous les joueurs"),
        timeDisplay: m.sentDateTime || m.sentAt || "",
        replyToTitle: m.replyToTitle || "",
        canReply
      };
    });

    return {
      isGM,
      canContactAdmin: !isGM,
      showRequestForm: !isGM && this.requestFormOpen,
      pendingReplyTo: this.pendingReplyTo,
      filters,
      playerFilterOptions,
      messages,
      hasAnyHistory: allVisible.length > 0
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const id = Hooks.on("updateSetting", (setting) => {
      if (setting?.key === `${MODULE_ID}.systemMessageHistory`) {
        this.#debouncedRender?.();
      }
    });
    this.#hookEntries.push({ hookName: "updateSetting", id });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);

    const playerSelect = this.element?.querySelector("select[data-lumiel-player-filter]");
    if (playerSelect && !playerSelect.dataset.lumielBound) {
      playerSelect.dataset.lumielBound = "1";
      playerSelect.addEventListener("change", () => {
        this.playerFilter = playerSelect.value || "";
        this.render({ force: false });
      });
    }

    const requestTextarea = this.element?.querySelector("textarea[name='requestBody']");
    if (requestTextarea && !requestTextarea.dataset.lumielBound) {
      requestTextarea.dataset.lumielBound = "1";
      requestTextarea.addEventListener("keydown", (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          this.#submitPlayerRequest();
        }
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

  async #submitPlayerRequest() {
    if (this.isSending || !this.element) return;
    const titleInput = this.element.querySelector("input[name='requestTitle']");
    const bodyTextarea = this.element.querySelector("textarea[name='requestBody']");
    const title = titleInput?.value?.trim() || "";
    const body = bodyTextarea?.value || "";

    this.isSending = true;
    try {
      const sent = await sendPlayerMessageToAdmin({
        title,
        body,
        replyToId: this.pendingReplyTo?.id ?? null,
        replyToTitle: this.pendingReplyTo?.title ?? ""
      });
      if (sent) {
        if (titleInput) titleInput.value = "";
        if (bodyTextarea) bodyTextarea.value = "";
        this.pendingReplyTo = null;
        this.requestFormOpen = false;
        this.render({ force: false });
      }
    } finally {
      this.isSending = false;
    }
  }

  static async #onSetFilter(event, target) {
    const filterId = target.dataset.filterId;
    if (!filterId) return;
    this.filter = filterId;
    this.render({ force: false });
  }

  static async #onToggleRequestForm() {
    this.requestFormOpen = !this.requestFormOpen;
    if (!this.requestFormOpen) {
      this.pendingReplyTo = null;
    }
    await this.render({ force: false });
    if (this.requestFormOpen) {
      this.element?.querySelector("textarea[name='requestBody']")?.focus();
    }
  }

  static async #onClearReplyContext() {
    this.pendingReplyTo = null;
    this.render({ force: false });
  }

  static async #onSendPlayerRequest() {
    await this.#submitPlayerRequest();
  }

  static async #onOpenGmComposer() {
    if (!game.user?.isGM) return;
    SystemMessageComposerApp.open({ target: this.playerFilter ? `user:${this.playerFilter}` : "all" });
  }

  static async #onReplyMessage(event, target) {
    const msgId = target.dataset.messageId;
    const entry = getVisibleMessageHistory(game.user).find((m) => m.id === msgId);
    if (!entry) return;

    if (game.user?.isGM) {
      if (!entry.senderUserId) return;
      const targetUser = game.users.get(entry.senderUserId) ?? null;
      SystemMessageComposerApp.open({
        target: targetUser ? `user:${targetUser.id}` : `user:${entry.senderUserId}`,
        user: targetUser,
        replyTo: {
          id: entry.id,
          title: entry.title || entry.header || "Demande joueur",
          senderName: entry.senderName || "Joueur"
        }
      });
      return;
    }

    this.requestFormOpen = true;
    this.pendingReplyTo = {
      id: entry.id,
      title: entry.title || entry.header || "Message du Système"
    };
    await this.render({ force: false });
    this.element?.querySelector("textarea[name='requestBody']")?.focus();
  }

  static async #onReopenPopup(event, target) {
    const msgId = target.dataset.messageId;
    const entry = getVisibleMessageHistory(game.user).find((m) => m.id === msgId);
    if (!entry) return;
    SystemMessageApp.show({ ...entry, playSound: false });
  }

  static async #onDeleteMessage(event, target) {
    if (!game.user?.isGM) return;
    const msgId = target.dataset.messageId;
    if (!msgId) return;
    await deleteHistoryMessage(msgId);
    this.render({ force: false });
  }

  static async #onClearHistory() {
    if (!game.user?.isGM) return;
    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.MessageHistory.ConfirmClearTitle") },
      content: game.i18n.localize("LUMIEL.MessageHistory.ConfirmClearBody"),
      yes: { label: "Vider", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;
    await clearMessageHistory();
    this.render({ force: false });
  }
}
