import {
  MODULE_ID,
  CLUE_CATEGORIES,
  INVESTIGATION_VERDICT_TYPES,
  getClueCategoryInfo,
  getVerdictTypeInfo
} from "../constants.mjs";
import {
  getVisibleInvestigations,
  getInvestigationById,
  getExpectedClueIdsForGmConclusion,
  computeConclusionConcordance,
  computeLeftToRightLayout,
  mutateInvestigation,
  pushInvestigationToAllPlayers
} from "../investigations.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const NODE_KIND_META = {
  summary: { label: "RÉSUMÉ", icon: "fa-solid fa-file-lines", color: "#00e5ff" },
  clue: { label: "INDICE", icon: "fa-solid fa-note-sticky", color: "#fbbf24" },
  question: { label: "PISTE / DOUTE", icon: "fa-solid fa-circle-question", color: "#ff3b9a" },
  conclusion: { label: "HYPOTHÈSE", icon: "fa-solid fa-diagram-next", color: "#a855f7" }
};

const PLAYER_VERDICT_META = {
  hypothesis: { label: "Hypothèse", css: "is-verdict-hypothesis", color: "#a855f7" },
  verified: { label: "Validée", css: "is-verdict-verified", color: "#34d399" },
  revealed: { label: "Dévoilée", css: "is-verdict-revealed", color: "#00e5ff" },
  false_lead: { label: "Fausse piste", css: "is-verdict-false-lead", color: "#fb7185" }
};

const EDGE_STYLE_META = {
  link: { label: "Lien logique", css: "is-link" },
  confirmed: { label: "Preuve confirmée", css: "is-confirmed" },
  contradiction: { label: "Contradiction / Fausse piste", css: "is-contradiction" }
};

/**
 * Tableau d'enquête / Carte mentale collaborative inspirée de Silver Palace.
 * Offre un tableau partagé gauche -> droite pour les joueurs et un espace
 * secret complet (indices cachés, cheminement A -> B, concordance souple) pour le MJ.
 */
