import {
  MODULE_ID,
  CLUE_CATEGORIES,
  INVESTIGATION_VERDICT_TYPES,
  INVESTIGATION_EDGE_STYLES,
  getClueCategoryInfo,
  getVerdictTypeInfo,
  getEdgeStyleInfo
} from "../constants.mjs";
import {
  getVisibleInvestigations,
  getInvestigationById,
  getInvestigationVault,
  getVisibleInvestigationVault,
  getExpectedClueIdsForGmConclusion,
  computeConclusionConcordance,
  computeLeftToRightLayout,
  mutateInvestigation,
  pushInvestigationToAllPlayers
} from "../investigations.mjs";
import { routeEdgePath } from "../edge-router.mjs";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

const SNAP_GRID_SIZE = 20;
const MIN_ZOOM = 0.12;
const MAX_ZOOM = 2.6;
const MIN_NODE_WIDTH = 200;
const MIN_NODE_HEIGHT = 110;

const NODE_KIND_META = {
  summary: { label: "RÉSUMÉ", icon: "fa-solid fa-file-lines", color: "#1d4ed8" },
  clue: { label: "INDICE", icon: "fa-solid fa-note-sticky", color: "#b45309" },
  question: { label: "PISTE / DOUTE", icon: "fa-solid fa-circle-question", color: "#d97706" },
  conclusion: { label: "HYPOTHÈSE", icon: "fa-solid fa-diagram-next", color: "#7c3aed" }
};

const PLAYER_VERDICT_META = {
  hypothesis: { label: "Hypothèse", css: "is-verdict-hypothesis", color: "#7c3aed" },
  verified: { label: "Validée", css: "is-verdict-verified", color: "#059669" },
  revealed: { label: "Dévoilée", css: "is-verdict-revealed", color: "#c28816" },
  false_lead: { label: "Fausse piste", css: "is-verdict-false-lead", color: "#dc2626" }
};

/**
 * Tableau d'enquête en liège collaboratif plein écran (façon Simple Quest / Silver Palace).
 * Offre un tableau partagé infini pour les joueurs (création libre d'indices, PNJ, suspects,
 * objets liés et journal d'activité) et un espace secret pour le MJ.
 */
