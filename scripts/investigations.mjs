import {
  MODULE_ID,
  QUERY_INVESTIGATION_MUTATION,
  getClueCategoryInfo,
  getVerdictTypeInfo
} from "./constants.mjs";
import { SOCKET_EVENTS, emitToSocket } from "./socket.mjs";
import { showSystemAlert } from "./system-overlay.mjs";

const PLAYER_ALLOWED_ACTIONS = new Set([
  "addPlayerNode",
  "updatePlayerNode",
  "movePlayerNodes",
  "deletePlayerNode",
  "addPlayerEdge",
  "updatePlayerEdge",
  "deletePlayerEdge",
  "submitConclusionToGm"
]);

const VALID_NODE_KINDS = new Set(["summary", "clue", "question", "conclusion"]);
const VALID_EDGE_STYLES = new Set(["link", "confirmed", "contradiction"]);
const VALID_VERDICTS = new Set(["hypothesis", "verified", "revealed", "false_lead"]);

let mutationQueue = Promise.resolve();

function clampCoord(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function getDefaultCoordsForKind(kind) {
  switch (kind) {
    case "summary":
      return { x: 80, y: 100 };
    case "conclusion":
      return { x: 820, y: 140 };
    case "question":
      return { x: 450, y: 260 };
    default:
      return { x: 420, y: 110 };
  }
}

function findFirstFreeSlot(nodes, targetX, startY = 85, stepY = 175) {
  const existing = Array.isArray(nodes) ? nodes : [];
  for (let i = 0; i < 30; i += 1) {
    const candidateY = startY + i * stepY;
    const occupied = existing.some(
      (n) => Math.abs((n.x ?? 0) - targetX) < 210 && Math.abs((n.y ?? 0) - candidateY) < 130
    );
    if (!occupied) {
      return {
        x: clampCoord(targetX, 20, 2500, targetX),
        y: clampCoord(candidateY, 20, 1550, candidateY)
      };
    }
  }
  return {
    x: clampCoord(targetX, 20, 2500, targetX),
    y: clampCoord(startY + existing.length * 40, 20, 1550, startY)
  };
}

function ensureBoardStructure(board) {
  if (!board || typeof board !== "object") {
    return { nodes: [], edges: [] };
  }
  if (!Array.isArray(board.nodes)) board.nodes = [];
  if (!Array.isArray(board.edges)) board.edges = [];
  return board;
}

function getTargetBoard(investigation, boardTarget = "player") {
  return boardTarget === "gm"
    ? ensureBoardStructure(investigation.gmBoard)
    : ensureBoardStructure(investigation.playerBoard);
}

/**
 * Retourne la liste complète des dossiers d'enquête sauvegardés dans le monde.
 * @returns {object[]}
 */
export function getInvestigations() {
  try {
    const raw = game.settings?.get?.(MODULE_ID, "investigations");
    if (!Array.isArray(raw)) return [];
    return foundry.utils.deepClone(raw);
  } catch {
    return [];
  }
}

/**
 * Retourne les enquêtes visibles pour l'utilisateur donné (les joueurs ne voient
 * que les dossiers dont `visibleToPlayers` vaut true).
 * @param {User} [user]
 * @returns {object[]}
 */
export function getVisibleInvestigations(user = game.user) {
  const all = getInvestigations();
  if (user?.isGM) return all;
  return all.filter((inv) => Boolean(inv.visibleToPlayers));
}

/**
 * Récupère une enquête par identifiant.
 * @param {string} id
 * @returns {object|null}
 */
export function getInvestigationById(id) {
  if (!id) return null;
  return getInvestigations().find((inv) => inv.id === id) ?? null;
}

/**
 * Construit un nouveau dossier d'enquête prêt à être sauvegardé.
 * @param {object} [options]
 * @returns {object}
 */
export function createBlankInvestigation({
  title = "",
  code = "",
  summary = "",
  gmSecretNote = "",
  visibleToPlayers = true
} = {}) {
  const now = Date.now();
  return {
    id: foundry.utils.randomID(10),
    title: String(title ?? "").trim() || "Nouvelle Enquête",
    code: String(code ?? "").trim() || `DOSSIER-${Math.floor(10 + Math.random() * 89)}`,
    summary: String(summary ?? "").trim(),
    gmSecretNote: String(gmSecretNote ?? "").trim(),
    visibleToPlayers: Boolean(visibleToPlayers),
    allowPlayerEdits: true,
    status: "active",
    clues: [],
    playerBoard: { nodes: [], edges: [] },
    gmBoard: { nodes: [], edges: [] },
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Calcule l'ensemble des identifiants d'indices attendus pour une conclusion du cheminement MJ
 * en combinant ses ancêtres sur `gmBoard` (BFS arrière jusqu'à 8 niveaux) et ses ajouts manuels.
 * @param {object} investigation
 * @param {object} gmConclusionNode
 * @returns {string[]}
 */
export function getExpectedClueIdsForGmConclusion(investigation, gmConclusionNode) {
  if (!investigation || !gmConclusionNode) return [];

  const validClueIds = new Set((investigation.clues ?? []).map((c) => c.id));
  const result = new Set();

  for (const id of gmConclusionNode.expectedClueIds ?? []) {
    if (validClueIds.has(id)) {
      result.add(id);
    }
  }

  const gmBoard = investigation.gmBoard ?? { nodes: [], edges: [] };
  const gmNodeMap = new Map((gmBoard.nodes ?? []).map((n) => [n.id, n]));
  const visited = new Set([gmConclusionNode.id]);
  const queue = [{ id: gmConclusionNode.id, depth: 0 }];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    if (depth >= 8) continue;

    for (const edge of gmBoard.edges ?? []) {
      if (edge.to !== id || visited.has(edge.from)) continue;
      visited.add(edge.from);
      const ancestor = gmNodeMap.get(edge.from);
      if (ancestor?.clueId && validClueIds.has(ancestor.clueId)) {
        result.add(ancestor.clueId);
      }
      queue.push({ id: edge.from, depth: depth + 1 });
    }
  }

  return Array.from(result);
}

/**
 * Évalue la concordance souple entre une conclusion secrète du MJ et le tableau libre des joueurs.
 * @param {object} investigation
 * @param {object} gmConclusionNode
 * @returns {object}
 */
export function computeConclusionConcordance(investigation, gmConclusionNode) {
  const expectedClueIds = getExpectedClueIdsForGmConclusion(investigation, gmConclusionNode);
  const expectedSet = new Set(expectedClueIds);

  const playerBoard = investigation?.playerBoard ?? { nodes: [], edges: [] };
  const playerNodes = playerBoard.nodes ?? [];
  const playerEdges = playerBoard.edges ?? [];

  const clueIdByPlayerNodeId = new Map();
  const placedClueSet = new Set();
  const degreeByNodeId = new Map();
  const adjacency = new Map();

  for (const node of playerNodes) {
    adjacency.set(node.id, []);
    degreeByNodeId.set(node.id, 0);
    if (node.clueId && expectedSet.has(node.clueId)) {
      placedClueSet.add(node.clueId);
      clueIdByPlayerNodeId.set(node.id, node.clueId);
    }
  }

  for (const edge of playerEdges) {
    if (!adjacency.has(edge.from) || !adjacency.has(edge.to)) continue;
    adjacency.get(edge.from).push(edge.to);
    adjacency.get(edge.to).push(edge.from);
    degreeByNodeId.set(edge.from, (degreeByNodeId.get(edge.from) ?? 0) + 1);
    degreeByNodeId.set(edge.to, (degreeByNodeId.get(edge.to) ?? 0) + 1);
  }

  const connectedClueSet = new Set();
  for (const [nodeId, clueId] of clueIdByPlayerNodeId.entries()) {
    if ((degreeByNodeId.get(nodeId) ?? 0) > 0) {
      connectedClueSet.add(clueId);
    }
  }

  const conclusionNodes = playerNodes.filter((n) => n.kind === "conclusion");
  const visitedFromConclusions = new Set();
  const queue = [];
  for (const cNode of conclusionNodes) {
    visitedFromConclusions.add(cNode.id);
    queue.push(cNode.id);
  }

  while (queue.length > 0) {
    const currentId = queue.shift();
    for (const neighborId of adjacency.get(currentId) ?? []) {
      if (visitedFromConclusions.has(neighborId)) continue;
      visitedFromConclusions.add(neighborId);
      queue.push(neighborId);
    }
  }

  const linkedToConclusionSet = new Set();
  for (const nodeId of visitedFromConclusions) {
    const clueId = clueIdByPlayerNodeId.get(nodeId);
    if (clueId) linkedToConclusionSet.add(clueId);
  }

  const placedClueIds = Array.from(placedClueSet);
  const connectedClueIds = Array.from(connectedClueSet);
  const totalExpected = expectedClueIds.length;
  const matchedCount = placedClueIds.length;
  const minMatchCount = totalExpected > 0
    ? Math.min(totalExpected, Math.max(1, Number(gmConclusionNode?.minMatchCount || 2)))
    : 0;
  const isHot =
    totalExpected > 0 &&
    placedClueIds.length >= minMatchCount &&
    connectedClueIds.length >= Math.max(1, minMatchCount - 1);

  return {
    expectedClueIds,
    placedClueIds,
    connectedClueIds,
    linkedToConclusionCount: linkedToConclusionSet.size,
    matchedCount,
    totalExpected,
    minMatchCount,
    isHot,
    isRevealed: Boolean(gmConclusionNode?.revealedToPlayers)
  };
}

/**
 * Calcule des coordonnées propres de gauche à droite pour réorganiser un tableau.
 * @param {object} board
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export function computeLeftToRightLayout(board) {
  const nodes = board?.nodes ?? [];
  const edges = board?.edges ?? [];
  if (nodes.length === 0) return [];

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const midNodesWithMidPredecessor = new Set();

  for (const edge of edges) {
    const src = nodeById.get(edge.from);
    const dst = nodeById.get(edge.to);
    if (!src || !dst) continue;
    const srcIsMid = src.kind === "clue" || src.kind === "question";
    const dstIsMid = dst.kind === "clue" || dst.kind === "question";
    if (srcIsMid && dstIsMid) {
      midNodesWithMidPredecessor.add(dst.id);
    }
  }

  const hasMidCol = midNodesWithMidPredecessor.size > 0;
  const columns = new Map([
    [0, []],
    [1, []],
    [2, []],
    [3, []]
  ]);

  const sortedNodes = [...nodes].sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  for (const node of sortedNodes) {
    let col = 1;
    if (node.kind === "summary") {
      col = 0;
    } else if (node.kind === "conclusion") {
      col = hasMidCol ? 3 : 2;
    } else if (midNodesWithMidPredecessor.has(node.id)) {
      col = 2;
    }
    columns.get(col).push(node);
  }

  const xByCol = {
    0: 70,
    1: 410,
    2: hasMidCol ? 740 : 760,
    3: 1080
  };

  const moves = [];
  for (const [col, list] of columns.entries()) {
    const x = xByCol[col] ?? 410;
    list.forEach((node, idx) => {
      moves.push({
        id: node.id,
        x: clampCoord(x, 20, 2500, x),
        y: clampCoord(85 + idx * 175, 20, 1550, 85)
      });
    });
  }

  return moves;
}

function mutateMoveNodes(board, moves) {
  if (!Array.isArray(moves) || moves.length === 0) return false;
  const nodeMap = new Map(board.nodes.map((n) => [n.id, n]));
  let changed = false;

  for (const mv of moves) {
    const node = nodeMap.get(mv?.id);
    if (!node) continue;
    node.x = clampCoord(mv.x, 20, 2500, node.x ?? 120);
    node.y = clampCoord(mv.y, 20, 1550, node.y ?? 120);
    changed = true;
  }
  return changed;
}

function mutateDeleteNode(board, nodeId) {
  const beforeLen = board.nodes.length;
  board.nodes = board.nodes.filter((n) => n.id !== nodeId);
  board.edges = board.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
  return board.nodes.length !== beforeLen;
}

function mutateAddEdge(board, { from, to, label = "", style = "link" }) {
  if (!from || !to || from === to) return null;
  const hasFrom = board.nodes.some((n) => n.id === from);
  const hasTo = board.nodes.some((n) => n.id === to);
  if (!hasFrom || !hasTo) return null;

  const duplicate = board.edges.some((e) => e.from === from && e.to === to);
  if (duplicate) return null;

  const edge = {
    id: foundry.utils.randomID(8),
    from,
    to,
    label: String(label ?? "").trim().slice(0, 60),
    style: VALID_EDGE_STYLES.has(style) ? style : "link"
  };
  board.edges.push(edge);
  return edge;
}

function mutateUpdateEdge(board, { edgeId, label, style }) {
  const edge = board.edges.find((e) => e.id === edgeId);
  if (!edge) return null;
  if (label !== undefined) edge.label = String(label ?? "").trim().slice(0, 60);
  if (style !== undefined && VALID_EDGE_STYLES.has(style)) edge.style = style;
  return edge;
}

function mutateDeleteEdge(board, edgeId) {
  const beforeLen = board.edges.length;
  board.edges = board.edges.filter((e) => e.id !== edgeId);
  return board.edges.length !== beforeLen;
}

async function postInvestigationChatCard({
  investigationTitle,
  badgeText,
  title,
  body = "",
  verdictLabel = "",
  color = "#00e5ff",
  icon = "fa-solid fa-magnifying-glass-chart"
}) {
  const esc = foundry.utils.escapeHTML;
  const content = `
    <div class="lumiel-chat-card is-sysmsg" style="--lumiel-msg-color: ${esc(color)};">
      <div class="lumiel-chat-header">
        <i class="${esc(icon)}"></i>
        <span>${esc(badgeText)} // ${esc(investigationTitle)}</span>
      </div>
      <div class="lumiel-chat-body">
        <div class="lumiel-chat-row">
          <span class="lbl">Conclusion</span>
          <span class="val highlight">${esc(title)}</span>
        </div>
        ${verdictLabel ? `
          <div class="lumiel-chat-row">
            <span class="lbl">Verdict</span>
            <span class="val">${esc(verdictLabel)}</span>
          </div>
        ` : ""}
        ${body ? `<div class="lumiel-chat-msg-body">${esc(body).replace(/\n/g, "<br>")}</div>` : ""}
      </div>
    </div>
  `;

  await ChatMessage.create(
    {
      speaker: { alias: "SYSTÈME D'ENQUÊTE // LUMIEL" },
      content
    },
    { messageMode: "public" }
  );
}

function broadcastInvestigationAlert(alert) {
  showSystemAlert(alert);
  emitToSocket(SOCKET_EVENTS.SYSTEM_ALERT, {
    targetUserIds: "all",
    alert
  });
}

function buildNodeFromPayload(data, board, actingUser, clueDoc = null) {
  const kind = clueDoc
    ? "clue"
    : (VALID_NODE_KINDS.has(data.kind) ? data.kind : "clue");
  const defaults = getDefaultCoordsForKind(kind);
  const slot = data.x !== undefined && data.y !== undefined
    ? {
        x: clampCoord(data.x, 20, 2500, defaults.x),
        y: clampCoord(data.y, 20, 1550, defaults.y)
      }
    : findFirstFreeSlot(board.nodes, defaults.x, defaults.y);

  const catInfo = getClueCategoryInfo(clueDoc?.category ?? data.category);
  const node = {
    id: foundry.utils.randomID(8),
    kind,
    clueId: clueDoc?.id ?? null,
    title: clueDoc
      ? clueDoc.title
      : (String(data.title ?? "").trim() || (kind === "summary" ? "Résumé" : kind === "conclusion" ? "Hypothèse" : "Note d'enquête")),
    body: clueDoc ? clueDoc.body : String(data.body ?? "").trim(),
    playerNotes: String(data.playerNotes ?? "").trim(),
    category: catInfo.id,
    img: clueDoc?.img || String(data.img ?? "").trim(),
    docUuid: clueDoc?.docUuid || String(data.docUuid ?? "").trim(),
    color: String(data.color ?? "").trim(),
    x: slot.x,
    y: slot.y,
    createdBy: actingUser?.id ?? game.user?.id ?? "",
    createdByName: actingUser?.name ?? game.user?.name ?? "Inconnu",
    createdAt: Date.now()
  };

  if (kind === "conclusion") {
    node.verdict = "hypothesis";
    node.verdictBadge = "";
    node.gmNote = "";
    node.submittedAt = null;
    node.submittedBy = "";
    node.gmConclusionId = null;
  }

  return node;
}

async function processInvestigationMutation({ action, data = {}, userId = null } = {}) {
  if (!game.user?.isGM) {
    return { ok: false, error: "not-gm" };
  }

  const actingUser = (userId ? game.users.get(userId) : null) ?? game.user;
  const isActingGM = Boolean(actingUser?.isGM);

  if (!isActingGM && !PLAYER_ALLOWED_ACTIONS.has(action)) {
    return { ok: false, error: "not-gm" };
  }

  const list = getInvestigations();

  if (action === "createInvestigation") {
    const inv = createBlankInvestigation(data);
    list.push(inv);
    await game.settings.set(MODULE_ID, "investigations", list);
    return { ok: true, investigation: inv };
  }

  const invIdx = list.findIndex((i) => i.id === data.investigationId);
  if (invIdx < 0) {
    return { ok: false, reason: "investigation-not-found" };
  }

  const inv = foundry.utils.deepClone(list[invIdx]);
  inv.clues = Array.isArray(inv.clues) ? inv.clues : [];
  inv.playerBoard = ensureBoardStructure(inv.playerBoard);
  inv.gmBoard = ensureBoardStructure(inv.gmBoard);

  if (!isActingGM && (!inv.visibleToPlayers || inv.allowPlayerEdits === false)) {
    return { ok: false, reason: "locked" };
  }

  let shouldSave = false;
  let resultExtra = {};

  switch (action) {
    case "updateInvestigationMeta": {
      if (data.title !== undefined) inv.title = String(data.title).trim() || inv.title;
      if (data.code !== undefined) inv.code = String(data.code).trim();
      if (data.summary !== undefined) inv.summary = String(data.summary).trim();
      if (data.gmSecretNote !== undefined) inv.gmSecretNote = String(data.gmSecretNote).trim();
      if (data.visibleToPlayers !== undefined) inv.visibleToPlayers = Boolean(data.visibleToPlayers);
      if (data.allowPlayerEdits !== undefined) inv.allowPlayerEdits = Boolean(data.allowPlayerEdits);
      if (data.status !== undefined) inv.status = String(data.status);
      shouldSave = true;
      break;
    }

    case "deleteInvestigation": {
      const next = list.filter((i) => i.id !== inv.id);
      await game.settings.set(MODULE_ID, "investigations", next);
      return { ok: true, deletedId: inv.id };
    }

    case "upsertClue": {
      const cat = getClueCategoryInfo(data.category).id;
      const existing = data.clueId ? inv.clues.find((c) => c.id === data.clueId) : null;
      if (existing) {
        if (data.title !== undefined) existing.title = String(data.title).trim() || existing.title;
        if (data.body !== undefined) existing.body = String(data.body).trim();
        if (data.category !== undefined) existing.category = cat;
        if (data.img !== undefined) existing.img = String(data.img).trim();
        if (data.docUuid !== undefined) existing.docUuid = String(data.docUuid).trim();
        if (data.gmNote !== undefined) existing.gmNote = String(data.gmNote).trim();
        if (data.revealed !== undefined) {
          existing.revealed = Boolean(data.revealed);
          if (existing.revealed && !existing.revealedAt) existing.revealedAt = Date.now();
        }

        for (const board of [inv.playerBoard, inv.gmBoard]) {
          for (const node of board.nodes) {
            if (node.clueId === existing.id) {
              node.title = existing.title;
              node.body = existing.body;
              node.category = existing.category;
              node.img = existing.img;
              node.docUuid = existing.docUuid;
            }
          }
        }
        resultExtra.clue = existing;
      } else {
        const clue = {
          id: foundry.utils.randomID(8),
          title: String(data.title ?? "").trim() || "Nouvel Indice",
          body: String(data.body ?? "").trim(),
          category: cat,
          img: String(data.img ?? "").trim(),
          docUuid: String(data.docUuid ?? "").trim(),
          gmNote: String(data.gmNote ?? "").trim(),
          revealed: Boolean(data.revealed),
          revealedAt: data.revealed ? Date.now() : null,
          createdAt: Date.now()
        };
        inv.clues.push(clue);
        resultExtra.clue = clue;

        if (clue.revealed && data.alsoPlaceOnBoard) {
          const slot = findFirstFreeSlot(inv.playerBoard.nodes, 410);
          inv.playerBoard.nodes.push(
            buildNodeFromPayload({ x: slot.x, y: slot.y }, inv.playerBoard, actingUser, clue)
          );
        }
      }
      shouldSave = true;
      break;
    }

    case "deleteClue": {
      const clueId = data.clueId;
      inv.clues = inv.clues.filter((c) => c.id !== clueId);
      for (const board of [inv.playerBoard, inv.gmBoard]) {
        const removedIds = new Set(board.nodes.filter((n) => n.clueId === clueId).map((n) => n.id));
        if (removedIds.size > 0) {
          board.nodes = board.nodes.filter((n) => !removedIds.has(n.id));
          board.edges = board.edges.filter((e) => !removedIds.has(e.from) && !removedIds.has(e.to));
        }
      }
      for (const gmNode of inv.gmBoard.nodes) {
        if (Array.isArray(gmNode.expectedClueIds)) {
          gmNode.expectedClueIds = gmNode.expectedClueIds.filter((id) => id !== clueId);
        }
      }
      shouldSave = true;
      break;
    }

    case "toggleClueReveal": {
      const clue = inv.clues.find((c) => c.id === data.clueId);
      if (!clue) return { ok: false, reason: "clue-not-found" };
      const nextState = data.revealed !== undefined ? Boolean(data.revealed) : !clue.revealed;
      clue.revealed = nextState;
      if (nextState) {
        clue.revealedAt = Date.now();
        if (data.alsoPlaceOnBoard && !inv.playerBoard.nodes.some((n) => n.clueId === clue.id)) {
          const slot = findFirstFreeSlot(inv.playerBoard.nodes, 410);
          inv.playerBoard.nodes.push(
            buildNodeFromPayload({ x: slot.x, y: slot.y }, inv.playerBoard, actingUser, clue)
          );
        }
        if (inv.visibleToPlayers) {
          const catInfo = getClueCategoryInfo(clue.category);
          broadcastInvestigationAlert({
            header: "NOUVEL INDICE // ENQUÊTE",
            title: clue.title,
            subtitle: inv.title,
            detail: catInfo.label,
            color: "#fbbf24",
            sound: "title",
            duration: 4500
          });
        }
      }
      resultExtra.clue = clue;
      shouldSave = true;
      break;
    }

    case "addPlayerNode":
    case "addGmNode": {
      const boardTarget = action === "addGmNode" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      let clueDoc = null;

      if (data.clueId) {
        clueDoc = inv.clues.find((c) => c.id === data.clueId) ?? null;
        if (!clueDoc) return { ok: false, reason: "clue-not-found" };
        if (boardTarget === "player" && !clueDoc.revealed && !isActingGM) {
          return { ok: false, reason: "clue-hidden" };
        }
        const existingNode = board.nodes.find((n) => n.clueId === clueDoc.id);
        if (existingNode) {
          if (data.x !== undefined && data.y !== undefined) {
            existingNode.x = clampCoord(data.x, 20, 2500, existingNode.x);
            existingNode.y = clampCoord(data.y, 20, 1550, existingNode.y);
            shouldSave = true;
          }
          resultExtra = { existingNodeId: existingNode.id, node: existingNode };
          break;
        }
      }

      const node = buildNodeFromPayload(data, board, actingUser, clueDoc);
      if (boardTarget === "gm" && node.kind === "conclusion") {
        const verdictInfo = getVerdictTypeInfo(data.verdictType);
        node.verdictType = verdictInfo.id;
        node.expectedClueIds = Array.isArray(data.expectedClueIds) ? [...data.expectedClueIds] : [];
        node.minMatchCount = Math.max(1, Number(data.minMatchCount || 2));
        node.revealedToPlayers = Boolean(data.revealedToPlayers);
        node.revealedPlayerNodeId = null;
      }

      board.nodes.push(node);
      resultExtra.node = node;
      shouldSave = true;
      break;
    }

    case "updatePlayerNode":
    case "updateGmNode": {
      const boardTarget = action === "updateGmNode" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const node = board.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };

      const isLockedOfficial = boardTarget === "player" && !isActingGM && (node.clueId || node.gmConclusionId);
      if (isLockedOfficial) {
        if (data.playerNotes !== undefined) node.playerNotes = String(data.playerNotes ?? "").trim();
      } else {
        if (data.title !== undefined) node.title = String(data.title).trim() || node.title;
        if (data.body !== undefined) node.body = String(data.body ?? "").trim();
        if (data.playerNotes !== undefined) node.playerNotes = String(data.playerNotes ?? "").trim();
        if (data.kind !== undefined && VALID_NODE_KINDS.has(data.kind) && !node.clueId) {
          node.kind = data.kind;
        }
        if (data.color !== undefined) node.color = String(data.color ?? "").trim();
        if (boardTarget === "gm" && node.kind === "conclusion") {
          if (data.verdictType !== undefined) node.verdictType = getVerdictTypeInfo(data.verdictType).id;
          if (Array.isArray(data.expectedClueIds)) node.expectedClueIds = [...data.expectedClueIds];
          if (data.minMatchCount !== undefined) {
            node.minMatchCount = Math.max(1, Number(data.minMatchCount || 2));
          }
        }
      }

      if (data.x !== undefined) node.x = clampCoord(data.x, 20, 2500, node.x);
      if (data.y !== undefined) node.y = clampCoord(data.y, 20, 1550, node.y);
      resultExtra.node = node;
      shouldSave = true;
      break;
    }

    case "movePlayerNodes":
    case "moveGmNodes": {
      const board = getTargetBoard(inv, action === "moveGmNodes" ? "gm" : "player");
      shouldSave = mutateMoveNodes(board, data.moves);
      break;
    }

    case "deletePlayerNode":
    case "deleteGmNode": {
      const boardTarget = action === "deleteGmNode" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const node = board.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };
      if (boardTarget === "player" && !isActingGM && node.gmConclusionId) {
        return { ok: false, reason: "locked-conclusion" };
      }
      shouldSave = mutateDeleteNode(board, data.nodeId);
      break;
    }

    case "addPlayerEdge":
    case "addGmEdge": {
      const board = getTargetBoard(inv, action === "addGmEdge" ? "gm" : "player");
      const edge = mutateAddEdge(board, data);
      if (!edge) return { ok: false, reason: "invalid-edge" };
      resultExtra.edge = edge;
      shouldSave = true;
      break;
    }

    case "updatePlayerEdge":
    case "updateGmEdge": {
      const board = getTargetBoard(inv, action === "updateGmEdge" ? "gm" : "player");
      const edge = mutateUpdateEdge(board, data);
      if (!edge) return { ok: false, reason: "edge-not-found" };
      resultExtra.edge = edge;
      shouldSave = true;
      break;
    }

    case "deletePlayerEdge":
    case "deleteGmEdge": {
      const board = getTargetBoard(inv, action === "deleteGmEdge" ? "gm" : "player");
      shouldSave = mutateDeleteEdge(board, data.edgeId);
      break;
    }

    case "submitConclusionToGm": {
      const node = inv.playerBoard.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };
      node.submittedAt = Date.now();
      node.submittedBy = actingUser?.name ?? "Joueur";
      shouldSave = true;

      const hotConclusions = (inv.gmBoard.nodes ?? [])
        .filter((n) => n.kind === "conclusion" && !n.revealedToPlayers)
        .map((n) => ({ node: n, conc: computeConclusionConcordance(inv, n) }))
        .filter((item) => item.conc.isHot);

      const subtitle = hotConclusions.length > 0
        ? `Concordance détectée : « ${hotConclusions[0].node.title} » (${hotConclusions[0].conc.matchedCount}/${hotConclusions[0].conc.totalExpected})`
        : `${inv.title} • Hypothèse de ${node.submittedBy}`;

      const alertPayload = {
        header: "HYPOTHÈSE SOUMISE // ENQUÊTE",
        title: node.title,
        subtitle,
        detail: (node.body || "").slice(0, 140),
        color: hotConclusions.length > 0 ? "#34d399" : "#a855f7",
        sound: "title",
        duration: 6000
      };
      const notifMsg = game.i18n.format("LUMIEL.Notifications.InvestigationConclusionSubmitted", {
        player: node.submittedBy,
        title: node.title
      });

      showSystemAlert(alertPayload);
      ui.notifications?.info(notifMsg);
      emitToSocket(SOCKET_EVENTS.INVESTIGATION_CONCLUSION_SUBMITTED, {
        investigationId: inv.id,
        alert: alertPayload,
        notification: notifMsg
      });
      resultExtra.node = node;
      break;
    }

    case "validatePlayerConclusion": {
      const node = inv.playerBoard.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };

      const verdict = VALID_VERDICTS.has(data.verdict) ? data.verdict : "hypothesis";
      node.verdict = verdict;
      if (data.verdictBadge !== undefined) node.verdictBadge = String(data.verdictBadge).trim();
      if (data.gmNote !== undefined) node.gmNote = String(data.gmNote).trim();
      shouldSave = true;

      if ((verdict === "verified" || verdict === "false_lead") && data.notify !== false) {
        const isTrue = verdict === "verified";
        const color = isTrue ? "#34d399" : "#fb7185";
        broadcastInvestigationAlert({
          header: isTrue ? "DÉDUCTION VALIDÉE // ENQUÊTE" : "FAUSSE PISTE // ENQUÊTE",
          title: node.title,
          subtitle: inv.title,
          detail: node.gmNote || (isTrue ? "Votre interprétation concorde !" : "Cette piste mène dans une impasse."),
          color,
          sound: isTrue ? "awakening" : "glitch",
          glitch: !isTrue,
          duration: 5200
        });
        if (data.postToChat && inv.visibleToPlayers) {
          await postInvestigationChatCard({
            investigationTitle: inv.title,
            badgeText: isTrue ? "DÉDUCTION VALIDÉE" : "FAUSSE PISTE",
            title: node.title,
            body: node.gmNote || node.body,
            verdictLabel: node.verdictBadge || (isTrue ? "Validée par l'Administrateur" : "Fausse piste"),
            color,
            icon: isTrue ? "fa-solid fa-check-double" : "fa-solid fa-triangle-exclamation"
          });
        }
      }
      resultExtra.node = node;
      break;
    }

    case "revealGmConclusion": {
      const gmNode = inv.gmBoard.nodes.find((n) => n.id === data.gmNodeId && n.kind === "conclusion");
      if (!gmNode) return { ok: false, reason: "gm-conclusion-not-found" };

      const verdictInfo = getVerdictTypeInfo(gmNode.verdictType);
      const targetVerdict = gmNode.verdictType === "false_lead" ? "false_lead" : "revealed";
      const expectedClueIds = getExpectedClueIdsForGmConclusion(inv, gmNode);
      gmNode.revealedToPlayers = true;

      let playerNode = data.targetPlayerNodeId
        ? inv.playerBoard.nodes.find((n) => n.id === data.targetPlayerNodeId) ?? null
        : inv.playerBoard.nodes.find((n) => n.gmConclusionId === gmNode.id) ?? null;

      if (playerNode) {
        const oldPlayerText = [playerNode.title, playerNode.body]
          .filter(Boolean)
          .join(" — ")
          .trim();
        if (
          oldPlayerText &&
          playerNode.gmConclusionId !== gmNode.id &&
          !String(playerNode.playerNotes || "").includes("Hypothèse des joueurs :")
        ) {
          const prefix = `Hypothèse des joueurs : ${oldPlayerText}`;
          playerNode.playerNotes = playerNode.playerNotes
            ? `${prefix}\n\n${playerNode.playerNotes}`
            : prefix;
        }
        playerNode.kind = "conclusion";
        playerNode.title = gmNode.title;
        playerNode.body = gmNode.body;
        playerNode.verdict = targetVerdict;
        playerNode.verdictBadge = verdictInfo.label;
        playerNode.gmConclusionId = gmNode.id;
        playerNode.color = verdictInfo.color;
      } else {
        const slot = findFirstFreeSlot(inv.playerBoard.nodes, 840, 100);
        playerNode = {
          id: foundry.utils.randomID(8),
          kind: "conclusion",
          clueId: null,
          title: gmNode.title,
          body: gmNode.body,
          playerNotes: "",
          category: "evidence",
          img: gmNode.img || "",
          docUuid: gmNode.docUuid || "",
          color: verdictInfo.color,
          x: slot.x,
          y: slot.y,
          createdBy: actingUser?.id ?? game.user?.id ?? "",
          createdByName: "SYSTÈME // MJ",
          createdAt: Date.now(),
          verdict: targetVerdict,
          verdictBadge: verdictInfo.label,
          gmNote: "",
          submittedAt: null,
          submittedBy: "",
          gmConclusionId: gmNode.id
        };
        inv.playerBoard.nodes.push(playerNode);
      }

      gmNode.revealedPlayerNodeId = playerNode.id;

      // Relie automatiquement sur le tableau joueurs les indices attendus déjà posés
      const expectedSet = new Set(expectedClueIds);
      for (const pNode of inv.playerBoard.nodes) {
        if (!pNode.clueId || !expectedSet.has(pNode.clueId) || pNode.id === playerNode.id) continue;
        const alreadyLinked = inv.playerBoard.edges.some(
          (e) => e.from === pNode.id && e.to === playerNode.id
        );
        if (!alreadyLinked) {
          inv.playerBoard.edges.push({
            id: foundry.utils.randomID(8),
            from: pNode.id,
            to: playerNode.id,
            label: "",
            style: gmNode.verdictType === "false_lead" ? "contradiction" : "confirmed"
          });
        }
      }

      if (inv.visibleToPlayers) {
        const isFalseLead = gmNode.verdictType === "false_lead";
        broadcastInvestigationAlert({
          header: "CONCLUSION DÉVOILÉE // ENQUÊTE",
          title: gmNode.title,
          subtitle: `${inv.title} • ${verdictInfo.label}`,
          detail: (gmNode.body || "").slice(0, 140),
          color: verdictInfo.color,
          sound: isFalseLead ? "glitch" : "awakening",
          glitch: isFalseLead,
          duration: 6000
        });

        if (data.postToChat !== false) {
          await postInvestigationChatCard({
            investigationTitle: inv.title,
            badgeText: "CONCLUSION DÉVOILÉE",
            title: gmNode.title,
            body: gmNode.body,
            verdictLabel: verdictInfo.label,
            color: verdictInfo.color,
            icon: verdictInfo.icon
          });
        }
      }

      resultExtra.node = playerNode;
      shouldSave = true;
      break;
    }

    case "unrevealGmConclusion": {
      const gmNode = inv.gmBoard.nodes.find((n) => n.id === data.gmNodeId);
      if (!gmNode) return { ok: false, reason: "gm-conclusion-not-found" };
      gmNode.revealedToPlayers = false;

      const removeFromPlayerBoard = data.removeFromPlayerBoard !== false;
      if (removeFromPlayerBoard) {
        const toRemove = new Set(
          inv.playerBoard.nodes.filter((n) => n.gmConclusionId === gmNode.id).map((n) => n.id)
        );
        if (toRemove.size > 0) {
          inv.playerBoard.nodes = inv.playerBoard.nodes.filter((n) => !toRemove.has(n.id));
          inv.playerBoard.edges = inv.playerBoard.edges.filter(
            (e) => !toRemove.has(e.from) && !toRemove.has(e.to)
          );
        }
      } else {
        for (const pNode of inv.playerBoard.nodes) {
          if (pNode.gmConclusionId === gmNode.id) {
            pNode.gmConclusionId = null;
            pNode.verdict = "hypothesis";
            pNode.verdictBadge = "";
          }
        }
      }
      gmNode.revealedPlayerNodeId = null;
      shouldSave = true;
      break;
    }

    default:
      return { ok: false, reason: "unknown-action" };
  }

  if (shouldSave) {
    inv.updatedAt = Date.now();
    list[invIdx] = inv;
    await game.settings.set(MODULE_ID, "investigations", list);
  }

  return { ok: true, investigation: inv, ...resultExtra };
}

function enqueueInvestigationMutation(payload) {
  const run = mutationQueue.then(() => processInvestigationMutation(payload));
  mutationQueue = run.catch(() => {});
  return run;
}

/**
 * Enregistre la query côté MJ permettant aux joueurs de modifier le tableau partagé atomiquement.
 */
export function registerInvestigationQueries() {
  CONFIG.queries[QUERY_INVESTIGATION_MUTATION] = async (payload) => {
    return enqueueInvestigationMutation(payload);
  };
}

/**
 * Exécute une mutation sur une enquête (localement si MJ, via CONFIG.queries si joueur).
 * @param {string} action
 * @param {object} [data]
 * @returns {Promise<object>}
 */
export async function mutateInvestigation(action, data = {}) {
  if (game.user?.isGM) {
    return enqueueInvestigationMutation({ action, data, userId: game.user.id });
  }

  if (!PLAYER_ALLOWED_ACTIONS.has(action)) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
    return { ok: false, reason: "gm-only" };
  }

  const activeGM = game.users?.activeGM ?? game.users?.find((u) => u.isGM && u.active);
  if (!activeGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return { ok: false, reason: "no-gm" };
  }

  try {
    return await activeGM.query(
      QUERY_INVESTIGATION_MUTATION,
      { action, data, userId: game.user.id },
      { timeout: 15000 }
    );
  } catch (err) {
    console.error(`${MODULE_ID} | Erreur mutation enquête (${action}):`, err);
    ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return { ok: false, reason: "query-error", error: err?.message };
  }
}

/**
 * Rend le dossier visible si besoin et projette la Carte Mentale sur l'écran des joueurs connectés.
 * @param {string} investigationId
 * @returns {Promise<number>}
 */
export async function pushInvestigationToAllPlayers(investigationId) {
  if (!game.user?.isGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
    return 0;
  }

  const inv = getInvestigationById(investigationId);
  if (!inv) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.InvestigationNotFound"));
    return 0;
  }

  if (!inv.visibleToPlayers) {
    await mutateInvestigation("updateInvestigationMeta", {
      investigationId,
      visibleToPlayers: true
    });
  }

  const onlinePlayers = game.users.filter((u) => !u.isGM && u.active);
  if (onlinePlayers.length === 0) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.SystemMessageNoOnlinePlayers"));
    return 0;
  }

  emitToSocket(SOCKET_EVENTS.OPEN_INVESTIGATION, { investigationId });

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.InvestigationPushedToAll", {
      title: inv.title,
      count: onlinePlayers.length
    })
  );
  return onlinePlayers.length;
}