export class InvestigationBoardApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "module-lumiel-investigation-board",
    classes: ["module-lumiel", "lumiel-app", "lumiel-investigation-app"],
    tag: "div",
    window: {
      title: "LUMIEL.Investigation.WindowTitle",
      icon: "fa-solid fa-magnifying-glass-chart",
      resizable: true
    },
    position: {
      width: 1180,
      height: 760
    },
    actions: {
      createInvestigation: InvestigationBoardApp.#onCreateInvestigation,
      editInvestigation: InvestigationBoardApp.#onEditInvestigation,
      pushInvestigationAll: InvestigationBoardApp.#onPushInvestigationAll,
      togglePlayerVisibility: InvestigationBoardApp.#onTogglePlayerVisibility,
      switchBoardMode: InvestigationBoardApp.#onSwitchBoardMode,
      toggleGmDrawer: InvestigationBoardApp.#onToggleGmDrawer,
      filterClueCategory: InvestigationBoardApp.#onFilterClueCategory,
      createClue: InvestigationBoardApp.#onCreateClue,
      editClue: InvestigationBoardApp.#onEditClue,
      toggleClueReveal: InvestigationBoardApp.#onToggleClueReveal,
      deleteClue: InvestigationBoardApp.#onDeleteClue,
      placeClueOnBoard: InvestigationBoardApp.#onPlaceClueOnBoard,
      openLinkedDoc: InvestigationBoardApp.#onOpenLinkedDoc,
      addNode: InvestigationBoardApp.#onAddNode,
      editNode: InvestigationBoardApp.#onEditNode,
      deleteNode: InvestigationBoardApp.#onDeleteNode,
      startLinkFromNode: InvestigationBoardApp.#onStartLinkFromNode,
      cancelLinking: InvestigationBoardApp.#onCancelLinking,
      submitConclusion: InvestigationBoardApp.#onSubmitConclusion,
      validateConclusion: InvestigationBoardApp.#onValidateConclusion,
      revealGmConclusion: InvestigationBoardApp.#onRevealGmConclusion,
      unrevealGmConclusion: InvestigationBoardApp.#onUnrevealGmConclusion,
      editEdge: InvestigationBoardApp.#onEditEdge,
      autoLayout: InvestigationBoardApp.#onAutoLayout,
      resetViewport: InvestigationBoardApp.#onResetViewport,
      zoomIn: InvestigationBoardApp.#onZoomIn,
      zoomOut: InvestigationBoardApp.#onZoomOut
    }
  };

  static PARTS = {
    main: {
      template: "modules/module-lumiel/templates/investigation-board.hbs"
    }
  };

  #hookEntries = [];
  #debouncedRender = null;
  #isInteracting = false;
  #pendingRender = false;
  #justDraggedUntil = 0;
  #cleanupPointerDrag = null;
  #scrollPositions = {};

  constructor(options = {}) {
    super(options);
    this.investigationId = options.investigationId ?? null;
    this.boardMode = game.user?.isGM && options.boardMode === "gm" ? "gm" : "player";
    this.viewport = { x: 30, y: 20, scale: 1 };
    this.linkingFromNodeId = null;
    this.showGmDrawer = Boolean(game.user?.isGM);
    this.clueCategoryFilter = "all";

    this.#debouncedRender = foundry.utils.debounce(() => {
      if (this.rendered) this.#safeRender();
    }, 80);
  }

  get title() {
    const active = this.#resolveActiveInvestigation();
    if (active?.title) {
      return `SYSTÈME // CARTE MENTALE — ${active.title}`;
    }
    return game.i18n.localize("LUMIEL.Investigation.WindowTitle");
  }

  static open(investigationId = null, options = {}) {
    const instances = typeof InvestigationBoardApp.instances === "function"
      ? InvestigationBoardApp.instances()
      : Array.from(foundry.applications?.instances?.values?.() ?? []).filter(
          (a) => a instanceof InvestigationBoardApp
        );

    for (const app of instances) {
      if (investigationId) {
        app.investigationId = investigationId;
        app.linkingFromNodeId = null;
      }
      if (options.boardMode && game.user?.isGM) {
        app.boardMode = options.boardMode === "gm" ? "gm" : "player";
      }
      Promise.resolve(app.render({ force: true }))
        .then(() => app.bringToFront?.())
        .catch((err) => {
          console.error(`${MODULE_ID} | Erreur lors de l'ouverture de la Carte Mentale:`, err);
        });
      return app;
    }

    const app = new InvestigationBoardApp({ investigationId, ...options });
    Promise.resolve(app.render({ force: true }))
      .then(() => app.bringToFront?.())
      .catch((err) => {
        console.error(`${MODULE_ID} | Erreur lors du rendu d'InvestigationBoardApp:`, err);
      });
    return app;
  }

  #resolveActiveInvestigation() {
    const visible = getVisibleInvestigations(game.user);
    if (visible.length === 0) return null;
    return visible.find((inv) => inv.id === this.investigationId) ?? visible[0];
  }

  #captureScrollPositions() {
    if (!this.element) return;
    for (const el of this.element.querySelectorAll("[data-lumiel-scroll-key]")) {
      this.#scrollPositions[el.dataset.lumielScrollKey] = el.scrollTop;
    }
  }

  #restoreScrollPositions() {
    if (!this.element) return;
    for (const el of this.element.querySelectorAll("[data-lumiel-scroll-key]")) {
      const saved = this.#scrollPositions[el.dataset.lumielScrollKey];
      if (typeof saved === "number") {
        el.scrollTop = saved;
      }
    }
  }

  #safeRender(force = false) {
    if (this.#isInteracting) {
      this.#pendingRender = true;
      return;
    }
    this.#captureScrollPositions();
    this.render({ force });
  }

  #flushPendingRender() {
    if (this.#pendingRender) {
      this.#pendingRender = false;
      this.#safeRender(false);
    }
  }

  async _prepareContext() {
    const isGM = Boolean(game.user?.isGM);
    const visibleInvestigations = getVisibleInvestigations(game.user);
    const activeRaw = this.#resolveActiveInvestigation();
    this.investigationId = activeRaw?.id ?? null;

    const effectiveMode = isGM && this.boardMode === "gm" ? "gm" : "player";
    const isGmMode = effectiveMode === "gm";
    const canEditBoard = Boolean(
      activeRaw && (isGM || (activeRaw.visibleToPlayers && activeRaw.allowPlayerEdits !== false))
    );

    const investigationOptions = visibleInvestigations.map((inv) => ({
      id: inv.id,
      label: `${inv.code ? `[${inv.code}] ` : ""}${inv.title}${isGM && !inv.visibleToPlayers ? " (Cachée)" : ""}`,
      selected: inv.id === this.investigationId
    }));

    const activeInv = activeRaw
      ? {
          id: activeRaw.id,
          title: activeRaw.title,
          code: activeRaw.code || "",
          summary: activeRaw.summary || "",
          visibleToPlayers: Boolean(activeRaw.visibleToPlayers),
          allowPlayerEdits: activeRaw.allowPlayerEdits !== false,
          ...(isGM ? { gmSecretNote: activeRaw.gmSecretNote || "" } : {})
        }
      : null;

    // Filtre anti-spoilers strict sur les indices
    const visibleCluesRaw = activeRaw
      ? (isGM ? (activeRaw.clues ?? []) : (activeRaw.clues ?? []).filter((c) => Boolean(c.revealed)))
      : [];

    const activeBoard = activeRaw
      ? (isGmMode ? activeRaw.gmBoard : activeRaw.playerBoard) ?? { nodes: [], edges: [] }
      : { nodes: [], edges: [] };

    const placedClueIds = new Set(
      (activeBoard.nodes ?? []).filter((n) => n.clueId).map((n) => n.clueId)
    );

    const categoryFilters = [
      {
        id: "all",
        shortLabel: `Tous (${visibleCluesRaw.length})`,
        icon: "",
        color: "#00e5ff",
        active: this.clueCategoryFilter === "all"
      },
      ...CLUE_CATEGORIES.map((cat) => {
        const count = visibleCluesRaw.filter((c) => c.category === cat.id).length;
        return {
          id: cat.id,
          shortLabel: `${cat.label.split(" ")[0]} (${count})`,
          icon: cat.icon,
          color: cat.color,
          active: this.clueCategoryFilter === cat.id
        };
      })
    ];

    const clues = visibleCluesRaw
      .filter((c) => this.clueCategoryFilter === "all" || c.category === this.clueCategoryFilter)
      .map((c) => {
        const catInfo = getClueCategoryInfo(c.category);
        return {
          id: c.id,
          title: c.title,
          body: c.body || "",
          category: catInfo.id,
          categoryInfo: catInfo,
          img: c.img || "",
          docUuid: c.docUuid || "",
          revealed: Boolean(c.revealed),
          isPlacedOnActiveBoard: placedClueIds.has(c.id),
          ...(isGM ? { gmNote: c.gmNote || "" } : {})
        };
      });

    const boardNodes = (activeBoard.nodes ?? []).map((n) => {
      const kindMeta = NODE_KIND_META[n.kind] ?? NODE_KIND_META.clue;
      const catInfo = n.clueId ? getClueCategoryInfo(n.category) : null;
      let verdictClass = "";
      let verdictBadgeLabel = "";
      let accentColor = n.color || catInfo?.color || kindMeta.color;
      let concordance = null;

      if (n.kind === "conclusion") {
        if (isGmMode) {
          const vInfo = getVerdictTypeInfo(n.verdictType);
          verdictBadgeLabel = vInfo.label;
          verdictClass = `is-gm-verdict-${vInfo.id.replace("_", "-")}`;
          accentColor = n.color || vInfo.color;
          concordance = computeConclusionConcordance(activeRaw, n);
        } else {
          const pVerdict = PLAYER_VERDICT_META[n.verdict] ?? PLAYER_VERDICT_META.hypothesis;
          verdictClass = pVerdict.css;
          verdictBadgeLabel = n.verdictBadge || (n.verdict !== "hypothesis" ? pVerdict.label : "");
          accentColor = n.color || pVerdict.color;
        }
      }

      const canDelete = canEditBoard && (isGM || !n.gmConclusionId);
      const canSubmit = !isGmMode && n.kind === "conclusion" && n.verdict === "hypothesis" && !n.gmConclusionId && canEditBoard;
      const canValidate = isGM && !isGmMode && n.kind === "conclusion";
      const canRevealFromNode = isGM && isGmMode && n.kind === "conclusion";
      const hasFooterActions = Boolean(n.docUuid || canSubmit || canValidate || canRevealFromNode);

      return {
        id: n.id,
        kind: n.kind,
        kindBadge: catInfo ? catInfo.label : kindMeta.label,
        kindIcon: catInfo ? catInfo.icon : kindMeta.icon,
        accentColor,
        title: n.title,
        body: n.body || "",
        playerNotes: n.playerNotes || "",
        gmNote: n.gmNote || "",
        img: n.img || "",
        docUuid: n.docUuid || "",
        x: Number(n.x ?? 80),
        y: Number(n.y ?? 80),
        verdictClass,
        verdictBadgeLabel,
        isSubmitted: Boolean(!isGmMode && n.submittedAt && n.verdict === "hypothesis"),
        concordance,
        isRevealedToPlayers: Boolean(n.revealedToPlayers),
        isLinkingSource: this.linkingFromNodeId === n.id,
        canDelete,
        canSubmit,
        canValidate,
        canRevealFromNode,
        hasFooterActions
      };
    });

    const boardEdges = (activeBoard.edges ?? []).map((e) => {
      const styleMeta = EDGE_STYLE_META[e.style] ?? EDGE_STYLE_META.link;
      return {
        id: e.id,
        from: e.from,
        to: e.to,
        label: e.label || "",
        style: e.style || "link",
        styleClass: styleMeta.css
      };
    });

    // Tiroir droit : réservé exclusivement au MJ
    const gmConclusionsSummary = isGM && activeRaw
      ? (activeRaw.gmBoard?.nodes ?? [])
          .filter((n) => n.kind === "conclusion")
          .map((n) => ({
            id: n.id,
            title: n.title,
            body: n.body || "",
            verdictInfo: getVerdictTypeInfo(n.verdictType),
            concordance: computeConclusionConcordance(activeRaw, n),
            isRevealed: Boolean(n.revealedToPlayers)
          }))
      : [];

    const playerConclusionsList = isGM && activeRaw
      ? (activeRaw.playerBoard?.nodes ?? [])
          .filter((n) => n.kind === "conclusion")
          .map((n) => {
            const pVerdict = PLAYER_VERDICT_META[n.verdict] ?? PLAYER_VERDICT_META.hypothesis;
            return {
              id: n.id,
              title: n.title,
              verdictClass: pVerdict.css,
              verdictBadgeLabel: n.verdictBadge || pVerdict.label,
              isSubmitted: Boolean(n.submittedAt && n.verdict === "hypothesis")
            };
          })
      : [];

    return {
      isGM,
      hasInvestigations: visibleInvestigations.length > 0,
      investigationOptions,
      activeInv,
      isGmMode,
      isPlayerMode: !isGmMode,
      showGmDrawer: Boolean(isGM && this.showGmDrawer && activeInv),
      canEditBoard,
      categoryFilters,
      clues,
      boardNodes,
      boardEdges,
      isLinkingMode: Boolean(this.linkingFromNodeId),
      zoomPercent: Math.round(this.viewport.scale * 100),
      gmConclusionsSummary,
      playerConclusionsList
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const id = Hooks.on("updateSetting", (setting) => {
      if (setting?.key === `${MODULE_ID}.investigations`) {
        this.#debouncedRender?.();
      }
    });
    this.#hookEntries.push({ hookName: "updateSetting", id });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#restoreScrollPositions();
    this.#applyViewportTransform();
    this.#bindSelectAndDnD();
    this.#bindCanvasInteractions();
    requestAnimationFrame(() => this.#redrawAllEdges());
  }

  async _onClose(options) {
    this.#cleanupPointerDrag?.();
    this.#cleanupPointerDrag = null;
    for (const entry of this.#hookEntries) {
      Hooks.off(entry.hookName, entry.id);
    }
    this.#hookEntries = [];
    await super._onClose(options);
  }

  #applyViewportTransform() {
    const stageEl = this.element?.querySelector("[data-lumiel-board-stage]");
    if (stageEl) {
      stageEl.style.transform = `translate(${this.viewport.x}px, ${this.viewport.y}px) scale(${this.viewport.scale})`;
    }
    const zoomEl = this.element?.querySelector("[data-lumiel-zoom-readout]");
    if (zoomEl) {
      zoomEl.textContent = `${Math.round(this.viewport.scale * 100)}%`;
    }
  }

  #clientToStage(clientX, clientY) {
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    if (!viewportEl) return { x: 120, y: 120 };
    const rect = viewportEl.getBoundingClientRect();
    return {
      x: Math.round((clientX - rect.left - this.viewport.x) / this.viewport.scale),
      y: Math.round((clientY - rect.top - this.viewport.y) / this.viewport.scale)
    };
  }

  #buildBezierPath(x1, y1, x2, y2) {
    const dx = Math.max(55, Math.abs(x2 - x1) * 0.48);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  #redrawAllEdges() {
    const stageEl = this.element?.querySelector("[data-lumiel-board-stage]");
    if (!stageEl) return;

    const rects = new Map();
    for (const nodeEl of stageEl.querySelectorAll(".lumiel-board-node[data-node-id]")) {
      const id = nodeEl.dataset.nodeId;
      rects.set(id, {
        x: parseFloat(nodeEl.style.left) || nodeEl.offsetLeft || 0,
        y: parseFloat(nodeEl.style.top) || nodeEl.offsetTop || 0,
        w: nodeEl.offsetWidth || 250,
        h: nodeEl.offsetHeight || 130
      });
    }

    for (const group of stageEl.querySelectorAll(".lumiel-edge-group[data-edge-id]")) {
      const fromRect = rects.get(group.dataset.from);
      const toRect = rects.get(group.dataset.to);
      if (!fromRect || !toRect) continue;

      const x1 = fromRect.x + fromRect.w;
      const y1 = fromRect.y + fromRect.h / 2;
      const x2 = toRect.x;
      const y2 = toRect.y + toRect.h / 2;
      const d = this.#buildBezierPath(x1, y1, x2, y2);

      for (const pathEl of group.querySelectorAll("path")) {
        pathEl.setAttribute("d", d);
      }

      const labelEl = stageEl.querySelector(`.lumiel-edge-label[data-edge-id='${group.dataset.edgeId}']`);
      if (labelEl) {
        labelEl.style.left = `${Math.round((x1 + x2) / 2)}px`;
        labelEl.style.top = `${Math.round((y1 + y2) / 2)}px`;
      }
    }
  }

  #bindSelectAndDnD() {
    const invSelect = this.element?.querySelector("select[data-lumiel-investigation-select]");
    if (invSelect && !invSelect.dataset.lumielBound) {
      invSelect.dataset.lumielBound = "1";
      invSelect.addEventListener("change", () => {
        this.investigationId = invSelect.value || null;
        this.linkingFromNodeId = null;
        this.#safeRender(false);
      });
    }

    // Drag d'une carte d'indice vers le canvas
    for (const card of this.element?.querySelectorAll(".lumiel-clue-card[data-clue-id]") ?? []) {
      if (card.dataset.lumielDragBound) continue;
      card.dataset.lumielDragBound = "1";
      card.addEventListener("dragstart", (event) => {
        const clueId = card.dataset.clueId;
        if (!clueId || !event.dataTransfer) return;
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("application/x-lumiel-clue", clueId);
        event.dataTransfer.setData("text/plain", JSON.stringify({ lumielClueId: clueId }));
      });
    }

    // Drop sur le canvas (indices du tiroir)
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    if (viewportEl && !viewportEl.dataset.lumielDropBound) {
      viewportEl.dataset.lumielDropBound = "1";
      viewportEl.addEventListener("dragover", (event) => {
        if (viewportEl.dataset.canEdit !== "1") return;
        event.preventDefault();
        viewportEl.classList.add("is-drop-hover");
      });
      viewportEl.addEventListener("dragleave", () => {
        viewportEl.classList.remove("is-drop-hover");
      });
      viewportEl.addEventListener("drop", async (event) => {
        viewportEl.classList.remove("is-drop-hover");
        if (viewportEl.dataset.canEdit !== "1" || !this.investigationId) return;

        let clueId = event.dataTransfer?.getData("application/x-lumiel-clue") || "";
        if (!clueId) {
          try {
            const parsed = JSON.parse(event.dataTransfer?.getData("text/plain") || "{}");
            if (parsed.lumielClueId) clueId = parsed.lumielClueId;
          } catch {
            // ignore non-JSON text drops
          }
        }
        if (!clueId) return;

        event.preventDefault();
        const pt = this.#clientToStage(event.clientX, event.clientY);
        const action = game.user?.isGM && this.boardMode === "gm" ? "addGmNode" : "addPlayerNode";
        await mutateInvestigation(action, {
          investigationId: this.investigationId,
          clueId,
          x: Math.max(20, pt.x - 125),
          y: Math.max(20, pt.y - 50)
        });
      });
    }

    // Drop de documents Foundry (Actor, Item, JournalEntry) sur le tiroir MJ
    const clueZone = this.element?.querySelector("[data-lumiel-clue-dropzone]");
    if (clueZone && game.user?.isGM && !clueZone.dataset.lumielDocDropBound) {
      clueZone.dataset.lumielDocDropBound = "1";
      clueZone.addEventListener("dragover", (event) => {
        if (event.dataTransfer?.types?.includes("application/x-lumiel-clue")) return;
        event.preventDefault();
        clueZone.classList.add("is-dragover");
      });
      clueZone.addEventListener("dragleave", () => {
        clueZone.classList.remove("is-dragover");
      });
      clueZone.addEventListener("drop", async (event) => {
        clueZone.classList.remove("is-dragover");
        if (!this.investigationId) return;
        if (event.dataTransfer?.getData("application/x-lumiel-clue")) return;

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
        if (data?.lumielClueId) return;

        const uuid = data?.uuid || (data?.type && data?.id ? `${data.type}.${data.id}` : null);
        if (!uuid) return;
        event.preventDefault();

        try {
          const doc = await fromUuid(uuid);
          if (!doc) return;
          let category = "document";
          if (doc.documentName === "Actor") category = "suspect";
          else if (doc.documentName === "Item") category = "evidence";

          const img = doc.img || doc.parent?.img || "";
          await this.#openClueDialog({
            initial: {
              title: doc.name || "Document d'enquête",
              category,
              img,
              docUuid: doc.uuid
            }
          });
        } catch (err) {
          console.warn(`${MODULE_ID} | Impossible de lire le document glissé (${uuid}):`, err);
        }
      });
    }
  }

  #bindCanvasInteractions() {
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    if (!viewportEl || viewportEl.dataset.lumielCanvasBound) return;
    viewportEl.dataset.lumielCanvasBound = "1";

    // Zoom molette centré sur le pointeur
    viewportEl.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
        const nextScale = Math.max(0.45, Math.min(1.6, Number((this.viewport.scale * factor).toFixed(3))));
        if (nextScale === this.viewport.scale) return;

        const rect = viewportEl.getBoundingClientRect();
        const cursorX = event.clientX - rect.left;
        const cursorY = event.clientY - rect.top;
        const worldX = (cursorX - this.viewport.x) / this.viewport.scale;
        const worldY = (cursorY - this.viewport.y) / this.viewport.scale;

        this.viewport.scale = nextScale;
        this.viewport.x = Math.round(cursorX - worldX * nextScale);
        this.viewport.y = Math.round(cursorY - worldY * nextScale);
        this.#applyViewportTransform();
      },
      { passive: false }
    );

    // Clic sur une carte en mode "Relier"
    viewportEl.addEventListener("click", async (event) => {
      if (!this.linkingFromNodeId || Date.now() < this.#justDraggedUntil) return;
      if (event.target.closest("button, [data-action], .lumiel-port")) return;

      const targetNodeEl = event.target.closest(".lumiel-board-node[data-node-id]");
      if (!targetNodeEl) return;
      const toId = targetNodeEl.dataset.nodeId;
      const fromId = this.linkingFromNodeId;
      this.linkingFromNodeId = null;

      if (toId && fromId && toId !== fromId) {
        await this.#createEdge(fromId, toId);
      } else {
        this.#safeRender(false);
      }
    });

    // Interactions pointeur : drag de fil depuis port droit, drag de carte, ou pan fond
    viewportEl.addEventListener("pointerdown", (event) => {
      const canEdit = viewportEl.dataset.canEdit === "1";

      // 1. Drag d'un fil depuis un port de sortie
      const outPort = event.target.closest(".lumiel-port-out");
      if (outPort && event.button === 0 && canEdit) {
        const sourceCard = outPort.closest(".lumiel-board-node[data-node-id]");
        if (!sourceCard) return;
        event.preventDefault();
        event.stopPropagation();
        this.#startWireDrag(sourceCard);
        return;
      }

      // 2. Drag d'une carte
      const nodeEl = event.target.closest(".lumiel-board-node[data-node-id]");
      if (
        nodeEl &&
        event.button === 0 &&
        canEdit &&
        !this.linkingFromNodeId &&
        !event.target.closest("button, a, input, select, textarea, .lumiel-port")
      ) {
        event.preventDefault();
        this.#startNodeDrag(nodeEl, event);
        return;
      }

      // 3. Pan sur fond vide ou clic molette
      const isMiddle = event.button === 1;
      const isBackground =
        event.button === 0 &&
        !event.target.closest(".lumiel-board-node, .lumiel-edge-label, .lumiel-edge-hit, button");
      if (isMiddle || isBackground) {
        event.preventDefault();
        this.#startViewportPan(event);
      }
    });

    if (!this.element.dataset.lumielKeyBound) {
      this.element.dataset.lumielKeyBound = "1";
      this.element.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && this.linkingFromNodeId) {
          this.linkingFromNodeId = null;
          this.#safeRender(false);
        }
      });
    }
  }

  #startWireDrag(sourceCard) {
    const fromId = sourceCard.dataset.nodeId;
    const previewEl = this.element?.querySelector("[data-lumiel-edge-preview]");
    if (!fromId || !previewEl) return;

    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const x1 = (parseFloat(sourceCard.style.left) || sourceCard.offsetLeft || 0) + (sourceCard.offsetWidth || 250);
    const y1 = (parseFloat(sourceCard.style.top) || sourceCard.offsetTop || 0) + (sourceCard.offsetHeight || 130) / 2;
    previewEl.hidden = false;
    previewEl.setAttribute("d", this.#buildBezierPath(x1, y1, x1 + 20, y1));

    let hoveredCard = null;

    const onMove = (ev) => {
      const pt = this.#clientToStage(ev.clientX, ev.clientY);
      previewEl.setAttribute("d", this.#buildBezierPath(x1, y1, pt.x, pt.y));

      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".lumiel-board-node[data-node-id]");
      if (hoveredCard && hoveredCard !== hit) {
        hoveredCard.classList.remove("is-link-target");
      }
      if (hit && hit.dataset.nodeId !== fromId) {
        hoveredCard = hit;
        hoveredCard.classList.add("is-link-target");
      } else {
        hoveredCard = null;
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      hoveredCard?.classList.remove("is-link-target");
      previewEl.hidden = true;
      previewEl.setAttribute("d", "");
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
    };

    const onCancel = () => {
      cleanup();
      this.#flushPendingRender();
    };

    const onUp = async (ev) => {
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".lumiel-board-node[data-node-id]");
      const toId = hit?.dataset.nodeId;
      cleanup();
      if (toId && toId !== fromId) {
        await this.#createEdge(fromId, toId);
      } else {
        this.#flushPendingRender();
      }
    };

    this.#cleanupPointerDrag = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onCancel, { once: true });
  }

  #startNodeDrag(nodeEl, startEvent) {
    const nodeId = nodeEl.dataset.nodeId;
    if (!nodeId || !this.investigationId) return;

    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const startClientX = startEvent.clientX;
    const startClientY = startEvent.clientY;
    const origX = parseFloat(nodeEl.style.left) || nodeEl.offsetLeft || 0;
    const origY = parseFloat(nodeEl.style.top) || nodeEl.offsetTop || 0;
    let moved = false;
    let currentX = origX;
    let currentY = origY;

    const onMove = (ev) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        nodeEl.classList.add("is-dragging");
      }
      if (!moved) return;

      currentX = Math.max(20, Math.min(2500, Math.round(origX + dx / this.viewport.scale)));
      currentY = Math.max(20, Math.min(1550, Math.round(origY + dy / this.viewport.scale)));
      nodeEl.style.left = `${currentX}px`;
      nodeEl.style.top = `${currentY}px`;
      this.#redrawAllEdges();
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      nodeEl.classList.remove("is-dragging");
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
    };

    const onCancel = () => {
      if (moved) {
        nodeEl.style.left = `${origX}px`;
        nodeEl.style.top = `${origY}px`;
        this.#redrawAllEdges();
      }
      cleanup();
      this.#flushPendingRender();
    };

    const onUp = async () => {
      const didMove = moved;
      cleanup();
      if (didMove) {
        this.#justDraggedUntil = Date.now() + 140;
        const action = game.user?.isGM && this.boardMode === "gm" ? "moveGmNodes" : "movePlayerNodes";
        await mutateInvestigation(action, {
          investigationId: this.investigationId,
          moves: [{ id: nodeId, x: currentX, y: currentY }]
        });
      }
      this.#flushPendingRender();
    };

    this.#cleanupPointerDrag = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onCancel, { once: true });
  }

  #startViewportPan(startEvent) {
    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const startClientX = startEvent.clientX;
    const startClientY = startEvent.clientY;
    const origX = this.viewport.x;
    const origY = this.viewport.y;

    const onMove = (ev) => {
      this.viewport.x = Math.round(origX + (ev.clientX - startClientX));
      this.viewport.y = Math.round(origY + (ev.clientY - startClientY));
      this.#applyViewportTransform();
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
      this.#flushPendingRender();
    };

    const onUp = () => cleanup();

    this.#cleanupPointerDrag = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onUp, { once: true });
  }

  async #createEdge(fromId, toId) {
    if (!this.investigationId || !fromId || !toId || fromId === toId) return;
    const action = game.user?.isGM && this.boardMode === "gm" ? "addGmEdge" : "addPlayerEdge";
    await mutateInvestigation(action, {
      investigationId: this.investigationId,
      from: fromId,
      to: toId,
      label: "",
      style: "link"
    });
  }

  /* ------------------------------------------------------------------------
     DIALOGUES MODAUX
     ------------------------------------------------------------------------ */

  async #openInvestigationMetaDialog(existing = null) {
    if (!game.user?.isGM) return;
    const esc = foundry.utils.escapeHTML;
    const isEdit = Boolean(existing);

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Titre de l'enquête</label>
          <input type="text" name="title" value="${esc(existing?.title ?? "")}" placeholder="Ex : L'Incendie des Docks Éthériques" />
        </div>
        <div class="form-group">
          <label>Code / Référence dossier</label>
          <input type="text" name="code" value="${esc(existing?.code ?? "DOSSIER-01")}" placeholder="DOSSIER-01" />
        </div>
        <div class="form-group">
          <label>Accroche affichée aux joueurs</label>
          <textarea name="summary" rows="3" placeholder="Briefing initial visible sur la carte mentale…">${esc(existing?.summary ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label>Notes secrètes MJ (invisibles pour les joueurs)</label>
          <textarea name="gmSecretNote" rows="3" placeholder="Vrais coupables, mobiles, rebondissements…">${esc(existing?.gmSecretNote ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="visibleToPlayers" ${!existing || existing.visibleToPlayers ? "checked" : ""} />
            <span>Dossier visible aux joueurs</span>
          </label>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="allowPlayerEdits" ${!existing || existing.allowPlayerEdits !== false ? "checked" : ""} />
            <span>Autoriser les joueurs à éditer le tableau partagé</span>
          </label>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: isEdit ? "Modifier le dossier d'enquête" : "Nouveau dossier d'enquête" },
      position: { width: 520 },
      content,
      buttons: [
        {
          action: "save",
          label: isEdit ? "Enregistrer" : "Créer l'enquête",
          icon: "fa-solid fa-check",
          default: true,
          callback: (ev, btn) => {
            const el = btn.form.elements;
            return {
              title: el.title.value,
              code: el.code.value,
              summary: el.summary.value,
              gmSecretNote: el.gmSecretNote.value,
              visibleToPlayers: el.visibleToPlayers.checked,
              allowPlayerEdits: el.allowPlayerEdits.checked
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    if (isEdit) {
      await mutateInvestigation("updateInvestigationMeta", {
        investigationId: existing.id,
        ...result
      });
    } else {
      const res = await mutateInvestigation("createInvestigation", result);
      if (res?.investigation?.id) {
        this.investigationId = res.investigation.id;
        this.#safeRender(false);
      }
    }
  }

  async #openClueDialog({ existing = null, initial = {} } = {}) {
    if (!game.user?.isGM || !this.investigationId) return;
    const esc = foundry.utils.escapeHTML;
    const currentCat = existing?.category ?? initial.category ?? "evidence";
    const catOptions = CLUE_CATEGORIES.map(
      (c) => `<option value="${esc(c.id)}" ${c.id === currentCat ? "selected" : ""}>${esc(c.label)}</option>`
    ).join("");

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Titre de l'indice</label>
          <input type="text" name="title" value="${esc(existing?.title ?? initial.title ?? "")}" placeholder="Ex : Fiole d'Éther calcinée" />
        </div>
        <div class="form-group">
          <label>Catégorie</label>
          <select name="category">${catOptions}</select>
        </div>
        <div class="form-group">
          <label>Description de l'indice (visible quand dévoilé)</label>
          <textarea name="body" rows="3" placeholder="Ce que les joueurs découvrent…">${esc(existing?.body ?? initial.body ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label>Note secrète MJ (jamais visible aux joueurs)</label>
          <textarea name="gmNote" rows="2" placeholder="Interprétation réelle ou piège…">${esc(existing?.gmNote ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label>Image / Icône (optionnel)</label>
          <input type="text" name="img" value="${esc(existing?.img ?? initial.img ?? "")}" placeholder="icons/svg/item-bag.svg" />
        </div>
        <div class="form-group">
          <label>UUID Document Foundry lié (optionnel)</label>
          <input type="text" name="docUuid" value="${esc(existing?.docUuid ?? initial.docUuid ?? "")}" placeholder="JournalEntry.xxxx ou Actor.xxxx" />
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="revealed" ${existing?.revealed ? "checked" : ""} />
            <span>Déjà dévoilé aux joueurs</span>
          </label>
        </div>
        ${!existing ? `
          <div class="form-group">
            <label class="lumiel-checkbox-label">
              <input type="checkbox" name="alsoPlaceOnBoard" />
              <span>Placer automatiquement sur le tableau si dévoilé</span>
            </label>
          </div>
        ` : ""}
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: existing ? "Modifier la carte d'indice" : "Créer une carte d'indice" },
      position: { width: 520 },
      content,
      buttons: [
        {
          action: "save",
          label: "Enregistrer",
          icon: "fa-solid fa-floppy-disk",
          default: true,
          callback: (ev, btn) => {
            const el = btn.form.elements;
            return {
              title: el.title.value,
              category: el.category.value,
              body: el.body.value,
              gmNote: el.gmNote.value,
              img: el.img.value,
              docUuid: el.docUuid.value,
              revealed: el.revealed.checked,
              alsoPlaceOnBoard: Boolean(el.alsoPlaceOnBoard?.checked)
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    await mutateInvestigation("upsertClue", {
      investigationId: this.investigationId,
      clueId: existing?.id ?? null,
      ...result
    });
  }

  async #openNodeDialog({ kind = "clue", existing = null } = {}) {
    if (!this.investigationId) return;
    const inv = getInvestigationById(this.investigationId);
    if (!inv) return;

    const esc = foundry.utils.escapeHTML;
    const isGM = Boolean(game.user?.isGM);
    const isGmMode = isGM && this.boardMode === "gm";
    const nodeKind = existing?.kind ?? kind;
    const isLockedOfficial = Boolean(!isGmMode && !isGM && existing && (existing.clueId || existing.gmConclusionId));

    let content = `<div class="lumiel-dialog-box">`;
    if (isLockedOfficial) {
      content += `
        <p class="lumiel-muted">Cette carte provient d'un élément officiel du MJ. Vous pouvez y ajouter librement vos annotations ci-dessous.</p>
        <div class="form-group">
          <label>Élément officiel</label>
          <input type="text" value="${esc(existing.title)}" disabled />
        </div>
        <div class="form-group">
          <label>Notes &amp; Interprétation des joueurs</label>
          <textarea name="playerNotes" rows="4" placeholder="Notez vos idées, liens ou soupçons…">${esc(existing.playerNotes ?? "")}</textarea>
        </div>
      `;
    } else {
      const kindChoices = [
        { id: "summary", label: "Résumé / Contexte" },
        { id: "clue", label: "Note / Indice perso" },
        { id: "question", label: "Piste / Question / Contradiction" },
        { id: "conclusion", label: isGmMode ? "Conclusion secrète MJ" : "Hypothèse / Conclusion" }
      ];
      const kindOptions = kindChoices
        .map((k) => `<option value="${k.id}" ${k.id === nodeKind ? "selected" : ""}>${k.label}</option>`)
        .join("");

      content += `
        <div class="form-group">
          <label>Titre de la carte</label>
          <input type="text" name="title" value="${esc(existing?.title ?? "")}" placeholder="Titre concis…" />
        </div>
        ${!existing?.clueId ? `
          <div class="form-group">
            <label>Type de carte</label>
            <select name="kind">${kindOptions}</select>
          </div>
        ` : ""}
        <div class="form-group">
          <label>Contenu / Résumé</label>
          <textarea name="body" rows="3" placeholder="Détails, faits observés ou formulation de la conclusion…">${esc(existing?.body ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label>Notes complémentaires (optionnel)</label>
          <textarea name="playerNotes" rows="2" placeholder="Annotation rapide…">${esc(existing?.playerNotes ?? "")}</textarea>
        </div>
      `;

      if (isGmMode && nodeKind === "conclusion") {
        const currentVerdict = existing?.verdictType ?? "true";
        const verdictOptions = INVESTIGATION_VERDICT_TYPES.map(
          (v) => `<option value="${esc(v.id)}" ${v.id === currentVerdict ? "selected" : ""}>${esc(v.label)}</option>`
        ).join("");

        const autoIds = existing ? new Set(getExpectedClueIdsForGmConclusion(inv, existing)) : new Set();
        const manualIds = new Set(existing?.expectedClueIds ?? []);
        const clueChecks = (inv.clues ?? [])
          .map((c) => {
            const checked = manualIds.has(c.id);
            const autoTag = autoIds.has(c.id) && !checked ? " <em>(relié auto via flèche)</em>" : "";
            return `
              <label class="lumiel-checkbox-label">
                <input type="checkbox" name="expectedClueIds" value="${esc(c.id)}" ${checked ? "checked" : ""} />
                <span>${esc(c.title)}${autoTag}</span>
              </label>
            `;
          })
          .join("");

        content += `
          <hr>
          <div class="form-group">
            <label>Nature de la Conclusion secrète MJ</label>
            <select name="verdictType">${verdictOptions}</select>
          </div>
          <div class="form-group">
            <label>Seuil de concordance souple (indices min.)</label>
            <input type="number" name="minMatchCount" min="1" max="15" value="${Number(existing?.minMatchCount ?? 2)}" />
          </div>
          ${clueChecks ? `
            <div class="form-group">
              <label>Indices clés attendus (en plus des flèches sur le cheminement MJ)</label>
              <div class="lumiel-dialog-clue-checks">${clueChecks}</div>
            </div>
          ` : ""}
        `;
      }
    }
    content += `</div>`;

    const result = await DialogV2.wait({
      window: { title: existing ? "Éditer la carte" : "Ajouter une carte sur le tableau" },
      position: { width: 520 },
      content,
      buttons: [
        {
          action: "save",
          label: existing ? "Enregistrer" : "Placer sur le tableau",
          icon: "fa-solid fa-check",
          default: true,
          callback: (ev, btn) => {
            const form = btn.form;
            const el = form.elements;
            if (isLockedOfficial) {
              return { playerNotes: el.playerNotes.value };
            }
            const checkedClues = Array.from(form.querySelectorAll("input[name='expectedClueIds']:checked")).map(
              (inp) => inp.value
            );
            return {
              title: el.title?.value,
              kind: el.kind?.value ?? nodeKind,
              body: el.body?.value,
              playerNotes: el.playerNotes?.value,
              verdictType: el.verdictType?.value,
              minMatchCount: el.minMatchCount?.value ? Number(el.minMatchCount.value) : undefined,
              expectedClueIds: form.querySelector("input[name='expectedClueIds']") ? checkedClues : undefined
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    if (existing) {
      const action = isGmMode ? "updateGmNode" : "updatePlayerNode";
      await mutateInvestigation(action, {
        investigationId: this.investigationId,
        nodeId: existing.id,
        ...result
      });
    } else {
      const action = isGmMode ? "addGmNode" : "addPlayerNode";
      await mutateInvestigation(action, {
        investigationId: this.investigationId,
        ...result
      });
    }
  }

  async #openEdgeDialog(edge) {
    if (!this.investigationId || !edge) return;
    const esc = foundry.utils.escapeHTML;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const styleOptions = Object.entries(EDGE_STYLE_META)
      .map(([id, m]) => `<option value="${id}" ${id === edge.style ? "selected" : ""}>${esc(m.label)}</option>`)
      .join("");

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Étiquette sur le fil (optionnel)</label>
          <input type="text" name="label" value="${esc(edge.label ?? "")}" placeholder="Ex : prouve, contredit, mène à…" maxlength="60" />
        </div>
        <div class="form-group">
          <label>Apparence du fil</label>
          <select name="style">${styleOptions}</select>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: "Modifier ou supprimer la connexion" },
      position: { width: 420 },
      content,
      buttons: [
        {
          action: "save",
          label: "Enregistrer",
          icon: "fa-solid fa-check",
          default: true,
          callback: (ev, btn) => ({
            mode: "save",
            label: btn.form.elements.label.value,
            style: btn.form.elements.style.value
          })
        },
        {
          action: "delete",
          label: "Supprimer le fil",
          icon: "fa-solid fa-trash",
          callback: () => ({ mode: "delete" })
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    if (result.mode === "delete") {
      await mutateInvestigation(isGmMode ? "deleteGmEdge" : "deletePlayerEdge", {
        investigationId: this.investigationId,
        edgeId: edge.id
      });
    } else if (result.mode === "save") {
      await mutateInvestigation(isGmMode ? "updateGmEdge" : "updatePlayerEdge", {
        investigationId: this.investigationId,
        edgeId: edge.id,
        label: result.label,
        style: result.style
      });
    }
  }

  /* ------------------------------------------------------------------------
     HANDLERS ACTIONS APPLICATION V2
     ------------------------------------------------------------------------ */

  static async #onCreateInvestigation() {
    if (!game.user?.isGM) return;
    await this.#openInvestigationMetaDialog(null);
  }

  static async #onEditInvestigation() {
    if (!game.user?.isGM || !this.investigationId) return;
    const inv = getInvestigationById(this.investigationId);
    if (inv) await this.#openInvestigationMetaDialog(inv);
  }

  static async #onPushInvestigationAll() {
    if (!game.user?.isGM || !this.investigationId) return;
    await pushInvestigationToAllPlayers(this.investigationId);
  }

  static async #onTogglePlayerVisibility() {
    if (!game.user?.isGM || !this.investigationId) return;
    const inv = getInvestigationById(this.investigationId);
    if (!inv) return;
    await mutateInvestigation("updateInvestigationMeta", {
      investigationId: inv.id,
      visibleToPlayers: !inv.visibleToPlayers
    });
  }

  static async #onSwitchBoardMode(event, target) {
    if (!game.user?.isGM) return;
    const mode = target.dataset.mode === "gm" ? "gm" : "player";
    this.boardMode = mode;
    this.linkingFromNodeId = null;
    this.#safeRender(false);
  }

  static async #onToggleGmDrawer() {
    if (!game.user?.isGM) return;
    this.showGmDrawer = !this.showGmDrawer;
    this.#safeRender(false);
  }

  static async #onFilterClueCategory(event, target) {
    const catId = target.dataset.categoryId || "all";
    this.clueCategoryFilter = catId;
    this.#safeRender(false);
  }

  static async #onCreateClue() {
    await this.#openClueDialog();
  }

  static async #onEditClue(event, target) {
    const clueId = target.dataset.clueId;
    const inv = getInvestigationById(this.investigationId);
    const clue = inv?.clues?.find((c) => c.id === clueId);
    if (clue) await this.#openClueDialog({ existing: clue });
  }

  static async #onToggleClueReveal(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const clueId = target.dataset.clueId;
    if (!clueId) return;
    await mutateInvestigation("toggleClueReveal", {
      investigationId: this.investigationId,
      clueId
    });
  }

  static async #onDeleteClue(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const clueId = target.dataset.clueId;
    const inv = getInvestigationById(this.investigationId);
    const clue = inv?.clues?.find((c) => c.id === clueId);
    if (!clue) return;

    const confirmed = await DialogV2.confirm({
      window: { title: "Supprimer la carte d'indice ?" },
      content: `<p>Supprimer définitivement <strong>${foundry.utils.escapeHTML(clue.title)}</strong> et la retirer des tableaux ?</p>`,
      yes: { label: "Supprimer", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation("deleteClue", {
      investigationId: this.investigationId,
      clueId
    });
  }

  static async #onPlaceClueOnBoard(event, target) {
    if (!this.investigationId) return;
    const clueId = target.dataset.clueId;
    if (!clueId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const res = await mutateInvestigation(isGmMode ? "addGmNode" : "addPlayerNode", {
      investigationId: this.investigationId,
      clueId
    });
    if (res?.existingNodeId) {
      ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.InvestigationClueAlreadyPlaced"));
    }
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
      console.warn(`${MODULE_ID} | Ouverture document impossible (${uuid}):`, err);
    }
  }

  static async #onAddNode(event, target) {
    const kind = target.dataset.kind || "clue";
    await this.#openNodeDialog({ kind });
  }

  static async #onEditNode(event, target) {
    const nodeId = target.dataset.nodeId;
    const inv = getInvestigationById(this.investigationId);
    if (!inv || !nodeId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const board = isGmMode ? inv.gmBoard : inv.playerBoard;
    const existing = board?.nodes?.find((n) => n.id === nodeId);
    if (existing) await this.#openNodeDialog({ kind: existing.kind, existing });
  }

  static async #onDeleteNode(event, target) {
    if (!this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    await mutateInvestigation(isGmMode ? "deleteGmNode" : "deletePlayerNode", {
      investigationId: this.investigationId,
      nodeId
    });
  }

  static async #onStartLinkFromNode(event, target) {
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    this.linkingFromNodeId = this.linkingFromNodeId === nodeId ? null : nodeId;
    this.#safeRender(false);
  }

  static async #onCancelLinking() {
    this.linkingFromNodeId = null;
    this.#safeRender(false);
  }

  static async #onSubmitConclusion(event, target) {
    if (!this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    const res = await mutateInvestigation("submitConclusionToGm", {
      investigationId: this.investigationId,
      nodeId
    });
    if (res?.ok && !game.user?.isGM) {
      ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.InvestigationSubmittedSelf"));
    }
  }

  static async #onValidateConclusion(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    const inv = getInvestigationById(this.investigationId);
    const node = inv?.playerBoard?.nodes?.find((n) => n.id === nodeId);
    if (!node) return;

    const esc = foundry.utils.escapeHTML;
    const verdictOptions = [
      { id: "verified", label: "Valider l'interprétation des joueurs (Concordance)" },
      { id: "false_lead", label: "Marquer comme Fausse Piste" },
      { id: "hypothesis", label: "Laisser en Hypothèse libre" }
    ]
      .map((v) => `<option value="${v.id}" ${v.id === node.verdict ? "selected" : ""}>${v.label}</option>`)
      .join("");

    const content = `
      <div class="lumiel-dialog-box">
        <p><strong>${esc(node.title)}</strong></p>
        <div class="form-group">
          <label>Verdict de l'Administrateur (MJ)</label>
          <select name="verdict">${verdictOptions}</select>
        </div>
        <div class="form-group">
          <label>Badge affiché (optionnel)</label>
          <input type="text" name="verdictBadge" value="${esc(node.verdictBadge ?? "")}" placeholder="Ex : Déduction Validée" />
        </div>
        <div class="form-group">
          <label>Note MJ visible sous la carte (optionnel)</label>
          <textarea name="gmNote" rows="3" placeholder="Commentaire ou nuance accordée aux joueurs…">${esc(node.gmNote ?? "")}</textarea>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="notify" checked />
            <span>Envoyer une alerte holographique aux joueurs</span>
          </label>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="postToChat" checked />
            <span>Publier une carte dans le Chat</span>
          </label>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: "Statuer sur l'hypothèse des joueurs" },
      position: { width: 480 },
      content,
      buttons: [
        {
          action: "save",
          label: "Appliquer le verdict",
          icon: "fa-solid fa-gavel",
          default: true,
          callback: (ev, btn) => {
            const el = btn.form.elements;
            return {
              verdict: el.verdict.value,
              verdictBadge: el.verdictBadge.value,
              gmNote: el.gmNote.value,
              notify: el.notify.checked,
              postToChat: el.postToChat.checked
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    await mutateInvestigation("validatePlayerConclusion", {
      investigationId: this.investigationId,
      nodeId,
      ...result
    });
  }

  static async #onRevealGmConclusion(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const gmNodeId = target.dataset.gmNodeId;
    const inv = getInvestigationById(this.investigationId);
    const gmNode = inv?.gmBoard?.nodes?.find((n) => n.id === gmNodeId && n.kind === "conclusion");
    if (!gmNode) return;

    const esc = foundry.utils.escapeHTML;
    const playerConclusions = (inv.playerBoard?.nodes ?? []).filter((n) => n.kind === "conclusion");
    const targetOptions = [
      `<option value="">— Ajouter une nouvelle Conclusion officielle sur le tableau —</option>`,
      ...playerConclusions.map(
        (pc) => `<option value="${esc(pc.id)}">Remplacer/élever l'hypothèse joueur : « ${esc(pc.title)} »</option>`
      )
    ].join("");

    const content = `
      <div class="lumiel-dialog-box">
        <p>Vous allez dévoiler aux joueurs la conclusion <strong>« ${esc(gmNode.title)} »</strong> et relier automatiquement ses indices déjà posés sur leur tableau.</p>
        <div class="form-group">
          <label>Cible sur le Tableau Joueurs</label>
          <select name="targetPlayerNodeId">${targetOptions}</select>
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="postToChat" checked />
            <span>Publier aussi la conclusion dans le Chat</span>
          </label>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: "Dévoiler la Conclusion MJ aux joueurs" },
      position: { width: 500 },
      content,
      buttons: [
        {
          action: "reveal",
          label: "Dévoiler aux joueurs",
          icon: "fa-solid fa-bullhorn",
          default: true,
          callback: (ev, btn) => ({
            targetPlayerNodeId: btn.form.elements.targetPlayerNodeId.value || null,
            postToChat: btn.form.elements.postToChat.checked
          })
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    await mutateInvestigation("revealGmConclusion", {
      investigationId: this.investigationId,
      gmNodeId,
      ...result
    });
  }

  static async #onUnrevealGmConclusion(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const gmNodeId = target.dataset.gmNodeId;
    if (!gmNodeId) return;
    await mutateInvestigation("unrevealGmConclusion", {
      investigationId: this.investigationId,
      gmNodeId,
      removeFromPlayerBoard: true
    });
  }

  static async #onEditEdge(event, target) {
    const edgeId = target.dataset.edgeId;
    const inv = getInvestigationById(this.investigationId);
    if (!inv || !edgeId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const board = isGmMode ? inv.gmBoard : inv.playerBoard;
    const edge = board?.edges?.find((e) => e.id === edgeId);
    if (!edge) return;
    const canEdit = Boolean(game.user?.isGM || (inv.visibleToPlayers && inv.allowPlayerEdits !== false));
    if (!canEdit) return;
    await this.#openEdgeDialog(edge);
  }

  static async #onAutoLayout() {
    if (!this.investigationId) return;
    const inv = getInvestigationById(this.investigationId);
    if (!inv) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const board = isGmMode ? inv.gmBoard : inv.playerBoard;
    const moves = computeLeftToRightLayout(board);
    if (moves.length === 0) return;

    await mutateInvestigation(isGmMode ? "moveGmNodes" : "movePlayerNodes", {
      investigationId: this.investigationId,
      moves
    });
  }

  static async #onResetViewport() {
    this.viewport = { x: 30, y: 20, scale: 1 };
    this.#applyViewportTransform();
  }

  static async #onZoomIn() {
    this.viewport.scale = Math.min(1.6, Number((this.viewport.scale + 0.12).toFixed(2)));
    this.#applyViewportTransform();
  }

  static async #onZoomOut() {
    this.viewport.scale = Math.max(0.45, Number((this.viewport.scale - 0.12).toFixed(2)));
    this.#applyViewportTransform();
  }
}