export class InvestigationBoardApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "module-lumiel-investigation-board",
    classes: ["module-lumiel", "lumiel-app", "lumiel-investigation-app"],
    tag: "div",
    window: {
      title: "LUMIEL.Investigation.WindowTitle",
      icon: "fa-solid fa-thumbtack",
      resizable: true
    },
    position: {
      width: 1220,
      height: 770
    },
    actions: {
      createInvestigation: InvestigationBoardApp.#onCreateInvestigation,
      editInvestigation: InvestigationBoardApp.#onEditInvestigation,
      pushInvestigationAll: InvestigationBoardApp.#onPushInvestigationAll,
      togglePlayerVisibility: InvestigationBoardApp.#onTogglePlayerVisibility,
      switchBoardMode: InvestigationBoardApp.#onSwitchBoardMode,
      togglePlayerOverlayInGm: InvestigationBoardApp.#onTogglePlayerOverlayInGm,
      toggleLeftDrawer: InvestigationBoardApp.#onToggleLeftDrawer,
      toggleFullscreen: InvestigationBoardApp.#onToggleFullscreen,
      toggleRightDrawer: InvestigationBoardApp.#onToggleRightDrawer,
      switchRightDrawerTab: InvestigationBoardApp.#onSwitchRightDrawerTab,
      switchLeftDrawerTab: InvestigationBoardApp.#onSwitchLeftDrawerTab,
      clearActivityLog: InvestigationBoardApp.#onClearActivityLog,
      filterClueCategory: InvestigationBoardApp.#onFilterClueCategory,
      createClue: InvestigationBoardApp.#onCreateClue,
      editClue: InvestigationBoardApp.#onEditClue,
      toggleClueReveal: InvestigationBoardApp.#onToggleClueReveal,
      deleteClue: InvestigationBoardApp.#onDeleteClue,
      placeClueOnBoard: InvestigationBoardApp.#onPlaceClueOnBoard,
      saveClueToVault: InvestigationBoardApp.#onSaveClueToVault,
      createVaultItem: InvestigationBoardApp.#onCreateVaultItem,
      editVaultItem: InvestigationBoardApp.#onEditVaultItem,
      deleteVaultItem: InvestigationBoardApp.#onDeleteVaultItem,
      toggleVaultItemReveal: InvestigationBoardApp.#onToggleVaultItemReveal,
      placeVaultItemOnBoard: InvestigationBoardApp.#onPlaceVaultItemOnBoard,
      toggleSelectionMode: InvestigationBoardApp.#onToggleSelectionMode,
      clearSelection: InvestigationBoardApp.#onClearSelection,
      toggleSnapToGrid: InvestigationBoardApp.#onToggleSnapToGrid,
      openLinkedDoc: InvestigationBoardApp.#onOpenLinkedDoc,
      addNode: InvestigationBoardApp.#onAddNode,
      editNode: InvestigationBoardApp.#onEditNode,
      deleteNode: InvestigationBoardApp.#onDeleteNode,
      startLinkFromNode: InvestigationBoardApp.#onStartLinkFromNode,
      cancelLinking: InvestigationBoardApp.#onCancelLinking,
      startMergeFromNode: InvestigationBoardApp.#onStartMergeFromNode,
      cancelMerging: InvestigationBoardApp.#onCancelMerging,
      mergeSelectedNodes: InvestigationBoardApp.#onMergeSelectedNodes,
      unmergeSingleNode: InvestigationBoardApp.#onUnmergeSingleNode,
      unmergeAllNodes: InvestigationBoardApp.#onUnmergeAllNodes,
      submitConclusion: InvestigationBoardApp.#onSubmitConclusion,
      validateConclusion: InvestigationBoardApp.#onValidateConclusion,
      revealGmConclusion: InvestigationBoardApp.#onRevealGmConclusion,
      unrevealGmConclusion: InvestigationBoardApp.#onUnrevealGmConclusion,
      revealGmNodeToPlayers: InvestigationBoardApp.#onRevealGmNodeToPlayers,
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
  #lastEdgePoints = [];

  constructor(options = {}) {
    super(options);
    this.investigationId = options.investigationId ?? null;
    this.boardMode = game.user?.isGM && options.boardMode === "gm" ? "gm" : "player";
    this.showPlayerOverlayInGm = true;
    this.viewport = { x: 30, y: 20, scale: 1 };
    this.linkingFromNodeId = null;
    this.mergingFromNodeId = null;
    this.isFullscreen = true;
    this.showLeftDrawer = true;
    this.defaultEdgeStyle = "link";
    this.showRightDrawer = Boolean(game.user?.isGM);
    this.rightDrawerTab = game.user?.isGM ? "conclusions" : "log";
    this.leftDrawerTab = "case";
    this.selectedNodeIds = new Set();
    this.selectionMode = false;
    this.snapToGrid = true;
    this.logAuthorFilter = "";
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

    // Filtre anti-spoilers strict sur les indices du dossier et du Coffre commun
    const visibleCluesRaw = activeRaw
      ? (isGM ? (activeRaw.clues ?? []) : (activeRaw.clues ?? []).filter((c) => Boolean(c.revealed)))
      : [];
    const visibleVaultRaw = getVisibleInvestigationVault(game.user);
    const visibleVaultIdSet = new Set(visibleVaultRaw.map((v) => v.id));

    const isVaultDrawerTab = this.leftDrawerTab === "vault";
    const isCaseDrawerTab = !isVaultDrawerTab;

    const playerNodesRaw = (!isGmMode || this.showPlayerOverlayInGm)
      ? (activeRaw?.playerBoard?.nodes ?? [])
      : [];
    const playerEdgesRaw = (!isGmMode || this.showPlayerOverlayInGm)
      ? (activeRaw?.playerBoard?.edges ?? [])
      : [];
    const gmNodesRaw = isGmMode ? (activeRaw?.gmBoard?.nodes ?? []) : [];
    const gmEdgesRaw = isGmMode ? (activeRaw?.gmBoard?.edges ?? []) : [];

    const validSelectableNodeIds = new Set((isGmMode ? gmNodesRaw : playerNodesRaw).map((n) => n.id));
    this.selectedNodeIds = new Set(Array.from(this.selectedNodeIds).filter((id) => validSelectableNodeIds.has(id)));

    const placedClueIds = new Set();
    const placedSources = isGmMode
      ? [...(activeRaw?.playerBoard?.nodes ?? []), ...(activeRaw?.gmBoard?.nodes ?? [])]
      : (activeRaw?.playerBoard?.nodes ?? []);
    for (const n of placedSources) {
      if (n.clueId) placedClueIds.add(n.clueId);
      for (const m of n.mergedItems ?? []) {
        if (m?.clueId) placedClueIds.add(m.clueId);
      }
    }

    const filterSource = isVaultDrawerTab ? visibleVaultRaw : visibleCluesRaw;
    const categoryFilters = [
      {
        id: "all",
        shortLabel: `Tous (${filterSource.length})`,
        icon: "",
        color: "#00e5ff",
        active: this.clueCategoryFilter === "all"
      },
      ...CLUE_CATEGORIES.map((cat) => {
        const count = filterSource.filter((c) => c.category === cat.id).length;
        return {
          id: cat.id,
          shortLabel: `${cat.label.split(" ")[0]} (${count})`,
          icon: cat.icon,
          color: cat.color,
          active: this.clueCategoryFilter === cat.id
        };
      })
    ];

    const clueById = new Map((activeRaw?.clues ?? []).map((c) => [c.id, c]));

    const clues = visibleCluesRaw
      .filter((c) => this.clueCategoryFilter === "all" || c.category === this.clueCategoryFilter)
      .map((c) => {
        const catInfo = getClueCategoryInfo(c.category);
        const isPlayerCreated = Boolean(c.isPlayerCreated);
        const sourceBadge = isPlayerCreated
          ? (c.createdByName || "Joueur")
          : game.i18n.localize("LUMIEL.Investigation.SourceOfficialGm");
        return {
          id: c.id,
          title: c.title,
          body: c.body || "",
          category: catInfo.id,
          categoryInfo: catInfo,
          img: c.img || "",
          docUuid: c.docUuid || "",
          revealed: Boolean(c.revealed),
          isPlayerCreated,
          createdByName: c.createdByName || "",
          sourceBadge,
          inVault: Boolean(c.vaultId && visibleVaultIdSet.has(c.vaultId)),
          canEditClue: Boolean(isGM || (canEditBoard && isPlayerCreated)),
          canDeleteClue: Boolean(isGM || (canEditBoard && isPlayerCreated)),
          isPlacedOnActiveBoard: placedClueIds.has(c.id),
          ...(isGM ? { gmNote: c.gmNote || "" } : {})
        };
      });

    const vaultItems = visibleVaultRaw
      .filter((v) => this.clueCategoryFilter === "all" || v.category === this.clueCategoryFilter)
      .map((v) => {
        const catInfo = getClueCategoryInfo(v.category);
        const isPlayerCreated = Boolean(v.isPlayerCreated);
        const sourceBadge = isPlayerCreated
          ? (v.createdByName || "Joueur")
          : game.i18n.localize("LUMIEL.Investigation.SourceOfficialGm");
        const isPlacedInCase = Boolean(
          activeRaw?.clues?.some(
            (c) => (c.vaultId === v.id || (v.docUuid && c.docUuid === v.docUuid)) && placedClueIds.has(c.id)
          )
        );
        return {
          id: v.id,
          title: v.title,
          body: v.body || "",
          category: catInfo.id,
          categoryInfo: catInfo,
          img: v.img || "",
          docUuid: v.docUuid || "",
          revealed: Boolean(v.revealed),
          isPlayerCreated,
          createdByName: v.createdByName || "",
          sourceBadge,
          canEditVaultItem: Boolean(isGM || (canEditBoard && isPlayerCreated)),
          canDeleteVaultItem: Boolean(isGM || (canEditBoard && isPlayerCreated)),
          isPlacedInCase,
          ...(isGM ? { gmNote: v.gmNote || "" } : {})
        };
      });

    const mapNodeDisplayMeta = (n, isSecretGmNode = false) => {
      const kindMeta = NODE_KIND_META[n.kind] ?? NODE_KIND_META.clue;
      const linkedClue = n.clueId ? (clueById.get(n.clueId) ?? null) : null;
      const catInfo = (n.clueId || n.kind === "clue") ? getClueCategoryInfo(n.category) : null;
      let verdictClass = "";
      let verdictBadgeLabel = "";
      let accentColor = n.color || catInfo?.color || kindMeta.color;
      let concordance = null;

      if (n.kind === "conclusion") {
        if (isSecretGmNode) {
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

      const docUuid = n.docUuid || "";
      const isItemDoc = Boolean(docUuid && (docUuid.includes(".Item.") || docUuid.startsWith("Item.")));
      const isActorDoc = Boolean(docUuid && (docUuid.includes(".Actor.") || docUuid.startsWith("Actor.")));
      const linkedDocIcon = isItemDoc
        ? "fa-solid fa-cube"
        : isActorDoc
          ? "fa-solid fa-user"
          : "fa-solid fa-book-open";
      const linkedDocLabel = isItemDoc
        ? game.i18n.localize("LUMIEL.Investigation.OpenItemShort")
        : isActorDoc
          ? game.i18n.localize("LUMIEL.Investigation.OpenActorShort")
          : game.i18n.localize("LUMIEL.Investigation.OpenDocShort");
      const nodeCategory = n.category || "";
      const isPortraitCard = Boolean(n.img && (nodeCategory === "npc" || nodeCategory === "suspect" || nodeCategory === "victim" || nodeCategory === "location"));
      const createdByName = n.createdByName || "";
      const updatedByName = (n.updatedByName && n.updatedByName !== createdByName) ? n.updatedByName : "";

      return {
        linkedClue,
        kindBadge: catInfo ? catInfo.label : kindMeta.label,
        kindIcon: catInfo ? catInfo.icon : kindMeta.icon,
        nodeCategoryClass: nodeCategory ? `is-cat-${nodeCategory}` : "",
        isPortraitCard,
        accentColor,
        verdictClass,
        verdictBadgeLabel,
        concordance,
        docUuid,
        linkedDocIcon,
        linkedDocLabel,
        createdByName,
        updatedByName,
        hasAuthorMeta: Boolean(createdByName)
      };
    };

    const buildBoardNodeVm = (n, { isPlayerLayer = false, isGmSecretNode = false } = {}) => {
      const meta = mapNodeDisplayMeta(n, isGmSecretNode);
      const mergedItems = (n.mergedItems ?? []).map((sub) => {
        const subMeta = mapNodeDisplayMeta(sub, isGmSecretNode);
        return {
          id: sub.id,
          kind: sub.kind,
          kindBadge: subMeta.kindBadge,
          kindIcon: subMeta.kindIcon,
          isPortraitCard: subMeta.isPortraitCard,
          accentColor: subMeta.accentColor,
          title: sub.title,
          body: sub.body || "",
          playerNotes: sub.playerNotes || "",
          gmNote: sub.gmNote || "",
          img: sub.img || "",
          docUuid: subMeta.docUuid,
          linkedDocIcon: subMeta.linkedDocIcon,
          linkedDocLabel: subMeta.linkedDocLabel,
          verdictClass: subMeta.verdictClass,
          verdictBadgeLabel: subMeta.verdictBadgeLabel,
          createdByName: subMeta.createdByName,
          updatedByName: subMeta.updatedByName,
          hasAuthorMeta: subMeta.hasAuthorMeta
        };
      });

      const isOfficialClue = Boolean(n.clueId && !meta.linkedClue?.isPlayerCreated);
      const isPlayerClue = Boolean(n.clueId && meta.linkedClue?.isPlayerCreated);
      const hasLockedMerged = (n.mergedItems ?? []).some((m) => Boolean(m?.gmConclusionId));
      const canLinkNode = canEditBoard;
      const canEditNode = isGmMode ? !isPlayerLayer : canEditBoard;
      const canDelete = isGmMode
        ? !isPlayerLayer
        : (canEditBoard && (isGM || (!n.gmConclusionId && !hasLockedMerged)));
      const canMergeNode = isGmMode ? !isPlayerLayer : canEditBoard;
      const canUnmergeNode = isGmMode ? !isPlayerLayer : canEditBoard;
      const canResizeNode = isGmMode ? !isPlayerLayer : canEditBoard;
      const canSubmit = !isGmMode && n.kind === "conclusion" && n.verdict === "hypothesis" && !n.gmConclusionId && canEditBoard;
      const canValidate = isGM && (!isGmMode || isPlayerLayer) && n.kind === "conclusion";
      const canRevealFromNode = isGM && isGmMode && !isPlayerLayer && n.kind === "conclusion";
      const canRevealSecretCard = isGM && isGmMode && !isPlayerLayer && n.kind !== "conclusion";
      const hasFooterActions = Boolean(n.docUuid || canSubmit || canValidate || canRevealFromNode || canRevealSecretCard);
      const widthNum = Number(n.width);
      const heightNum = Number(n.height);
      const width = Number.isFinite(widthNum) && widthNum >= MIN_NODE_WIDTH ? Math.round(widthNum) : null;
      const height = Number.isFinite(heightNum) && heightNum >= MIN_NODE_HEIGHT ? Math.round(heightNum) : null;

      return {
        id: n.id,
        kind: n.kind,
        kindBadge: meta.kindBadge,
        kindIcon: meta.kindIcon,
        nodeCategoryClass: meta.nodeCategoryClass,
        isPortraitCard: meta.isPortraitCard,
        accentColor: meta.accentColor,
        title: n.title,
        body: n.body || "",
        playerNotes: n.playerNotes || "",
        gmNote: n.gmNote || "",
        img: n.img || "",
        docUuid: meta.docUuid,
        linkedDocIcon: meta.linkedDocIcon,
        linkedDocLabel: meta.linkedDocLabel,
        x: Number(n.x ?? 80),
        y: Number(n.y ?? 80),
        width,
        height,
        hasCustomHeight: Boolean(height),
        verdictClass: meta.verdictClass,
        verdictBadgeLabel: meta.verdictBadgeLabel,
        isOfficialClue,
        isPlayerClue,
        isPlayerLayer,
        isGmSecretNode,
        createdByName: meta.createdByName,
        updatedByName: meta.updatedByName,
        hasAuthorMeta: meta.hasAuthorMeta,
        isSubmitted: Boolean((!isGmMode || isPlayerLayer) && n.submittedAt && n.verdict === "hypothesis"),
        concordance: meta.concordance,
        isRevealedToPlayers: Boolean(n.revealedToPlayers),
        isLinkingSource: this.linkingFromNodeId === n.id,
        isMergingSource: this.mergingFromNodeId === n.id,
        mergedItems,
        isMerged: mergedItems.length > 0,
        mergedTotalCount: mergedItems.length + 1,
        isSelected: !isPlayerLayer && this.selectedNodeIds.has(n.id),
        canLinkNode,
        canEditNode,
        canDelete,
        canMergeNode,
        canUnmergeNode,
        canResizeNode,
        canSubmit,
        canValidate,
        canRevealFromNode,
        canRevealSecretCard,
        hasFooterActions
      };
    };

    const boardNodes = isGmMode
      ? [
          ...playerNodesRaw.map((n) => buildBoardNodeVm(n, { isPlayerLayer: true, isGmSecretNode: false })),
          ...gmNodesRaw.map((n) => buildBoardNodeVm(n, { isPlayerLayer: false, isGmSecretNode: true }))
        ]
      : playerNodesRaw.map((n) => buildBoardNodeVm(n, { isPlayerLayer: false, isGmSecretNode: false }));

    const renderedNodeIdSet = new Set(boardNodes.map((n) => n.id));
    const mapEdgeVm = (e, { isPlayerLayer = false, isGmSecretEdge = false, canEditEdge = false } = {}) => {
      const styleMeta = getEdgeStyleInfo(e.style);
      const label = e.label || "";
      const hideEmptyBadge = Boolean(e.hideEmptyBadge);
      const showLabelButton = Boolean(canEditEdge && (label || !hideEmptyBadge));
      const showReadonlyLabel = Boolean(!canEditEdge && label);
      return {
        id: e.id,
        edgeKey: `${isPlayerLayer ? "p" : "g"}-${e.id}`,
        from: e.from,
        to: e.to,
        label,
        hideEmptyBadge,
        showLabelButton,
        showReadonlyLabel,
        style: styleMeta.id,
        styleClass: styleMeta.css,
        color: styleMeta.color,
        isPlayerLayer,
        isGmSecretEdge,
        canEditEdge
      };
    };

    const isValidRenderedEdge = (e) =>
      renderedNodeIdSet.has(e.from) && renderedNodeIdSet.has(e.to) && e.from !== e.to;

    const boardEdges = isGmMode
      ? [
          ...playerEdgesRaw
            .filter(isValidRenderedEdge)
            .map((e) => mapEdgeVm(e, { isPlayerLayer: true, isGmSecretEdge: false, canEditEdge: false })),
          ...gmEdgesRaw
            .filter(isValidRenderedEdge)
            .map((e) => mapEdgeVm(e, { isPlayerLayer: false, isGmSecretEdge: true, canEditEdge: true }))
        ]
      : playerEdgesRaw
          .filter(isValidRenderedEdge)
          .map((e) => mapEdgeVm(e, { isPlayerLayer: false, isGmSecretEdge: false, canEditEdge: canEditBoard }));

    const edgeStyleOptions = INVESTIGATION_EDGE_STYLES.map((s) => ({
      ...s,
      selected: s.id === this.defaultEdgeStyle
    }));

    // Tiroir droit : Conclusions MJ (MJ uniquement) + Journal d'activité (anti-spoilers)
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

    const rawLog = Array.isArray(activeRaw?.activityLog) ? activeRaw.activityLog : [];
    const visibleLog = isGM ? rawLog : rawLog.filter((entry) => entry.visibility !== "gm");
    const uniqueAuthors = Array.from(
      new Set(visibleLog.map((entry) => entry.userName).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "fr"));
    const logAuthorOptions = uniqueAuthors.map((name) => ({
      name,
      selected: name === this.logAuthorFilter
    }));
    const activityLog = visibleLog
      .filter((entry) => !this.logAuthorFilter || entry.userName === this.logAuthorFilter)
      .map((entry) => ({
        ...entry,
        isGmOnly: Boolean(isGM && entry.visibility === "gm")
      }));

    const effectiveRightTab = isGM ? (this.rightDrawerTab === "log" ? "log" : "conclusions") : "log";

    return {
      isGM,
      hasInvestigations: visibleInvestigations.length > 0,
      investigationOptions,
      activeInv,
      isGmMode,
      isPlayerMode: !isGmMode,
      showPlayerOverlayInGm: this.showPlayerOverlayInGm,
      gmPlayerBaseCount: (activeRaw?.playerBoard?.nodes ?? []).length,
      gmSecretNodesCount: (activeRaw?.gmBoard?.nodes ?? []).length,
      isFullscreen: this.isFullscreen,
      showLeftDrawer: this.showLeftDrawer,
      leftDrawerTab: this.leftDrawerTab,
      isCaseDrawerTab,
      isVaultDrawerTab,
      showRightDrawer: Boolean(this.showRightDrawer && activeInv),
      isConclusionsDrawerTab: Boolean(isGM && effectiveRightTab === "conclusions"),
      isLogDrawerTab: effectiveRightTab === "log",
      canEditBoard,
      categoryFilters,
      clues,
      vaultItems,
      totalCaseCluesCount: visibleCluesRaw.length,
      totalVaultCount: visibleVaultRaw.length,
      boardNodes,
      boardEdges,
      edgeStyleOptions,
      defaultEdgeStyleInfo: getEdgeStyleInfo(this.defaultEdgeStyle),
      isLinkingMode: Boolean(this.linkingFromNodeId),
      isMergingMode: Boolean(this.mergingFromNodeId),
      selectionMode: this.selectionMode,
      snapToGrid: this.snapToGrid,
      selectedCount: this.selectedNodeIds.size,
      hasMultiSelection: this.selectedNodeIds.size > 0,
      canMergeSelection: Boolean(canEditBoard && this.selectedNodeIds.size >= 2),
      zoomPercent: Math.round(this.viewport.scale * 100),
      gmConclusionsSummary,
      playerConclusionsList,
      activityLog,
      totalVisibleLogCount: visibleLog.length,
      logAuthorOptions,
      hasAnyLog: visibleLog.length > 0
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const id = Hooks.on("updateSetting", (setting) => {
      if (
        setting?.key === `${MODULE_ID}.investigations` ||
        setting?.key === `${MODULE_ID}.investigationVault`
      ) {
        this.#debouncedRender?.();
      }
    });
    this.#hookEntries.push({ hookName: "updateSetting", id });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.element?.classList?.toggle("is-lumiel-fullscreen", this.isFullscreen);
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
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    if (viewportEl) {
      viewportEl.style.setProperty("--lumiel-grid-x", `${this.viewport.x}px`);
      viewportEl.style.setProperty("--lumiel-grid-y", `${this.viewport.y}px`);
      viewportEl.style.setProperty("--lumiel-grid-size", `${Math.max(8, SNAP_GRID_SIZE * this.viewport.scale)}px`);
    }
    const zoomEl = this.element?.querySelector("[data-lumiel-zoom-readout]");
    if (zoomEl) {
      zoomEl.textContent = `${Math.round(this.viewport.scale * 100)}%`;
    }
  }

  #readNodeCoord(el, prop, fallbackProp) {
    const parsed = parseFloat(el.style[prop]);
    return Number.isFinite(parsed) ? parsed : (el[fallbackProp] || 0);
  }

  #getViewportCenterSlot() {
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    if (!viewportEl) return { x: 120, y: 120 };
    const rect = viewportEl.getBoundingClientRect();
    const worldX = (rect.width / 2 - this.viewport.x) / this.viewport.scale - 126;
    const worldY = (rect.height / 2 - this.viewport.y) / this.viewport.scale - 65;
    return {
      x: this.#snapValue(worldX, this.snapToGrid),
      y: this.#snapValue(worldY, this.snapToGrid)
    };
  }

  #fitEdgesSvgBounds(points = []) {
    const svgEl = this.element?.querySelector("[data-lumiel-edges-svg]");
    if (!svgEl) return;
    if (!Array.isArray(points) || points.length === 0) {
      svgEl.style.left = "0px";
      svgEl.style.top = "0px";
      svgEl.setAttribute("width", "1");
      svgEl.setAttribute("height", "1");
      svgEl.setAttribute("viewBox", "0 0 1 1");
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pt of points) {
      if (!Number.isFinite(pt?.x) || !Number.isFinite(pt?.y)) continue;
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      svgEl.style.left = "0px";
      svgEl.style.top = "0px";
      svgEl.setAttribute("width", "1");
      svgEl.setAttribute("height", "1");
      svgEl.setAttribute("viewBox", "0 0 1 1");
      return;
    }

    const svgX = Math.floor(minX - 100);
    const svgY = Math.floor(minY - 100);
    const svgW = Math.max(1, Math.ceil(maxX - minX + 200));
    const svgH = Math.max(1, Math.ceil(maxY - minY + 200));

    svgEl.style.left = `${svgX}px`;
    svgEl.style.top = `${svgY}px`;
    svgEl.setAttribute("width", String(svgW));
    svgEl.setAttribute("height", String(svgH));
    svgEl.setAttribute("viewBox", `${svgX} ${svgY} ${svgW} ${svgH}`);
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

  #redrawAllEdges(extraPoints = []) {
    const stageEl = this.element?.querySelector("[data-lumiel-board-stage]");
    if (!stageEl) return;

    const rects = new Map();
    for (const nodeEl of stageEl.querySelectorAll(".lumiel-board-node[data-node-id]")) {
      const id = nodeEl.dataset.nodeId;
      rects.set(id, {
        x: this.#readNodeCoord(nodeEl, "left", "offsetLeft"),
        y: this.#readNodeCoord(nodeEl, "top", "offsetTop"),
        w: nodeEl.offsetWidth || 250,
        h: nodeEl.offsetHeight || 130
      });
    }

    const edgeGroups = Array.from(stageEl.querySelectorAll(".lumiel-edge-group[data-edge-id]"));
    const pairGroups = new Map();
    for (const group of edgeGroups) {
      const fromId = group.dataset.from;
      const toId = group.dataset.to;
      const pairKey = fromId < toId ? `${fromId}|${toId}` : `${toId}|${fromId}`;
      if (!pairGroups.has(pairKey)) pairGroups.set(pairKey, []);
      pairGroups.get(pairKey).push(group);
    }
    const edgePoints = [];

    for (const groups of pairGroups.values()) {
      const count = groups.length;
      groups.forEach((group, idx) => {
        const fromId = group.dataset.from;
        const toId = group.dataset.to;
        const portOffset = count > 1 ? Math.round((idx - (count - 1) / 2) * 26) : 0;
        const routed = routeEdgePath(fromId, toId, rects, { portOffset });
        if (!routed) return;

        edgePoints.push(...routed.boundsPoints);

        for (const pathEl of group.querySelectorAll("path")) {
          pathEl.setAttribute("d", routed.d);
        }

        const edgeKey = group.dataset.edgeKey;
        const labelEl = edgeKey
          ? stageEl.querySelector(`.lumiel-edge-label[data-edge-key='${edgeKey}']`)
          : stageEl.querySelector(`.lumiel-edge-label[data-edge-id='${group.dataset.edgeId}']`);
        if (labelEl) {
          labelEl.style.left = `${Math.round(routed.labelX)}px`;
          labelEl.style.top = `${Math.round(routed.labelY)}px`;
        }
      });
    }

    this.#lastEdgePoints = edgePoints;
    this.#fitEdgesSvgBounds(extraPoints.length ? [...edgePoints, ...extraPoints] : edgePoints);
  }

  #snapValue(val, snapActive = this.snapToGrid) {
    return snapActive ? Math.round(val / SNAP_GRID_SIZE) * SNAP_GRID_SIZE : Math.round(val);
  }

  #syncSelectionUI() {
    if (!this.element) return;
    for (const nodeEl of this.element.querySelectorAll(".lumiel-board-node[data-node-id]")) {
      nodeEl.classList.toggle("is-selected", this.selectedNodeIds.has(nodeEl.dataset.nodeId));
    }
    const barEl = this.element.querySelector("[data-lumiel-selection-bar]");
    const countEl = this.element.querySelector("[data-lumiel-selection-count]");
    const mergeBtn = this.element.querySelector("[data-lumiel-merge-selected-btn]");
    if (barEl) barEl.hidden = this.selectedNodeIds.size === 0;
    if (countEl) countEl.textContent = String(this.selectedNodeIds.size);
    if (mergeBtn) mergeBtn.hidden = this.selectedNodeIds.size < 2;
  }

  #extractFoundryDragUuid(event) {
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
    if (data?.lumielClueId || data?.lumielVaultId) return null;
    return data?.uuid || (data?.type && data?.id ? `${data.type}.${data.id}` : null);
  }

  #extractPlainDescription(doc) {
    const rawHtml =
      doc?.system?.description?.value ||
      doc?.system?.details?.biography?.value ||
      "";
    if (!rawHtml || typeof rawHtml !== "string") return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = rawHtml;
    const text = (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
    return text.slice(0, 360);
  }

  #bindSelectAndDnD() {
    const invSelect = this.element?.querySelector("select[data-lumiel-investigation-select]");
    if (invSelect && !invSelect.dataset.lumielBound) {
      invSelect.dataset.lumielBound = "1";
      invSelect.addEventListener("change", () => {
        this.investigationId = invSelect.value || null;
        this.linkingFromNodeId = null;
        this.mergingFromNodeId = null;
        this.selectedNodeIds.clear();
        this.logAuthorFilter = "";
        this.#safeRender(false);
      });
    }

    const logAuthorSelect = this.element?.querySelector("select[data-lumiel-log-author-filter]");
    if (logAuthorSelect && !logAuthorSelect.dataset.lumielBound) {
      logAuthorSelect.dataset.lumielBound = "1";
      logAuthorSelect.addEventListener("change", () => {
        this.logAuthorFilter = logAuthorSelect.value || "";
        this.#safeRender(false);
      });
    }

    const edgeStyleSelect = this.element?.querySelector("select[data-lumiel-default-edge-style]");
    if (edgeStyleSelect && !edgeStyleSelect.dataset.lumielBound) {
      edgeStyleSelect.dataset.lumielBound = "1";
      edgeStyleSelect.addEventListener("change", () => {
        this.defaultEdgeStyle = edgeStyleSelect.value || "link";
      });
    }

    // Drag d'une carte d'indice du dossier actif vers le canvas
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

    // Drag d'une fiche du Coffre commun inter-enquêtes vers le canvas
    for (const card of this.element?.querySelectorAll(".lumiel-vault-card[data-vault-id]") ?? []) {
      if (card.dataset.lumielDragBound) continue;
      card.dataset.lumielDragBound = "1";
      card.addEventListener("dragstart", (event) => {
        const vaultId = card.dataset.vaultId;
        if (!vaultId || !event.dataTransfer) return;
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("application/x-lumiel-vault", vaultId);
        event.dataTransfer.setData("text/plain", JSON.stringify({ lumielVaultId: vaultId }));
      });
    }

    // Drop sur le canvas (indices du dossier, Coffre commun OU documents Foundry directs)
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
        let vaultId = event.dataTransfer?.getData("application/x-lumiel-vault") || "";
        if (!clueId && !vaultId) {
          try {
            const parsed = JSON.parse(event.dataTransfer?.getData("text/plain") || "{}");
            if (parsed.lumielClueId) clueId = parsed.lumielClueId;
            if (parsed.lumielVaultId) vaultId = parsed.lumielVaultId;
          } catch {
            // ignore non-JSON text drops
          }
        }

        const pt = this.#clientToStage(event.clientX, event.clientY);
        const snapActive = event.altKey ? !this.snapToGrid : this.snapToGrid;
        const x = this.#snapValue(pt.x - 125, snapActive);
        const y = this.#snapValue(pt.y - 50, snapActive);
        const isGM = Boolean(game.user?.isGM);
        const isGmMode = isGM && this.boardMode === "gm";

        if (vaultId) {
          event.preventDefault();
          await mutateInvestigation("placeVaultItemOnBoard", {
            investigationId: this.investigationId,
            vaultId,
            boardTarget: isGmMode ? "gm" : "player",
            x,
            y
          });
          return;
        }

        if (clueId) {
          event.preventDefault();
          await mutateInvestigation(isGmMode ? "addGmNode" : "addPlayerNode", {
            investigationId: this.investigationId,
            clueId,
            x,
            y
          });
          return;
        }

        // Dépôt direct d'un Objet / Acteur / Journal Foundry sur le tableau
        const uuid = this.#extractFoundryDragUuid(event);
        if (!uuid) return;
        event.preventDefault();

        try {
          const doc = await fromUuid(uuid);
          if (!doc) return;
          const category =
            doc.documentName === "Item"
              ? "evidence"
              : doc.documentName === "Actor"
                ? "npc"
                : "document";
          const res = await mutateInvestigation(isGM ? "upsertClue" : "upsertPlayerClue", {
            investigationId: this.investigationId,
            title: doc.name || "Objet d'enquête",
            category,
            body: this.#extractPlainDescription(doc),
            img: doc.img || doc.parent?.img || "",
            docUuid: doc.uuid,
            ...(isGM ? { revealed: !isGmMode } : {}),
            alsoPlaceOnBoard: true,
            boardTarget: isGmMode ? "gm" : "player",
            x,
            y
          });
          if (res?.ok) {
            ui.notifications?.info(
              game.i18n.format("LUMIEL.Notifications.FoundryDocPinned", { title: doc.name || "Document" })
            );
          }
        } catch (err) {
          console.warn(`${MODULE_ID} | Impossible de lier le document glissé (${uuid}):`, err);
        }
      });
    }

    // Drop de documents Foundry (Actor, Item, JournalEntry) sur le tiroir (Dossier ou Coffre)
    const clueZone = this.element?.querySelector("[data-lumiel-clue-dropzone]");
    if (clueZone && clueZone.dataset.canDropDoc === "1" && !clueZone.dataset.lumielDocDropBound) {
      clueZone.dataset.lumielDocDropBound = "1";
      clueZone.addEventListener("dragover", (event) => {
        const types = event.dataTransfer?.types;
        if (types?.includes("application/x-lumiel-clue") || types?.includes("application/x-lumiel-vault")) return;
        event.preventDefault();
        clueZone.classList.add("is-dragover");
      });
      clueZone.addEventListener("dragleave", () => {
        clueZone.classList.remove("is-dragover");
      });
      clueZone.addEventListener("drop", async (event) => {
        clueZone.classList.remove("is-dragover");
        if (!this.investigationId && this.leftDrawerTab !== "vault") return;
        if (
          event.dataTransfer?.getData("application/x-lumiel-clue") ||
          event.dataTransfer?.getData("application/x-lumiel-vault")
        ) {
          return;
        }

        const uuid = this.#extractFoundryDragUuid(event);
        if (!uuid) return;
        event.preventDefault();

        try {
          const doc = await fromUuid(uuid);
          if (!doc) return;
          let category = "document";
          if (doc.documentName === "Actor") category = "npc";
          else if (doc.documentName === "Item") category = "evidence";

          const img = doc.img || doc.parent?.img || "";
          const initial = {
            title: doc.name || "Document d'enquête",
            category,
            body: this.#extractPlainDescription(doc),
            img,
            docUuid: doc.uuid
          };
          if (this.leftDrawerTab === "vault") {
            await this.#openVaultItemDialog({ initial });
          } else {
            await this.#openClueDialog({ initial });
          }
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

    // Molette : fait défiler le contenu si le curseur est sur une carte déroulante, sinon zoome le canvas (Ctrl/Cmd + molette zoome toujours)
    viewportEl.addEventListener(
      "wheel",
      (event) => {
        if (!(event.ctrlKey || event.metaKey)) {
          const cardEl = event.target?.closest?.(".lumiel-board-node[data-node-id]");
          if (cardEl) {
            let cur = event.target;
            while (cur && cur !== viewportEl) {
              if (cur.scrollHeight > cur.clientHeight + 2) {
                const oy = getComputedStyle(cur).overflowY;
                if (oy === "auto" || oy === "scroll") {
                  return;
                }
              }
              if (cur === cardEl) break;
              cur = cur.parentElement;
            }
            const candidates = [
              cardEl.querySelector(".lumiel-node-body-wrap"),
              cardEl.querySelector(".lumiel-node-text")
            ];
            for (const el of candidates) {
              if (el && el.scrollHeight > el.clientHeight + 2) {
                event.preventDefault();
                el.scrollTop += event.deltaY;
                return;
              }
            }
          }
        }

        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
        const nextScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((this.viewport.scale * factor).toFixed(3))));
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

    // Clic sur une carte en mode "Relier" ou "Fusionner"
    viewportEl.addEventListener("click", async (event) => {
      if (Date.now() < this.#justDraggedUntil) return;
      if (event.target.closest("button, [data-action], .lumiel-port, [data-lumiel-resize-handle]")) return;

      if (this.mergingFromNodeId) {
        const targetNodeEl = event.target.closest(".lumiel-board-node[data-node-id]");
        if (!targetNodeEl) return;
        const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
        if (isGmMode && targetNodeEl.dataset.playerLayer === "1") {
          this.mergingFromNodeId = null;
          ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CannotMergePlayerLayerInGm"));
          this.#safeRender(false);
          return;
        }
        const toId = targetNodeEl.dataset.nodeId;
        const fromId = this.mergingFromNodeId;
        this.mergingFromNodeId = null;

        if (toId && fromId && toId !== fromId && this.investigationId) {
          await mutateInvestigation(isGmMode ? "mergeGmNodes" : "mergePlayerNodes", {
            investigationId: this.investigationId,
            nodeIds: [fromId, toId],
            keepOrder: true
          });
        } else {
          this.#safeRender(false);
        }
        return;
      }

      if (!this.linkingFromNodeId) return;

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

    // Double-clic sur la poignée bas-droite : réinitialise la taille automatique
    viewportEl.addEventListener("dblclick", async (event) => {
      const resizeHandle = event.target.closest("[data-lumiel-resize-handle]");
      if (!resizeHandle || viewportEl.dataset.canEdit !== "1" || !this.investigationId) return;
      const cardEl = resizeHandle.closest(".lumiel-board-node[data-node-id]");
      if (!cardEl || cardEl.dataset.playerLayer === "1") return;
      const nodeId = cardEl.dataset.nodeId;
      if (!nodeId) return;
      event.preventDefault();
      event.stopPropagation();
      const action = game.user?.isGM && this.boardMode === "gm" ? "resizeGmNode" : "resizePlayerNode";
      await mutateInvestigation(action, {
        investigationId: this.investigationId,
        nodeId,
        width: null,
        height: null
      });
    });

    // Interactions pointeur : redimensionnement, drag de fil, sélection multiple, drag de groupe, ou pan fond
    viewportEl.addEventListener("pointerdown", (event) => {
      const canEdit = viewportEl.dataset.canEdit === "1";

      // 0. Redimensionnement depuis la poignée bas-droite
      const resizeHandle = event.target.closest("[data-lumiel-resize-handle]");
      if (resizeHandle && event.button === 0 && canEdit) {
        const cardEl = resizeHandle.closest(".lumiel-board-node[data-node-id]");
        if (!cardEl || cardEl.dataset.playerLayer === "1") return;
        event.preventDefault();
        event.stopPropagation();
        this.#startNodeResize(cardEl, event);
        return;
      }

      // 1. Drag d'un fil depuis un port de sortie (autorisé aussi sur le calque joueurs en mode MJ)
      const outPort = event.target.closest(".lumiel-port-out");
      if (outPort && event.button === 0 && canEdit) {
        const sourceCard = outPort.closest(".lumiel-board-node[data-node-id]");
        if (!sourceCard) return;
        event.preventDefault();
        event.stopPropagation();
        this.#startWireDrag(sourceCard);
        return;
      }

      // 2. Sélection / drag d'une carte ou d'un groupe de cartes
      const nodeEl = event.target.closest(".lumiel-board-node[data-node-id]");
      if (
        nodeEl &&
        event.button === 0 &&
        canEdit &&
        !this.linkingFromNodeId &&
        !this.mergingFromNodeId &&
        !event.target.closest("button, a, input, select, textarea, .lumiel-port, [data-lumiel-resize-handle]")
      ) {
        if (nodeEl.dataset.playerLayer === "1") {
          return;
        }
        const nodeId = nodeEl.dataset.nodeId;
        event.preventDefault();
        if (event.ctrlKey || event.metaKey || event.shiftKey) {
          if (this.selectedNodeIds.has(nodeId)) {
            this.selectedNodeIds.delete(nodeId);
            this.#syncSelectionUI();
            return;
          }
          this.selectedNodeIds.add(nodeId);
          this.#syncSelectionUI();
        } else if (!this.selectedNodeIds.has(nodeId)) {
          this.selectedNodeIds = new Set([nodeId]);
          this.#syncSelectionUI();
        }
        this.#startNodeDrag(nodeEl, event);
        return;
      }

      // 3. Rectangle de sélection (Shift + glisser ou outil Sélection actif)
      const isMiddle = event.button === 1;
      const isBackground =
        event.button === 0 &&
        !event.target.closest(".lumiel-board-node, .lumiel-edge-label, .lumiel-edge-hit, button");
      if (isBackground && canEdit && (event.shiftKey || this.selectionMode)) {
        event.preventDefault();
        this.#startMarqueeSelect(event);
        return;
      }

      // 4. Pan sur fond vide ou clic molette
      if (isMiddle || isBackground) {
        event.preventDefault();
        this.#startViewportPan(event);
      }
    });

    if (!this.element.dataset.lumielKeyBound) {
      this.element.dataset.lumielKeyBound = "1";
      this.element.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        if (this.mergingFromNodeId) {
          this.mergingFromNodeId = null;
          this.#safeRender(false);
        } else if (this.linkingFromNodeId) {
          this.linkingFromNodeId = null;
          this.#safeRender(false);
        } else if (this.selectedNodeIds.size > 0 || this.selectionMode) {
          this.selectedNodeIds.clear();
          this.selectionMode = false;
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

    const x1 = this.#readNodeCoord(sourceCard, "left", "offsetLeft") + (sourceCard.offsetWidth || 250);
    const y1 = this.#readNodeCoord(sourceCard, "top", "offsetTop") + (sourceCard.offsetHeight || 130) / 2;
    const expandPreviewBounds = (x2, y2) => {
      const dx = Math.max(55, Math.abs(x2 - x1) * 0.48);
      this.#fitEdgesSvgBounds([
        ...this.#lastEdgePoints,
        { x: x1, y: y1 },
        { x: x1 + dx, y: y1 },
        { x: x2 - dx, y: y2 },
        { x: x2, y: y2 }
      ]);
    };
    const styleInfo = getEdgeStyleInfo(this.defaultEdgeStyle);
    previewEl.hidden = false;
    previewEl.style.stroke = styleInfo.color;
    previewEl.style.strokeDasharray = styleInfo.dash || "7 5";
    previewEl.setAttribute("d", this.#buildBezierPath(x1, y1, x1 + 20, y1));
    expandPreviewBounds(x1 + 20, y1);

    let hoveredCard = null;

    const onMove = (ev) => {
      const pt = this.#clientToStage(ev.clientX, ev.clientY);
      previewEl.setAttribute("d", this.#buildBezierPath(x1, y1, pt.x, pt.y));
      expandPreviewBounds(pt.x, pt.y);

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
      this.#fitEdgesSvgBounds(this.#lastEdgePoints);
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
    const stageEl = this.element?.querySelector("[data-lumiel-board-stage]");
    if (!nodeId || !this.investigationId || !stageEl) return;

    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const dragIds = this.selectedNodeIds.has(nodeId) && this.selectedNodeIds.size > 0
      ? Array.from(this.selectedNodeIds)
      : [nodeId];
    const items = [];
    for (const id of dragIds) {
      const el = stageEl.querySelector(`.lumiel-board-node[data-node-id='${id}']`);
      if (!el) continue;
      const origX = this.#readNodeCoord(el, "left", "offsetLeft");
      const origY = this.#readNodeCoord(el, "top", "offsetTop");
      items.push({ id, el, origX, origY, curX: origX, curY: origY });
    }
    if (items.length === 0) {
      this.#isInteracting = false;
      return;
    }

    const primary = items.find((i) => i.id === nodeId) ?? items[0];
    const startClientX = startEvent.clientX;
    const startClientY = startEvent.clientY;
    let moved = false;

    const onMove = (ev) => {
      const rawDx = ev.clientX - startClientX;
      const rawDy = ev.clientY - startClientY;
      if (!moved && Math.hypot(rawDx, rawDy) > 4) {
        moved = true;
        for (const item of items) item.el.classList.add("is-dragging");
      }
      if (!moved) return;

      const worldDx = rawDx / this.viewport.scale;
      const worldDy = rawDy / this.viewport.scale;
      const snapActive = ev.altKey ? !this.snapToGrid : this.snapToGrid;
      const nextPrimaryX = this.#snapValue(primary.origX + worldDx, snapActive);
      const nextPrimaryY = this.#snapValue(primary.origY + worldDy, snapActive);
      const stepX = nextPrimaryX - primary.origX;
      const stepY = nextPrimaryY - primary.origY;

      for (const item of items) {
        item.curX = Math.round(item.origX + stepX);
        item.curY = Math.round(item.origY + stepY);
        item.el.style.left = `${item.curX}px`;
        item.el.style.top = `${item.curY}px`;
      }
      this.#redrawAllEdges();
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      for (const item of items) item.el.classList.remove("is-dragging");
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
    };

    const onCancel = () => {
      if (moved) {
        for (const item of items) {
          item.el.style.left = `${item.origX}px`;
          item.el.style.top = `${item.origY}px`;
        }
        this.#redrawAllEdges();
      }
      cleanup();
      this.#flushPendingRender();
    };

    const onUp = async () => {
      const didMove = moved;
      const moves = items.map((item) => ({ id: item.id, x: item.curX, y: item.curY }));
      cleanup();
      if (didMove) {
        this.#justDraggedUntil = Date.now() + 140;
        const action = game.user?.isGM && this.boardMode === "gm" ? "moveGmNodes" : "movePlayerNodes";
        await mutateInvestigation(action, {
          investigationId: this.investigationId,
          moves
        });
      }
      this.#flushPendingRender();
    };

    this.#cleanupPointerDrag = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onCancel, { once: true });
  }

  #startNodeResize(nodeEl, startEvent) {
    const nodeId = nodeEl.dataset.nodeId;
    if (!nodeId || !this.investigationId) return;

    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const startClientX = startEvent.clientX;
    const startClientY = startEvent.clientY;
    const origW = nodeEl.offsetWidth || 252;
    const origH = nodeEl.offsetHeight || 130;
    const origStyleW = nodeEl.style.width;
    const origStyleH = nodeEl.style.height;
    const hadCustomHeight = nodeEl.classList.contains("has-custom-height");
    let resized = false;
    let curW = origW;
    let curH = origH;

    const onMove = (ev) => {
      const rawDx = ev.clientX - startClientX;
      const rawDy = ev.clientY - startClientY;
      if (!resized && Math.hypot(rawDx, rawDy) > 3) {
        resized = true;
        nodeEl.classList.add("is-resizing", "has-custom-height");
      }
      if (!resized) return;

      const worldDx = rawDx / this.viewport.scale;
      const worldDy = rawDy / this.viewport.scale;
      const snapActive = ev.altKey ? !this.snapToGrid : this.snapToGrid;
      curW = Math.max(MIN_NODE_WIDTH, this.#snapValue(origW + worldDx, snapActive));
      curH = Math.max(MIN_NODE_HEIGHT, this.#snapValue(origH + worldDy, snapActive));
      nodeEl.style.width = `${curW}px`;
      nodeEl.style.height = `${curH}px`;
      this.#redrawAllEdges();
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      nodeEl.classList.remove("is-resizing");
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
    };

    const onCancel = () => {
      if (resized) {
        nodeEl.style.width = origStyleW;
        nodeEl.style.height = origStyleH;
        nodeEl.classList.toggle("has-custom-height", hadCustomHeight);
        this.#redrawAllEdges();
      }
      cleanup();
      this.#flushPendingRender();
    };

    const onUp = async () => {
      const didResize = resized;
      cleanup();
      if (didResize) {
        this.#justDraggedUntil = Date.now() + 140;
        const action = game.user?.isGM && this.boardMode === "gm" ? "resizeGmNode" : "resizePlayerNode";
        await mutateInvestigation(action, {
          investigationId: this.investigationId,
          nodeId,
          width: curW,
          height: curH
        });
      }
      this.#flushPendingRender();
    };

    this.#cleanupPointerDrag = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onCancel, { once: true });
  }

  #startMarqueeSelect(startEvent) {
    const stageEl = this.element?.querySelector("[data-lumiel-board-stage]");
    const marqueeEl = this.element?.querySelector("[data-lumiel-marquee]");
    if (!stageEl || !marqueeEl) return;

    this.#cleanupPointerDrag?.();
    this.#isInteracting = true;

    const startClientX = startEvent.clientX;
    const startClientY = startEvent.clientY;
    const startPt = this.#clientToStage(startClientX, startClientY);
    const additive = Boolean(startEvent.ctrlKey || startEvent.metaKey || startEvent.shiftKey);
    const baseSelection = additive ? new Set(this.selectedNodeIds) : new Set();
    let moved = false;

    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) > 4) {
        moved = true;
        marqueeEl.hidden = false;
      }
      if (!moved) return;

      const curPt = this.#clientToStage(ev.clientX, ev.clientY);
      const minX = Math.min(startPt.x, curPt.x);
      const minY = Math.min(startPt.y, curPt.y);
      const maxX = Math.max(startPt.x, curPt.x);
      const maxY = Math.max(startPt.y, curPt.y);

      marqueeEl.style.left = `${minX}px`;
      marqueeEl.style.top = `${minY}px`;
      marqueeEl.style.width = `${Math.max(1, maxX - minX)}px`;
      marqueeEl.style.height = `${Math.max(1, maxY - minY)}px`;

      const nextSet = new Set(baseSelection);
      for (const el of stageEl.querySelectorAll(".lumiel-board-node[data-node-id]:not([data-player-layer='1'])")) {
        const nx = this.#readNodeCoord(el, "left", "offsetLeft");
        const ny = this.#readNodeCoord(el, "top", "offsetTop");
        const nw = el.offsetWidth || 250;
        const nh = el.offsetHeight || 130;
        const intersects = !(nx + nw < minX || nx > maxX || ny + nh < minY || ny > maxY);
        if (intersects) {
          nextSet.add(el.dataset.nodeId);
        }
      }
      this.selectedNodeIds = nextSet;
      this.#syncSelectionUI();
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      marqueeEl.hidden = true;
      marqueeEl.style.width = "0px";
      marqueeEl.style.height = "0px";
      this.#isInteracting = false;
      this.#cleanupPointerDrag = null;
    };

    const onCancel = () => {
      cleanup();
      this.#flushPendingRender();
    };

    const onUp = () => {
      const didMove = moved;
      cleanup();
      if (!didMove && !additive && this.selectedNodeIds.size > 0) {
        this.selectedNodeIds.clear();
        this.#syncSelectionUI();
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
    let moved = false;

    const onMove = (ev) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) > 4) moved = true;
      this.viewport.x = Math.round(origX + dx);
      this.viewport.y = Math.round(origY + dy);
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

    const onUp = () => {
      if (
        !moved &&
        startEvent.button === 0 &&
        !startEvent.ctrlKey &&
        !startEvent.metaKey &&
        !startEvent.shiftKey &&
        this.selectedNodeIds.size > 0
      ) {
        this.selectedNodeIds.clear();
        this.#syncSelectionUI();
      }
      cleanup();
    };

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
      style: this.defaultEdgeStyle || "link"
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

  #bindDialogFilePicker(dialog) {
    const rootEl = dialog?.element ?? dialog;
    const browseBtn = rootEl?.querySelector?.("[data-lumiel-pick-image]");
    const imgInput = rootEl?.querySelector?.("input[name='img']");
    if (!browseBtn || !imgInput || browseBtn.dataset.lumielBound) return;
    browseBtn.dataset.lumielBound = "1";
    browseBtn.addEventListener("click", () => {
      const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      if (!FP) return;
      new FP({
        type: "image",
        current: imgInput.value || "",
        callback: (path) => {
          imgInput.value = path;
        }
      }).browse();
    });
  }

  #collectLinkableFoundryDocs() {
    const isGM = Boolean(game.user?.isGM);
    const obsLevel = CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2;
    const limLevel = CONST?.DOCUMENT_OWNERSHIP_LEVELS?.LIMITED ?? 1;
    const canSee = (doc, level) =>
      isGM || (doc && typeof doc.testUserPermission === "function" && doc.testUserPermission(game.user, level));

    const myCharId = game.user?.character?.id ?? "";
    const charActors = Array.from(game.actors ?? [])
      .filter((a) => a.type === "character" && (isGM || a.isOwner || canSee(a, obsLevel)))
      .sort((a, b) => {
        if (a.id === myCharId) return -1;
        if (b.id === myCharId) return 1;
        return a.name.localeCompare(b.name, "fr");
      });

    const ownedItems = [];
    for (const actor of charActors) {
      const actorItems = Array.from(actor.items ?? [])
        .sort((a, b) => a.name.localeCompare(b.name, "fr"));
      for (const item of actorItems) {
        ownedItems.push({ uuid: item.uuid, label: `${item.name} (${actor.name})` });
      }
    }

    const worldItems = Array.from(game.items ?? [])
      .filter((i) => canSee(i, limLevel))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((i) => ({ uuid: i.uuid, label: i.name }));

    const actors = Array.from(game.actors ?? [])
      .filter((a) => canSee(a, limLevel))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((a) => ({ uuid: a.uuid, label: a.name }));

    const journals = Array.from(game.journal ?? [])
      .filter((j) => canSee(j, limLevel))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((j) => ({ uuid: j.uuid, label: j.name }));

    return { ownedItems, worldItems, actors, journals };
  }

  #buildFoundryLinkFieldHtml(currentUuid = "") {
    const esc = foundry.utils.escapeHTML;
    const { ownedItems, worldItems, actors, journals } = this.#collectLinkableFoundryDocs();
    const renderGroup = (label, list) => {
      if (!list.length) return "";
      const opts = list
        .map((d) => `<option value="${esc(d.uuid)}" ${d.uuid === currentUuid ? "selected" : ""}>${esc(d.label)}</option>`)
        .join("");
      return `<optgroup label="${esc(label)}">${opts}</optgroup>`;
    };

    return `
      <div class="form-group">
        <label>Objet / Document Foundry lié (optionnel)</label>
        <div class="lumiel-doc-linker-box">
          <select data-lumiel-doc-picker>
            <option value="">— Choisir un objet, PNJ ou journal Foundry —</option>
            ${renderGroup("Objets d'inventaire (PJ)", ownedItems)}
            ${renderGroup("Objets du monde", worldItems)}
            ${renderGroup("PNJ & Personnages", actors)}
            ${renderGroup("Journaux", journals)}
          </select>
          <div class="lumiel-doc-drop-mini" data-lumiel-dialog-doc-drop>
            <i class="fa-solid fa-hand-pointer"></i>
            <span>Ou glissez-déposez un Objet / Acteur / Journal ici</span>
          </div>
          <div class="lumiel-doc-uuid-row">
            <input type="text" name="docUuid" value="${esc(currentUuid)}" placeholder="Item.xxxx, Actor.xxx.Item.yyy ou JournalEntry.xxxx" />
            <button type="button" class="lumiel-btn lumiel-btn-sm" data-lumiel-open-dialog-doc title="Ouvrir le document lié">
              <i class="fa-solid fa-up-right-from-square"></i>
            </button>
            <button type="button" class="lumiel-btn lumiel-btn-sm lumiel-btn-danger" data-lumiel-clear-doc title="Retirer le lien">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  #bindDialogHelpers(dialog, { autoCategory = false } = {}) {
    this.#bindDialogFilePicker(dialog);
    const rootEl = dialog?.element ?? dialog;
    if (!rootEl || rootEl.dataset?.lumielDocHelpersBound) return;
    if (rootEl.dataset) rootEl.dataset.lumielDocHelpersBound = "1";

    const picker = rootEl.querySelector?.("select[data-lumiel-doc-picker]");
    const docInput = rootEl.querySelector?.("input[name='docUuid']");
    const titleInput = rootEl.querySelector?.("input[name='title']");
    const imgInput = rootEl.querySelector?.("input[name='img']");
    const bodyInput = rootEl.querySelector?.("textarea[name='body']");
    const catSelect = rootEl.querySelector?.("select[name='category']");
    const dropEl = rootEl.querySelector?.("[data-lumiel-dialog-doc-drop]");
    const openBtn = rootEl.querySelector?.("[data-lumiel-open-dialog-doc]");
    const clearBtn = rootEl.querySelector?.("[data-lumiel-clear-doc]");

    let catManuallyChanged = false;
    if (catSelect) {
      catSelect.addEventListener("change", () => {
        catManuallyChanged = true;
      });
    }

    const applyDocByUuid = async (uuid) => {
      if (!uuid || !docInput) return;
      try {
        const doc = await fromUuid(uuid);
        if (!doc) return;
        docInput.value = doc.uuid;
        if (picker) picker.value = doc.uuid;
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = doc.name || "";
        }
        if (imgInput && !imgInput.value.trim()) {
          imgInput.value = doc.img || doc.parent?.img || "";
        }
        if (bodyInput && !bodyInput.value.trim()) {
          const excerpt = this.#extractPlainDescription(doc);
          if (excerpt) bodyInput.value = excerpt;
        }
        if (autoCategory && catSelect && !catManuallyChanged) {
          if (doc.documentName === "Item") catSelect.value = "evidence";
          else if (doc.documentName === "Actor") catSelect.value = "npc";
          else if (doc.documentName === "JournalEntry") catSelect.value = "document";
        }
      } catch (err) {
        console.warn(`${MODULE_ID} | Erreur liaison document (${uuid}):`, err);
      }
    };

    if (picker) {
      picker.addEventListener("change", () => {
        if (picker.value) applyDocByUuid(picker.value);
      });
    }

    if (dropEl) {
      dropEl.addEventListener("dragover", (event) => {
        event.preventDefault();
        dropEl.classList.add("is-dragover");
      });
      dropEl.addEventListener("dragleave", () => {
        dropEl.classList.remove("is-dragover");
      });
      dropEl.addEventListener("drop", async (event) => {
        dropEl.classList.remove("is-dragover");
        const uuid = this.#extractFoundryDragUuid(event);
        if (!uuid) return;
        event.preventDefault();
        event.stopPropagation();
        await applyDocByUuid(uuid);
      });
    }

    if (openBtn && docInput) {
      openBtn.addEventListener("click", async () => {
        const uuid = docInput.value.trim();
        if (uuid) {
          await InvestigationBoardApp.#openDocumentUuid(uuid);
        }
      });
    }

    if (clearBtn && docInput) {
      clearBtn.addEventListener("click", () => {
        docInput.value = "";
        if (picker) picker.value = "";
      });
    }
  }

  static async #openDocumentUuid(uuid) {
    if (!uuid) return;
    try {
      const doc = await fromUuid(uuid);
      if (!doc) {
        ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.LinkedDocNotFound"));
        return;
      }
      const limLevel = CONST?.DOCUMENT_OWNERSHIP_LEVELS?.LIMITED ?? 1;
      if (
        !game.user?.isGM &&
        typeof doc.testUserPermission === "function" &&
        !doc.testUserPermission(game.user, limLevel)
      ) {
        ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.LinkedDocNoPermission"));
        return;
      }
      if (doc.sheet) {
        await doc.sheet.render({ force: true });
        doc.sheet.bringToFront?.();
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Ouverture document impossible (${uuid}):`, err);
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.LinkedDocNotFound"));
    }
  }

  async #openClueDialog({ existing = null, initial = {} } = {}) {
    if (!this.investigationId) return;
    const inv = getInvestigationById(this.investigationId);
    if (!inv) return;

    const isGM = Boolean(game.user?.isGM);
    const isGmMode = isGM && this.boardMode === "gm";
    const canEditBoard = Boolean(isGM || (inv.visibleToPlayers && inv.allowPlayerEdits !== false));
    if (!canEditBoard) return;
    if (!isGM && existing && !existing.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }

    const esc = foundry.utils.escapeHTML;
    const currentCat = existing?.category ?? initial.category ?? "evidence";
    const catOptions = CLUE_CATEGORIES.map(
      (c) => `<option value="${esc(c.id)}" ${c.id === currentCat ? "selected" : ""}>${esc(c.label)}</option>`
    ).join("");

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Titre de la fiche (indice, PNJ, suspect, objet…)</label>
          <input type="text" name="title" value="${esc(existing?.title ?? initial.title ?? "")}" placeholder="Ex : Fiole d'Éther calcinée / Prof. Fudgit" />
        </div>
        <div class="form-group">
          <label>Catégorie</label>
          <select name="category">${catOptions}</select>
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="body" rows="3" placeholder="Faits, témoignage, détails observés…">${esc(existing?.body ?? initial.body ?? "")}</textarea>
        </div>
        ${isGM ? `
          <div class="form-group">
            <label>Note secrète MJ (jamais visible aux joueurs)</label>
            <textarea name="gmNote" rows="2" placeholder="Interprétation réelle ou piège…">${esc(existing?.gmNote ?? "")}</textarea>
          </div>
        ` : ""}
        <div class="form-group">
          <label>Image / Portrait (optionnel)</label>
          <div class="lumiel-filepicker-row">
            <input type="text" name="img" value="${esc(existing?.img ?? initial.img ?? "")}" placeholder="icons/svg/item-bag.svg" />
            <button type="button" class="lumiel-btn lumiel-btn-sm" data-lumiel-pick-image title="Parcourir les images">
              <i class="fa-solid fa-folder-open"></i>
            </button>
          </div>
        </div>
        ${this.#buildFoundryLinkFieldHtml(existing?.docUuid ?? initial.docUuid ?? "")}
        ${isGM ? `
          <div class="form-group">
            <label class="lumiel-checkbox-label">
              <input type="checkbox" name="revealed" ${existing?.revealed ? "checked" : ""} />
              <span>Déjà dévoilé aux joueurs</span>
            </label>
          </div>
        ` : ""}
        ${!existing ? `
          <div class="form-group">
            <label class="lumiel-checkbox-label">
              <input type="checkbox" name="alsoPlaceOnBoard" ${!isGM || isGmMode ? "checked" : ""} />
              <span>${isGmMode ? "Épingler sur le Cheminement MJ (caché tant que non dévoilé)" : "Épingler directement sur le tableau"}</span>
            </label>
          </div>
        ` : ""}
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: existing ? "Modifier la fiche" : "Ajouter un indice / PNJ / suspect / objet" },
      position: { width: 540 },
      content,
      render: (event, dialog) => this.#bindDialogHelpers(dialog, { autoCategory: !existing }),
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
              ...(isGM ? { gmNote: el.gmNote?.value ?? "", revealed: Boolean(el.revealed?.checked) } : {}),
              img: el.img.value,
              docUuid: el.docUuid.value,
              alsoPlaceOnBoard: Boolean(el.alsoPlaceOnBoard?.checked)
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    const slot = !existing && result.alsoPlaceOnBoard ? this.#getViewportCenterSlot() : null;
    await mutateInvestigation(isGM ? "upsertClue" : "upsertPlayerClue", {
      investigationId: this.investigationId,
      clueId: existing?.id ?? null,
      ...(slot ? { nearX: slot.x, nearY: slot.y, boardTarget: isGmMode ? "gm" : "player" } : {}),
      ...result
    });
  }

  async #openVaultItemDialog({ existing = null, initial = {} } = {}) {
    const isGM = Boolean(game.user?.isGM);
    const inv = this.investigationId ? getInvestigationById(this.investigationId) : null;
    const canEdit = Boolean(isGM || !inv || (inv.visibleToPlayers && inv.allowPlayerEdits !== false));
    if (!canEdit) return;
    if (!isGM && existing && !existing.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }

    const esc = foundry.utils.escapeHTML;
    const currentCat = existing?.category ?? initial.category ?? "evidence";
    const catOptions = CLUE_CATEGORIES.map(
      (c) => `<option value="${esc(c.id)}" ${c.id === currentCat ? "selected" : ""}>${esc(c.label)}</option>`
    ).join("");

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Titre de la fiche (Coffre commun)</label>
          <input type="text" name="title" value="${esc(existing?.title ?? initial.title ?? "")}" placeholder="Ex : Marchand / Clé en laiton" />
        </div>
        <div class="form-group">
          <label>Catégorie</label>
          <select name="category">${catOptions}</select>
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="body" rows="3" placeholder="Faits, description, historique réutilisable sur plusieurs enquêtes…">${esc(existing?.body ?? initial.body ?? "")}</textarea>
        </div>
        ${isGM ? `
          <div class="form-group">
            <label>Note secrète MJ (jamais visible aux joueurs)</label>
            <textarea name="gmNote" rows="2" placeholder="Secrets associés à ce PNJ ou objet…">${esc(existing?.gmNote ?? "")}</textarea>
          </div>
        ` : ""}
        <div class="form-group">
          <label>Image / Portrait (optionnel)</label>
          <div class="lumiel-filepicker-row">
            <input type="text" name="img" value="${esc(existing?.img ?? initial.img ?? "")}" placeholder="icons/svg/mystery-man.svg" />
            <button type="button" class="lumiel-btn lumiel-btn-sm" data-lumiel-pick-image title="Parcourir les images">
              <i class="fa-solid fa-folder-open"></i>
            </button>
          </div>
        </div>
        ${this.#buildFoundryLinkFieldHtml(existing?.docUuid ?? initial.docUuid ?? "")}
        ${isGM ? `
          <div class="form-group">
            <label class="lumiel-checkbox-label">
              <input type="checkbox" name="revealed" ${existing?.revealed ? "checked" : ""} />
              <span>Visible aux joueurs dans le Coffre commun</span>
            </label>
          </div>
        ` : ""}
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: existing ? "Modifier la fiche du Coffre commun" : "Ajouter au Coffre commun" },
      position: { width: 540 },
      content,
      render: (event, dialog) => this.#bindDialogHelpers(dialog, { autoCategory: !existing }),
      buttons: [
        {
          action: "save",
          label: "Enregistrer",
          icon: "fa-solid fa-box-archive",
          default: true,
          callback: (ev, btn) => {
            const el = btn.form.elements;
            return {
              title: el.title.value,
              category: el.category.value,
              body: el.body.value,
              ...(isGM ? { gmNote: el.gmNote?.value ?? "", revealed: Boolean(el.revealed?.checked) } : {}),
              img: el.img.value,
              docUuid: el.docUuid.value
            };
          }
        },
        { action: "cancel", label: "Annuler", callback: () => null }
      ],
      close: () => null
    });

    if (!result) return;
    await mutateInvestigation("upsertVaultItem", {
      vaultId: existing?.id ?? null,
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
    const linkedClue = existing?.clueId ? (inv.clues?.find((c) => c.id === existing.clueId) ?? null) : null;
    const isLockedOfficial = Boolean(
      !isGmMode &&
      !isGM &&
      existing &&
      (Boolean(existing.gmConclusionId) || (Boolean(existing.clueId) && !linkedClue?.isPlayerCreated))
    );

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

      const currentCat = existing?.category ?? "evidence";
      const catOptions = CLUE_CATEGORIES.map(
        (c) => `<option value="${esc(c.id)}" ${c.id === currentCat ? "selected" : ""}>${esc(c.label)}</option>`
      ).join("");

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
        ${(nodeKind === "clue" || !existing) ? `
          <div class="form-group">
            <label>Catégorie (pour indice / PNJ / suspect / objet)</label>
            <select name="category">${catOptions}</select>
          </div>
          <div class="form-group">
            <label>Image / Portrait (optionnel)</label>
            <div class="lumiel-filepicker-row">
              <input type="text" name="img" value="${esc(existing?.img ?? "")}" placeholder="icons/svg/mystery-man.svg" />
              <button type="button" class="lumiel-btn lumiel-btn-sm" data-lumiel-pick-image title="Parcourir les images">
                <i class="fa-solid fa-folder-open"></i>
              </button>
            </div>
          </div>
        ` : ""}
        ${this.#buildFoundryLinkFieldHtml(existing?.docUuid ?? "")}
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
      position: { width: 540 },
      content,
      render: (event, dialog) => this.#bindDialogHelpers(dialog, { autoCategory: !existing }),
      buttons: [
        {
          action: "save",
          label: existing ? "Enregistrer" : "Épingler sur le tableau",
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
              category: el.category?.value,
              img: el.img?.value,
              docUuid: el.docUuid?.value,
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
      const slot = this.#getViewportCenterSlot();
      await mutateInvestigation(action, {
        investigationId: this.investigationId,
        nearX: slot.x,
        nearY: slot.y,
        ...result
      });
    }
  }

  async #openEdgeDialog(edge) {
    if (!this.investigationId || !edge) return;
    const esc = foundry.utils.escapeHTML;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const currentStyle = edge.style || "link";
    const styleCards = INVESTIGATION_EDGE_STYLES.map((st) => `
      <label class="lumiel-edge-style-choice">
        <input type="radio" name="style" value="${esc(st.id)}" ${st.id === currentStyle ? "checked" : ""} />
        <svg class="lumiel-edge-swatch" viewBox="0 0 36 12" aria-hidden="true">
          <line x1="2" y1="6" x2="34" y2="6" stroke="${esc(st.color)}" stroke-width="3"
                ${st.dash ? `stroke-dasharray="${esc(st.dash)}"` : ""}
                ${st.id === "timeline" ? `stroke-linecap="round"` : ""} />
        </svg>
        <span>${esc(st.shortLabel)}</span>
      </label>
    `).join("");

    const content = `
      <div class="lumiel-dialog-box">
        <div class="form-group">
          <label>Étiquette sur le fil (optionnel)</label>
          <input type="text" name="label" value="${esc(edge.label ?? "")}" placeholder="Ex : prouve, contredit, mène à…" maxlength="140" />
        </div>
        <div class="form-group">
          <label class="lumiel-checkbox-label">
            <input type="checkbox" name="hideEmptyBadge" ${edge.hideEmptyBadge ? "checked" : ""} />
            <span>Masquer la pastille « … » quand le fil n'a pas d'étiquette</span>
          </label>
          <p class="lumiel-muted" style="margin: 0.2rem 0 0; font-size: 0.72rem;">Vous pourrez toujours cliquer directement sur le fil pour le modifier ou le supprimer.</p>
        </div>
        <div class="form-group">
          <label>Apparence du fil (10 styles)</label>
          <div class="lumiel-edge-style-grid">${styleCards}</div>
        </div>
      </div>
    `;

    const result = await DialogV2.wait({
      window: { title: "Modifier ou supprimer la connexion" },
      position: { width: 500 },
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
            style: btn.form.querySelector("input[name='style']:checked")?.value || "link",
            hideEmptyBadge: Boolean(btn.form.elements.hideEmptyBadge?.checked)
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
        style: result.style,
        hideEmptyBadge: result.hideEmptyBadge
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
    this.mergingFromNodeId = null;
    this.selectedNodeIds.clear();
    this.#safeRender(false);
  }

  static async #onTogglePlayerOverlayInGm() {
    if (!game.user?.isGM) return;
    this.showPlayerOverlayInGm = !this.showPlayerOverlayInGm;
    if (!this.showPlayerOverlayInGm && this.linkingFromNodeId) {
      const inv = getInvestigationById(this.investigationId);
      const isPlayerSource = inv?.playerBoard?.nodes?.some((n) => n.id === this.linkingFromNodeId);
      if (isPlayerSource) {
        this.linkingFromNodeId = null;
      }
    }
    this.#safeRender(false);
  }

  static async #onToggleLeftDrawer() {
    this.showLeftDrawer = !this.showLeftDrawer;
    this.#safeRender(false);
  }

  static async #onToggleFullscreen() {
    this.isFullscreen = !this.isFullscreen;
    this.element?.classList?.toggle("is-lumiel-fullscreen", this.isFullscreen);
    this.#safeRender(false);
    requestAnimationFrame(() => this.#redrawAllEdges());
  }

  static async #onToggleRightDrawer() {
    this.showRightDrawer = !this.showRightDrawer;
    if (this.showRightDrawer && !game.user?.isGM) {
      this.rightDrawerTab = "log";
    }
    this.#safeRender(false);
  }

  static async #onSwitchRightDrawerTab(event, target) {
    if (!game.user?.isGM) return;
    const tab = target.dataset.drawerTab === "log" ? "log" : "conclusions";
    this.rightDrawerTab = tab;
    this.showRightDrawer = true;
    this.#safeRender(false);
  }

  static async #onSwitchLeftDrawerTab(event, target) {
    this.leftDrawerTab = target.dataset.leftTab === "vault" ? "vault" : "case";
    this.clueCategoryFilter = "all";
    this.#safeRender(false);
  }

  static async #onClearActivityLog() {
    if (!game.user?.isGM || !this.investigationId) return;
    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.Investigation.ConfirmClearLogTitle") },
      content: `<p>${foundry.utils.escapeHTML(game.i18n.localize("LUMIEL.Investigation.ConfirmClearLogBody"))}</p>`,
      yes: { label: "Vider", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation("clearActivityLog", {
      investigationId: this.investigationId
    });
  }

  static async #onFilterClueCategory(event, target) {
    const catId = target.dataset.categoryId || "all";
    this.clueCategoryFilter = catId;
    this.#safeRender(false);
  }

  static async #onCreateClue(event, target) {
    const category = target?.dataset?.category || "evidence";
    await this.#openClueDialog({ initial: { category } });
  }

  static async #onEditClue(event, target) {
    const clueId = target.dataset.clueId;
    const inv = getInvestigationById(this.investigationId);
    const clue = inv?.clues?.find((c) => c.id === clueId);
    if (!clue) return;
    if (!game.user?.isGM && !clue.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }
    await this.#openClueDialog({ existing: clue });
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
    if (!this.investigationId) return;
    const clueId = target.dataset.clueId;
    const inv = getInvestigationById(this.investigationId);
    const clue = inv?.clues?.find((c) => c.id === clueId);
    if (!clue) return;
    const isGM = Boolean(game.user?.isGM);
    if (!isGM && !clue.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }

    const confirmed = await DialogV2.confirm({
      window: { title: "Supprimer cette fiche ?" },
      content: `<p>Supprimer définitivement <strong>${foundry.utils.escapeHTML(clue.title)}</strong> et la retirer des tableaux ?</p>`,
      yes: { label: "Supprimer", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation(isGM ? "deleteClue" : "deletePlayerClue", {
      investigationId: this.investigationId,
      clueId
    });
  }

  static async #onPlaceClueOnBoard(event, target) {
    if (!this.investigationId) return;
    const clueId = target.dataset.clueId;
    if (!clueId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const slot = this.#getViewportCenterSlot();
    const res = await mutateInvestigation(isGmMode ? "addGmNode" : "addPlayerNode", {
      investigationId: this.investigationId,
      clueId,
      nearX: slot.x,
      nearY: slot.y
    });
    if (res?.existingNodeId) {
      ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.InvestigationClueAlreadyPlaced"));
    }
  }

  static async #onSaveClueToVault(event, target) {
    if (!this.investigationId) return;
    const clueId = target.dataset.clueId;
    if (!clueId) return;
    const res = await mutateInvestigation("saveClueToVault", {
      investigationId: this.investigationId,
      clueId
    });
    if (!res?.ok) return;
    const title = res.vaultItem?.title ?? "";
    const key = res.alreadyInVault
      ? "LUMIEL.Notifications.InvestigationAlreadyInVault"
      : "LUMIEL.Notifications.InvestigationSavedToVault";
    ui.notifications?.info(game.i18n.format(key, { title }));
  }

  static async #onCreateVaultItem(event, target) {
    const category = target?.dataset?.category || "evidence";
    await this.#openVaultItemDialog({ initial: { category } });
  }

  static async #onEditVaultItem(event, target) {
    const vaultId = target.dataset.vaultId;
    const item = getInvestigationVault().find((v) => v.id === vaultId);
    if (!item) return;
    if (!game.user?.isGM && !item.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }
    await this.#openVaultItemDialog({ existing: item });
  }

  static async #onDeleteVaultItem(event, target) {
    const vaultId = target.dataset.vaultId;
    const item = getInvestigationVault().find((v) => v.id === vaultId);
    if (!item) return;
    if (!game.user?.isGM && !item.isPlayerCreated) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationOfficialClueLocked"));
      return;
    }

    const confirmed = await DialogV2.confirm({
      window: { title: "Supprimer du Coffre commun ?" },
      content: `<p>Supprimer définitivement <strong>${foundry.utils.escapeHTML(item.title)}</strong> du Coffre commun ?</p>`,
      yes: { label: "Supprimer", icon: "fa-solid fa-trash", callback: () => true },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation("deleteVaultItem", { vaultId });
  }

  static async #onToggleVaultItemReveal(event, target) {
    if (!game.user?.isGM) return;
    const vaultId = target.dataset.vaultId;
    if (!vaultId) return;
    await mutateInvestigation("toggleVaultItemReveal", { vaultId });
  }

  static async #onPlaceVaultItemOnBoard(event, target) {
    if (!this.investigationId) return;
    const vaultId = target.dataset.vaultId;
    if (!vaultId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const slot = this.#getViewportCenterSlot();
    const res = await mutateInvestigation("placeVaultItemOnBoard", {
      investigationId: this.investigationId,
      vaultId,
      boardTarget: isGmMode ? "gm" : "player",
      nearX: slot.x,
      nearY: slot.y
    });
    if (res?.existingNodeId) {
      ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.InvestigationClueAlreadyPlaced"));
    }
  }

  static async #onToggleSelectionMode() {
    this.selectionMode = !this.selectionMode;
    if (this.selectionMode) {
      this.linkingFromNodeId = null;
      this.mergingFromNodeId = null;
    }
    this.#safeRender(false);
  }

  static async #onClearSelection() {
    this.selectedNodeIds.clear();
    this.#syncSelectionUI();
  }

  static async #onToggleSnapToGrid() {
    this.snapToGrid = !this.snapToGrid;
    this.#safeRender(false);
  }

  static async #onOpenLinkedDoc(event, target) {
    const uuid = target.dataset.docUuid;
    if (!uuid) return;
    await InvestigationBoardApp.#openDocumentUuid(uuid);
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
    this.mergingFromNodeId = null;
    this.linkingFromNodeId = this.linkingFromNodeId === nodeId ? null : nodeId;
    this.#safeRender(false);
  }

  static async #onCancelLinking() {
    this.linkingFromNodeId = null;
    this.#safeRender(false);
  }

  static async #onStartMergeFromNode(event, target) {
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    this.linkingFromNodeId = null;
    this.mergingFromNodeId = this.mergingFromNodeId === nodeId ? null : nodeId;
    this.#safeRender(false);
  }

  static async #onCancelMerging() {
    this.mergingFromNodeId = null;
    this.#safeRender(false);
  }

  static async #onMergeSelectedNodes() {
    if (!this.investigationId || this.selectedNodeIds.size < 2) return;
    const nodeIds = Array.from(this.selectedNodeIds);
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    const res = await mutateInvestigation(isGmMode ? "mergeGmNodes" : "mergePlayerNodes", {
      investigationId: this.investigationId,
      nodeIds,
      keepOrder: false
    });
    if (res?.ok && res.node?.id) {
      this.selectedNodeIds = new Set([res.node.id]);
      this.mergingFromNodeId = null;
    }
  }

  static async #onUnmergeSingleNode(event, target) {
    if (!this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    const mergedItemId = target.dataset.mergedId;
    if (!nodeId || !mergedItemId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    await mutateInvestigation(isGmMode ? "unmergeGmNode" : "unmergePlayerNode", {
      investigationId: this.investigationId,
      nodeId,
      mergedItemId
    });
  }

  static async #onUnmergeAllNodes(event, target) {
    if (!this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    const isGmMode = Boolean(game.user?.isGM && this.boardMode === "gm");
    await mutateInvestigation(isGmMode ? "unmergeGmNode" : "unmergePlayerNode", {
      investigationId: this.investigationId,
      nodeId,
      mergedItemId: null
    });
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

  static async #onRevealGmNodeToPlayers(event, target) {
    if (!game.user?.isGM || !this.investigationId) return;
    const nodeId = target.dataset.nodeId;
    if (!nodeId) return;
    const inv = getInvestigationById(this.investigationId);
    const gmNode = inv?.gmBoard?.nodes?.find((n) => n.id === nodeId && n.kind !== "conclusion");
    if (!gmNode) return;

    const confirmed = await DialogV2.confirm({
      window: { title: game.i18n.localize("LUMIEL.Investigation.ConfirmRevealCardTitle") },
      content: `<p>${foundry.utils.escapeHTML(
        game.i18n.format("LUMIEL.Investigation.ConfirmRevealCardBody", { title: gmNode.title })
      )}</p>`,
      yes: {
        label: game.i18n.localize("LUMIEL.Investigation.RevealButton"),
        icon: "fa-solid fa-eye",
        callback: () => true
      },
      no: { label: "Annuler", callback: () => false }
    });
    if (!confirmed) return;

    await mutateInvestigation("revealGmNodeToPlayers", {
      investigationId: this.investigationId,
      nodeId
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
    let moves = computeLeftToRightLayout(board);
    if (moves.length === 0) return;

    if (isGmMode && this.showPlayerOverlayInGm && (inv.playerBoard?.nodes?.length ?? 0) > 0) {
      const maxPlayerRight = Math.max(
        ...inv.playerBoard.nodes.map((n) => (n.x ?? 0) + (n.width || 252))
      );
      const offsetX = Math.max(0, Math.round((maxPlayerRight + 90 - 70) / 20) * 20);
      if (offsetX > 0) {
        moves = moves.map((mv) => ({ ...mv, x: mv.x + offsetX }));
      }
    }

    await mutateInvestigation(isGmMode ? "moveGmNodes" : "movePlayerNodes", {
      investigationId: this.investigationId,
      moves,
      reason: "autoLayout"
    });
  }

  static async #onResetViewport() {
    const viewportEl = this.element?.querySelector("[data-lumiel-board-viewport]");
    const nodeEls = Array.from(this.element?.querySelectorAll(".lumiel-board-node[data-node-id]") ?? []);
    if (!viewportEl || nodeEls.length === 0) {
      this.viewport = { x: 30, y: 20, scale: 1 };
      this.#applyViewportTransform();
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const el of nodeEls) {
      const nx = this.#readNodeCoord(el, "left", "offsetLeft");
      const ny = this.#readNodeCoord(el, "top", "offsetTop");
      const nw = el.offsetWidth || 252;
      const nh = el.offsetHeight || 130;
      if (nx < minX) minX = nx;
      if (ny < minY) minY = ny;
      if (nx + nw > maxX) maxX = nx + nw;
      if (ny + nh > maxY) maxY = ny + nh;
    }

    const rect = viewportEl.getBoundingClientRect();
    const margin = 60;
    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const availW = Math.max(100, rect.width - margin * 2);
    const availH = Math.max(100, rect.height - margin * 2);
    const scale = Math.max(
      MIN_ZOOM,
      Math.min(1, Number(Math.min(availW / contentW, availH / contentH).toFixed(3)))
    );

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    this.viewport = {
      x: Math.round(rect.width / 2 - centerX * scale),
      y: Math.round(rect.height / 2 - centerY * scale),
      scale
    };
    this.#applyViewportTransform();
  }

  static async #onZoomIn() {
    this.viewport.scale = Math.min(MAX_ZOOM, Number((this.viewport.scale + 0.12).toFixed(2)));
    this.#applyViewportTransform();
  }

  static async #onZoomOut() {
    this.viewport.scale = Math.max(MIN_ZOOM, Number((this.viewport.scale - 0.12).toFixed(2)));
    this.#applyViewportTransform();
  }
}
