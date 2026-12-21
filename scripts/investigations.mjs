import {
  MODULE_ID,
  QUERY_INVESTIGATION_MUTATION,
  INVESTIGATION_EDGE_STYLES,
  getClueCategoryInfo,
  getVerdictTypeInfo
} from "./constants.mjs";
import { SOCKET_EVENTS, emitToSocket } from "./socket.mjs";
import { showSystemAlert } from "./system-overlay.mjs";

const PLAYER_ALLOWED_ACTIONS = new Set([
  "addPlayerNode",
  "updatePlayerNode",
  "movePlayerNodes",
  "resizePlayerNode",
  "mergePlayerNodes",
  "unmergePlayerNode",
  "deletePlayerNode",
  "addPlayerEdge",
  "updatePlayerEdge",
  "deletePlayerEdge",
  "submitConclusionToGm",
  "upsertPlayerClue",
  "deletePlayerClue",
  "upsertVaultItem",
  "deleteVaultItem",
  "saveClueToVault",
  "placeVaultItemOnBoard"
]);

const VALID_NODE_KINDS = new Set(["summary", "clue", "question", "conclusion"]);
const VALID_EDGE_STYLES = new Set(INVESTIGATION_EDGE_STYLES.map((s) => s.id));
const VALID_VERDICTS = new Set(["hypothesis", "verified", "revealed", "false_lead"]);
const MAX_ACTIVITY_LOG = 150;

let mutationQueue = Promise.resolve();

function formatActivityTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getNodeKindLabel(kind) {
  switch (kind) {
    case "summary":
      return "Résumé";
    case "question":
      return "Doute / Piste";
    case "conclusion":
      return "Hypothèse";
    default:
      return "Note / Indice";
  }
}

function appendActivityLog(
  inv,
  { user = null, actionType = "edit", summary = "", icon = "fa-solid fa-pen", color = "#d97706", visibility = "all" }
) {
  if (!inv || !summary) return;
  if (!Array.isArray(inv.activityLog)) inv.activityLog = [];
  const now = new Date();
  inv.activityLog.unshift({
    id: foundry.utils.randomID(8),
    timestamp: now.getTime(),
    timeDisplay: formatActivityTime(now),
    userId: user?.id ?? game.user?.id ?? "",
    userName: user?.name ?? game.user?.name ?? "Inconnu",
    isGM: Boolean(user?.isGM),
    actionType,
    summary: String(summary).trim().slice(0, 220),
    icon,
    color,
    visibility: visibility === "gm" ? "gm" : "all"
  });
  if (inv.activityLog.length > MAX_ACTIVITY_LOG) {
    inv.activityLog = inv.activityLog.slice(0, MAX_ACTIVITY_LOG);
  }
}

function sanitizeCoord(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(num);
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
  for (let i = 0; i < 200; i += 1) {
    const colOffset = Math.floor(i / 12) * 290;
    const rowIdx = i % 12;
    const candidateX = targetX + colOffset;
    const candidateY = startY + rowIdx * stepY;
    const occupied = existing.some(
      (n) => Math.abs((n.x ?? 0) - candidateX) < 210 && Math.abs((n.y ?? 0) - candidateY) < 130
    );
    if (!occupied) {
      return {
        x: sanitizeCoord(candidateX, 120),
        y: sanitizeCoord(candidateY, 100)
      };
    }
  }
  return {
    x: sanitizeCoord(targetX + Math.floor(existing.length / 12) * 290, 120),
    y: sanitizeCoord(startY + (existing.length % 12) * 40, startY)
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
 * Retourne le Coffre commun d'indices, suspects, preuves et documents réutilisables entre enquêtes.
 * @returns {object[]}
 */
export function getInvestigationVault() {
  try {
    const raw = game.settings?.get?.(MODULE_ID, "investigationVault");
    if (!Array.isArray(raw)) return [];
    return foundry.utils.deepClone(raw);
  } catch {
    return [];
  }
}

/**
 * Retourne les éléments du Coffre commun visibles pour l'utilisateur donné
 * (les joueurs ne voient que les entrées dont `revealed === true`).
 * @param {User} [user]
 * @returns {object[]}
 */
export function getVisibleInvestigationVault(user = game.user) {
  const all = getInvestigationVault();
  if (user?.isGM) return all;
  return all.filter((item) => Boolean(item.revealed));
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
    activityLog: [],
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
  const playerBoard = investigation.playerBoard ?? { nodes: [], edges: [] };
  const gmNodeMap = new Map([
    ...(playerBoard.nodes ?? []).map((n) => [n.id, n]),
    ...(gmBoard.nodes ?? []).map((n) => [n.id, n])
  ]);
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
      for (const sub of ancestor?.mergedItems ?? []) {
        if (sub?.clueId && validClueIds.has(sub.clueId)) {
          result.add(sub.clueId);
        }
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

  const clueIdsByPlayerNodeId = new Map();
  const placedClueSet = new Set();
  const degreeByNodeId = new Map();
  const adjacency = new Map();

  for (const node of playerNodes) {
    adjacency.set(node.id, []);
    degreeByNodeId.set(node.id, 0);
    const ids = new Set();
    if (node.clueId && expectedSet.has(node.clueId)) {
      placedClueSet.add(node.clueId);
      ids.add(node.clueId);
    }
    for (const m of node.mergedItems ?? []) {
      if (m?.clueId && expectedSet.has(m.clueId)) {
        placedClueSet.add(m.clueId);
        ids.add(m.clueId);
      }
    }
    if (ids.size > 0) {
      clueIdsByPlayerNodeId.set(node.id, ids);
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
  for (const [nodeId, idSet] of clueIdsByPlayerNodeId.entries()) {
    if ((degreeByNodeId.get(nodeId) ?? 0) > 0) {
      for (const cid of idSet) connectedClueSet.add(cid);
    }
  }

  const conclusionNodes = playerNodes.filter(
    (n) => n.kind === "conclusion" || (n.mergedItems ?? []).some((m) => m?.kind === "conclusion")
  );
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
    const idSet = clueIdsByPlayerNodeId.get(nodeId);
    if (idSet) {
      for (const cid of idSet) linkedToConclusionSet.add(cid);
    }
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
        x: sanitizeCoord(x, x),
        y: sanitizeCoord(85 + idx * 175, 85)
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
    node.x = sanitizeCoord(mv.x, node.x ?? 120);
    node.y = sanitizeCoord(mv.y, node.y ?? 120);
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

function findNodeContainingClue(board, clueId) {
  if (!board?.nodes || !clueId) return null;
  return (
    board.nodes.find(
      (n) => n.clueId === clueId || (n.mergedItems ?? []).some((m) => m?.clueId === clueId)
    ) ?? null
  );
}

function snapshotNodeForMerge(src, hostX, hostY) {
  const snap = {
    id: src.id,
    kind: src.kind,
    clueId: src.clueId ?? null,
    title: src.title ?? "",
    body: src.body ?? "",
    playerNotes: src.playerNotes ?? "",
    gmNote: src.gmNote ?? "",
    category: src.category ?? "evidence",
    img: src.img ?? "",
    docUuid: src.docUuid ?? "",
    color: src.color ?? "",
    createdBy: src.createdBy ?? "",
    createdByName: src.createdByName ?? "",
    createdAt: src.createdAt ?? null,
    updatedBy: src.updatedBy ?? "",
    updatedByName: src.updatedByName ?? "",
    updatedAt: src.updatedAt ?? null,
    relX: Math.round((src.x ?? hostX) - hostX),
    relY: Math.round((src.y ?? hostY) - hostY),
    savedEdges: []
  };
  if (src.width !== undefined) snap.width = src.width;
  if (src.height !== undefined) snap.height = src.height;
  if (src.verdict !== undefined) snap.verdict = src.verdict;
  if (src.verdictBadge !== undefined) snap.verdictBadge = src.verdictBadge;
  if (src.submittedAt !== undefined) snap.submittedAt = src.submittedAt;
  if (src.submittedBy !== undefined) snap.submittedBy = src.submittedBy;
  if (src.gmConclusionId !== undefined) snap.gmConclusionId = src.gmConclusionId;
  return snap;
}

function restoreNodeFromSnapshot(item, hostNode, board) {
  const hostX = hostNode.x ?? 120;
  const hostY = hostNode.y ?? 120;
  const relX = Number(item.relX || 0);
  const relY = Number(item.relY || 0);
  let targetX = hostX + relX;
  let targetY = hostY + relY;

  const tooClose = Math.hypot(relX, relY) < 60;
  const overlapsExisting = board.nodes.some(
    (n) => Math.abs((n.x ?? 0) - targetX) < 120 && Math.abs((n.y ?? 0) - targetY) < 80
  );
  if (tooClose || overlapsExisting) {
    const slot = findFirstFreeSlot(board.nodes, hostX + (hostNode.width || 270) + 40, hostY);
    targetX = slot.x;
    targetY = slot.y;
  }

  const node = {
    id: item.id,
    kind: item.kind ?? "clue",
    clueId: item.clueId ?? null,
    title: item.title ?? "",
    body: item.body ?? "",
    playerNotes: item.playerNotes ?? "",
    gmNote: item.gmNote ?? "",
    category: item.category ?? "evidence",
    img: item.img ?? "",
    docUuid: item.docUuid ?? "",
    color: item.color ?? "",
    x: sanitizeCoord(targetX, hostX + 300),
    y: sanitizeCoord(targetY, hostY),
    createdBy: item.createdBy ?? "",
    createdByName: item.createdByName ?? "",
    createdAt: item.createdAt ?? null,
    updatedBy: item.updatedBy ?? "",
    updatedByName: item.updatedByName ?? "",
    updatedAt: item.updatedAt ?? null
  };
  if (item.width !== undefined) node.width = item.width;
  if (item.height !== undefined) node.height = item.height;
  if (item.verdict !== undefined) node.verdict = item.verdict;
  if (item.verdictBadge !== undefined) node.verdictBadge = item.verdictBadge;
  if (item.submittedAt !== undefined) node.submittedAt = item.submittedAt;
  if (item.submittedBy !== undefined) node.submittedBy = item.submittedBy;
  if (item.gmConclusionId !== undefined) node.gmConclusionId = item.gmConclusionId;
  return node;
}

function mutateAddEdge(board, { from, to, label = "", style = "link", hideEmptyBadge = false }, validNodes = board.nodes) {
  if (!from || !to || from === to) return null;
  const hasFrom = validNodes.some((n) => n.id === from);
  const hasTo = validNodes.some((n) => n.id === to);
  if (!hasFrom || !hasTo) return null;

  const duplicate = board.edges.some((e) => e.from === from && e.to === to);
  if (duplicate) return null;

  const edge = {
    id: foundry.utils.randomID(8),
    from,
    to,
    label: String(label ?? "").trim().slice(0, 140),
    style: VALID_EDGE_STYLES.has(style) ? style : "link",
    hideEmptyBadge: Boolean(hideEmptyBadge)
  };
  board.edges.push(edge);
  return edge;
}

function mutateUpdateEdge(board, { edgeId, label, style, hideEmptyBadge }) {
  const edge = board.edges.find((e) => e.id === edgeId);
  if (!edge) return null;
  if (label !== undefined) edge.label = String(label ?? "").trim().slice(0, 140);
  if (style !== undefined && VALID_EDGE_STYLES.has(style)) edge.style = style;
  if (hideEmptyBadge !== undefined) edge.hideEmptyBadge = Boolean(hideEmptyBadge);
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

function buildNodeFromPayload(data, board, actingUser, clueDoc = null, occupiedNodes = board.nodes) {
  const kind = clueDoc
    ? "clue"
    : (VALID_NODE_KINDS.has(data.kind) ? data.kind : "clue");
  const defaults = getDefaultCoordsForKind(kind);
  const slot = data.x !== undefined && data.y !== undefined
    ? {
        x: sanitizeCoord(data.x, defaults.x),
        y: sanitizeCoord(data.y, defaults.y)
      }
    : data.nearX !== undefined && data.nearY !== undefined
      ? findFirstFreeSlot(occupiedNodes, sanitizeCoord(data.nearX, defaults.x), sanitizeCoord(data.nearY, defaults.y))
      : findFirstFreeSlot(occupiedNodes, defaults.x, defaults.y);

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
    createdAt: Date.now(),
    updatedBy: "",
    updatedByName: "",
    updatedAt: null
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

  // Actions globales du Coffre commun (indépendantes d'une enquête active)
  if (action === "upsertVaultItem") {
    const vault = getInvestigationVault();
    const catInfo = getClueCategoryInfo(data.category);
    const existing = data.vaultId ? vault.find((v) => v.id === data.vaultId) : null;

    if (existing) {
      if (!isActingGM && !existing.isPlayerCreated) {
        return { ok: false, reason: "official-clue-locked" };
      }
      if (data.title !== undefined) existing.title = String(data.title).trim() || existing.title;
      if (data.body !== undefined) existing.body = String(data.body).trim();
      if (data.category !== undefined) existing.category = catInfo.id;
      if (data.img !== undefined) existing.img = String(data.img).trim();
      if (data.docUuid !== undefined) existing.docUuid = String(data.docUuid).trim();
      if (isActingGM && data.gmNote !== undefined) existing.gmNote = String(data.gmNote).trim();
      if (isActingGM && data.revealed !== undefined) existing.revealed = Boolean(data.revealed);
      existing.updatedBy = actingUser?.id ?? "";
      existing.updatedByName = actingUser?.name ?? "";
      existing.updatedAt = Date.now();
      await game.settings.set(MODULE_ID, "investigationVault", vault);
      return { ok: true, vaultItem: existing };
    }

    const vaultItem = {
      id: foundry.utils.randomID(8),
      title: String(data.title ?? "").trim() || "Nouvelle fiche",
      body: String(data.body ?? "").trim(),
      category: catInfo.id,
      img: String(data.img ?? "").trim(),
      docUuid: String(data.docUuid ?? "").trim(),
      gmNote: isActingGM ? String(data.gmNote ?? "").trim() : "",
      revealed: isActingGM ? Boolean(data.revealed) : true,
      isPlayerCreated: !isActingGM,
      createdBy: actingUser?.id ?? "",
      createdByName: actingUser?.name ?? "Inconnu",
      updatedBy: "",
      updatedByName: "",
      createdAt: Date.now()
    };
    vault.push(vaultItem);
    await game.settings.set(MODULE_ID, "investigationVault", vault);
    return { ok: true, vaultItem };
  }

  if (action === "deleteVaultItem") {
    const vault = getInvestigationVault();
    const existing = vault.find((v) => v.id === data.vaultId);
    if (!existing) return { ok: false, reason: "vault-item-not-found" };
    if (!isActingGM && !existing.isPlayerCreated) {
      return { ok: false, reason: "official-clue-locked" };
    }
    const nextVault = vault.filter((v) => v.id !== data.vaultId);
    await game.settings.set(MODULE_ID, "investigationVault", nextVault);
    return { ok: true, deletedId: data.vaultId };
  }

  if (action === "toggleVaultItemReveal") {
    if (!isActingGM) return { ok: false, error: "not-gm" };
    const vault = getInvestigationVault();
    const existing = vault.find((v) => v.id === data.vaultId);
    if (!existing) return { ok: false, reason: "vault-item-not-found" };
    existing.revealed = data.revealed !== undefined ? Boolean(data.revealed) : !existing.revealed;
    await game.settings.set(MODULE_ID, "investigationVault", vault);
    return { ok: true, vaultItem: existing };
  }

  const invIdx = list.findIndex((i) => i.id === data.investigationId);
  if (invIdx < 0) {
    return { ok: false, reason: "investigation-not-found" };
  }

  const inv = foundry.utils.deepClone(list[invIdx]);
  inv.clues = Array.isArray(inv.clues) ? inv.clues : [];
  inv.playerBoard = ensureBoardStructure(inv.playerBoard);
  inv.gmBoard = ensureBoardStructure(inv.gmBoard);
  inv.activityLog = Array.isArray(inv.activityLog) ? inv.activityLog : [];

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

    case "clearActivityLog": {
      if (!isActingGM) return { ok: false, error: "not-gm" };
      inv.activityLog = [];
      shouldSave = true;
      break;
    }

    case "saveClueToVault": {
      const clue = inv.clues.find((c) => c.id === data.clueId);
      if (!clue) return { ok: false, reason: "clue-not-found" };
      if (!isActingGM && !clue.revealed) return { ok: false, reason: "clue-hidden" };

      const vault = getInvestigationVault();
      const titleLower = String(clue.title ?? "").trim().toLowerCase();
      const match = vault.find(
        (v) =>
          (clue.vaultId && v.id === clue.vaultId) ||
          (String(v.title ?? "").trim().toLowerCase() === titleLower && v.category === clue.category)
      );

      if (match) {
        if (!clue.vaultId) {
          clue.vaultId = match.id;
          shouldSave = true;
        }
        resultExtra = { alreadyInVault: true, vaultItem: match };
        break;
      }

      const vaultItem = {
        id: foundry.utils.randomID(8),
        title: clue.title,
        body: clue.body || "",
        category: getClueCategoryInfo(clue.category).id,
        img: clue.img || "",
        docUuid: clue.docUuid || "",
        gmNote: isActingGM ? (clue.gmNote || "") : "",
        revealed: isActingGM ? Boolean(clue.revealed) : true,
        isPlayerCreated: !isActingGM || Boolean(clue.isPlayerCreated),
        createdBy: actingUser?.id ?? clue.createdBy ?? "",
        createdByName: actingUser?.name ?? clue.createdByName ?? "Inconnu",
        updatedBy: "",
        updatedByName: "",
        createdAt: Date.now()
      };
      vault.push(vaultItem);
      await game.settings.set(MODULE_ID, "investigationVault", vault);

      clue.vaultId = vaultItem.id;
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "vault_save",
        summary: `a archivé « ${clue.title} » dans le Coffre commun`,
        icon: "fa-solid fa-box-archive",
        color: "#b45309",
        visibility: isActingGM && !clue.revealed ? "gm" : "all"
      });
      resultExtra = { vaultItem, alreadyInVault: false };
      shouldSave = true;
      break;
    }

    case "placeVaultItemOnBoard": {
      const boardTarget = isActingGM && data.boardTarget === "gm" ? "gm" : "player";
      const vault = getInvestigationVault();
      const vaultItem = vault.find((v) => v.id === data.vaultId);
      if (!vaultItem) return { ok: false, reason: "vault-item-not-found" };
      if (!isActingGM && !vaultItem.revealed) return { ok: false, reason: "clue-hidden" };

      let clue = inv.clues.find(
        (c) =>
          c.vaultId === vaultItem.id ||
          (vaultItem.docUuid && c.docUuid === vaultItem.docUuid)
      ) ?? null;

      if (!clue) {
        const revealed = boardTarget === "player" ? true : Boolean(vaultItem.revealed);
        clue = {
          id: foundry.utils.randomID(8),
          vaultId: vaultItem.id,
          title: vaultItem.title,
          body: vaultItem.body || "",
          category: getClueCategoryInfo(vaultItem.category).id,
          img: vaultItem.img || "",
          docUuid: vaultItem.docUuid || "",
          gmNote: isActingGM ? (vaultItem.gmNote || "") : "",
          revealed,
          revealedAt: revealed ? Date.now() : null,
          isPlayerCreated: Boolean(vaultItem.isPlayerCreated || !isActingGM),
          createdBy: actingUser?.id ?? vaultItem.createdBy ?? "",
          createdByName: actingUser?.name ?? vaultItem.createdByName ?? "Inconnu",
          updatedBy: "",
          updatedByName: "",
          createdAt: Date.now()
        };
        inv.clues.push(clue);
        shouldSave = true;
      }

      const board = getTargetBoard(inv, boardTarget);
      const existingNode = findNodeContainingClue(board, clue.id);
      if (existingNode) {
        if (data.x !== undefined && data.y !== undefined) {
          existingNode.x = sanitizeCoord(data.x, existingNode.x);
          existingNode.y = sanitizeCoord(data.y, existingNode.y);
          shouldSave = true;
        }
        resultExtra = { existingNodeId: existingNode.id, node: existingNode, clue };
        break;
      }

      if (boardTarget === "gm") {
        const existingOnPlayer = findNodeContainingClue(inv.playerBoard, clue.id);
        if (existingOnPlayer) {
          resultExtra = {
            existingNodeId: existingOnPlayer.id,
            existingOnPlayerBoard: true,
            node: existingOnPlayer,
            clue
          };
          break;
        }
      }

      const occupiedNodes = boardTarget === "gm"
        ? [...inv.playerBoard.nodes, ...inv.gmBoard.nodes]
        : board.nodes;
      const node = buildNodeFromPayload(
        data.x !== undefined && data.y !== undefined
          ? { x: data.x, y: data.y }
          : (data.nearX !== undefined && data.nearY !== undefined ? { nearX: data.nearX, nearY: data.nearY } : {}),
        board,
        actingUser,
        clue,
        occupiedNodes
      );
      board.nodes.push(node);
      if (boardTarget === "player") {
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "vault_place",
          summary: `a épinglé « ${node.title} » depuis le Coffre commun`,
          icon: "fa-solid fa-box-archive",
          color: getClueCategoryInfo(clue.category).color,
          visibility: "all"
        });
      }
      resultExtra = { node, clue };
      shouldSave = true;
      break;
    }

    case "upsertClue":
    case "upsertPlayerClue": {
      const isPlayerAction = action === "upsertPlayerClue";
      const catInfo = getClueCategoryInfo(data.category);
      const cat = catInfo.id;
      const existing = data.clueId ? inv.clues.find((c) => c.id === data.clueId) : null;

      if (existing) {
        if (isPlayerAction && !isActingGM && !existing.isPlayerCreated) {
          return { ok: false, reason: "official-clue-locked" };
        }
        if (data.title !== undefined) existing.title = String(data.title).trim() || existing.title;
        if (data.body !== undefined) existing.body = String(data.body).trim();
        if (data.category !== undefined) existing.category = cat;
        if (data.img !== undefined) existing.img = String(data.img).trim();
        if (data.docUuid !== undefined) existing.docUuid = String(data.docUuid).trim();
        if (!isPlayerAction && data.gmNote !== undefined) existing.gmNote = String(data.gmNote).trim();
        if (!isPlayerAction && data.revealed !== undefined) {
          existing.revealed = Boolean(data.revealed);
          if (existing.revealed && !existing.revealedAt) existing.revealedAt = Date.now();
        }
        existing.updatedBy = actingUser?.id ?? "";
        existing.updatedByName = actingUser?.name ?? "";
        existing.updatedAt = Date.now();

        for (const board of [inv.playerBoard, inv.gmBoard]) {
          for (const node of board.nodes) {
            if (node.clueId === existing.id) {
              node.title = existing.title;
              node.body = existing.body;
              node.category = existing.category;
              node.img = existing.img;
              node.docUuid = existing.docUuid;
              node.updatedBy = existing.updatedBy;
              node.updatedByName = existing.updatedByName;
              node.updatedAt = existing.updatedAt;
            }
            for (const sub of node.mergedItems ?? []) {
              if (sub?.clueId === existing.id) {
                sub.title = existing.title;
                sub.body = existing.body;
                sub.category = existing.category;
                sub.img = existing.img;
                sub.docUuid = existing.docUuid;
                sub.updatedBy = existing.updatedBy;
                sub.updatedByName = existing.updatedByName;
                sub.updatedAt = existing.updatedAt;
              }
            }
          }
        }
        resultExtra.clue = existing;
        const updatedCat = getClueCategoryInfo(existing.category);
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "clue_edit",
          summary: `a modifié ${updatedCat.label} « ${existing.title} »`,
          icon: updatedCat.icon,
          color: updatedCat.color,
          visibility: existing.revealed || isPlayerAction ? "all" : "gm"
        });
      } else {
        const revealed = isPlayerAction ? true : Boolean(data.revealed);
        const clue = {
          id: foundry.utils.randomID(8),
          title: String(data.title ?? "").trim() || "Nouvel Indice",
          body: String(data.body ?? "").trim(),
          category: cat,
          img: String(data.img ?? "").trim(),
          docUuid: String(data.docUuid ?? "").trim(),
          gmNote: isPlayerAction ? "" : String(data.gmNote ?? "").trim(),
          revealed,
          revealedAt: revealed ? Date.now() : null,
          isPlayerCreated: isPlayerAction && !isActingGM,
          createdBy: actingUser?.id ?? "",
          createdByName: actingUser?.name ?? "Inconnu",
          updatedBy: "",
          updatedByName: "",
          createdAt: Date.now()
        };
        inv.clues.push(clue);
        resultExtra.clue = clue;

        const targetBoardType = isActingGM && data.boardTarget === "gm" ? "gm" : "player";
        const shouldAutoPlace = isPlayerAction
          ? data.alsoPlaceOnBoard !== false
          : (Boolean(data.alsoPlaceOnBoard) && (targetBoardType === "gm" || clue.revealed));
        if (shouldAutoPlace) {
          const placePayload =
            data.x !== undefined && data.y !== undefined
              ? { x: data.x, y: data.y }
              : data.nearX !== undefined && data.nearY !== undefined
                ? { nearX: data.nearX, nearY: data.nearY }
                : { nearX: 410, nearY: 85 };
          const targetBoard = targetBoardType === "gm" ? inv.gmBoard : inv.playerBoard;
          const occupiedNodes = targetBoardType === "gm"
            ? [...inv.playerBoard.nodes, ...inv.gmBoard.nodes]
            : targetBoard.nodes;
          targetBoard.nodes.push(
            buildNodeFromPayload(placePayload, targetBoard, actingUser, clue, occupiedNodes)
          );
        }

        appendActivityLog(inv, {
          user: actingUser,
          actionType: "clue_add",
          summary: `a ajouté ${catInfo.label} « ${clue.title} »`,
          icon: catInfo.icon,
          color: catInfo.color,
          visibility: clue.revealed ? "all" : "gm"
        });
      }
      shouldSave = true;
      break;
    }

    case "deleteClue":
    case "deletePlayerClue": {
      const clueId = data.clueId;
      const existing = inv.clues.find((c) => c.id === clueId);
      if (!existing) return { ok: false, reason: "clue-not-found" };
      if (action === "deletePlayerClue" && !isActingGM && !existing.isPlayerCreated) {
        return { ok: false, reason: "official-clue-locked" };
      }

      const deletedCat = getClueCategoryInfo(existing.category);
      inv.clues = inv.clues.filter((c) => c.id !== clueId);
      const allRemovedIds = new Set();
      for (const board of [inv.playerBoard, inv.gmBoard]) {
        const removedIds = new Set();
        for (const n of board.nodes) {
          if (n.clueId === clueId) {
            removedIds.add(n.id);
            allRemovedIds.add(n.id);
            for (const m of n.mergedItems ?? []) {
              if (m?.id) allRemovedIds.add(m.id);
            }
          }
        }
        if (removedIds.size > 0) {
          board.nodes = board.nodes.filter((n) => !removedIds.has(n.id));
          board.edges = board.edges.filter((e) => !removedIds.has(e.from) && !removedIds.has(e.to));
        }
        for (const node of board.nodes) {
          if (Array.isArray(node.mergedItems) && node.mergedItems.length > 0) {
            const nextMerged = node.mergedItems.filter((m) => {
              if (m?.clueId === clueId) {
                if (m?.id) allRemovedIds.add(m.id);
                return false;
              }
              return true;
            });
            if (nextMerged.length > 0) {
              node.mergedItems = nextMerged;
            } else {
              delete node.mergedItems;
            }
          }
        }
      }
      if (allRemovedIds.size > 0) {
        inv.gmBoard.edges = inv.gmBoard.edges.filter(
          (e) =>
            !allRemovedIds.has(e.from) &&
            !allRemovedIds.has(e.to) &&
            !allRemovedIds.has(e.mergedOrigin?.from) &&
            !allRemovedIds.has(e.mergedOrigin?.to)
        );
      }
      for (const gmNode of inv.gmBoard.nodes) {
        if (Array.isArray(gmNode.expectedClueIds)) {
          gmNode.expectedClueIds = gmNode.expectedClueIds.filter((id) => id !== clueId);
        }
      }
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "clue_delete",
        summary: `a supprimé ${deletedCat.label} « ${existing.title} »`,
        icon: "fa-solid fa-trash",
        color: "#dc2626",
        visibility: existing.revealed || action === "deletePlayerClue" ? "all" : "gm"
      });
      shouldSave = true;
      break;
    }

    case "toggleClueReveal": {
      const clue = inv.clues.find((c) => c.id === data.clueId);
      if (!clue) return { ok: false, reason: "clue-not-found" };
      const nextState = data.revealed !== undefined ? Boolean(data.revealed) : !clue.revealed;
      clue.revealed = nextState;
      const catInfo = getClueCategoryInfo(clue.category);
      if (nextState) {
        clue.revealedAt = Date.now();
        if (data.alsoPlaceOnBoard && !inv.playerBoard.nodes.some((n) => n.clueId === clue.id)) {
          const slot = findFirstFreeSlot(inv.playerBoard.nodes, 410);
          inv.playerBoard.nodes.push(
            buildNodeFromPayload({ x: slot.x, y: slot.y }, inv.playerBoard, actingUser, clue)
          );
        }
        if (inv.visibleToPlayers) {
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
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "clue_reveal",
        summary: nextState
          ? `a dévoilé ${catInfo.label} « ${clue.title} »`
          : `a masqué ${catInfo.label} « ${clue.title} »`,
        icon: nextState ? "fa-solid fa-eye" : "fa-solid fa-eye-slash",
        color: nextState ? "#059669" : "#9ca3af",
        visibility: nextState ? "all" : "gm"
      });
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
        const existingNode = findNodeContainingClue(board, clueDoc.id);
        if (existingNode) {
          if (data.x !== undefined && data.y !== undefined) {
            existingNode.x = sanitizeCoord(data.x, existingNode.x);
            existingNode.y = sanitizeCoord(data.y, existingNode.y);
            shouldSave = true;
          }
          resultExtra = { existingNodeId: existingNode.id, node: existingNode };
          break;
        }
        if (boardTarget === "gm") {
          const existingOnPlayer = findNodeContainingClue(inv.playerBoard, clueDoc.id);
          if (existingOnPlayer) {
            resultExtra = {
              existingNodeId: existingOnPlayer.id,
              existingOnPlayerBoard: true,
              node: existingOnPlayer
            };
            break;
          }
        }
      }

      const occupiedNodes = boardTarget === "gm"
        ? [...inv.playerBoard.nodes, ...inv.gmBoard.nodes]
        : board.nodes;
      const node = buildNodeFromPayload(data, board, actingUser, clueDoc, occupiedNodes);
      if (boardTarget === "gm" && node.kind === "conclusion") {
        const verdictInfo = getVerdictTypeInfo(data.verdictType);
        node.verdictType = verdictInfo.id;
        node.expectedClueIds = Array.isArray(data.expectedClueIds) ? [...data.expectedClueIds] : [];
        node.minMatchCount = Math.max(1, Number(data.minMatchCount || 2));
        node.revealedToPlayers = Boolean(data.revealedToPlayers);
        node.revealedPlayerNodeId = null;
      }

      board.nodes.push(node);
      if (boardTarget === "player") {
        const catOrKind = clueDoc
          ? getClueCategoryInfo(clueDoc.category)
          : { icon: "fa-solid fa-thumbtack", color: "#d97706" };
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "node_add",
          summary: clueDoc
            ? `a épinglé « ${node.title} » sur le tableau`
            : `a ajouté ${getNodeKindLabel(node.kind)} « ${node.title} »`,
          icon: catOrKind.icon,
          color: catOrKind.color,
          visibility: "all"
        });
      }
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

      const linkedClue = node.clueId ? inv.clues.find((c) => c.id === node.clueId) ?? null : null;
      const isLockedOfficial =
        boardTarget === "player" &&
        !isActingGM &&
        (Boolean(node.gmConclusionId) || (Boolean(node.clueId) && !linkedClue?.isPlayerCreated));

      if (isLockedOfficial) {
        if (data.playerNotes !== undefined) node.playerNotes = String(data.playerNotes ?? "").trim();
      } else {
        if (data.title !== undefined) node.title = String(data.title).trim() || node.title;
        if (data.body !== undefined) node.body = String(data.body ?? "").trim();
        if (data.playerNotes !== undefined) node.playerNotes = String(data.playerNotes ?? "").trim();
        if (data.kind !== undefined && VALID_NODE_KINDS.has(data.kind) && !node.clueId) {
          node.kind = data.kind;
        }
        if (data.category !== undefined) {
          node.category = getClueCategoryInfo(data.category).id;
        }
        if (data.img !== undefined) {
          node.img = String(data.img ?? "").trim();
        }
        if (data.docUuid !== undefined) {
          node.docUuid = String(data.docUuid ?? "").trim();
        }
        if (data.color !== undefined) node.color = String(data.color ?? "").trim();
        if (boardTarget === "gm" && node.kind === "conclusion") {
          if (data.verdictType !== undefined) node.verdictType = getVerdictTypeInfo(data.verdictType).id;
          if (Array.isArray(data.expectedClueIds)) node.expectedClueIds = [...data.expectedClueIds];
          if (data.minMatchCount !== undefined) {
            node.minMatchCount = Math.max(1, Number(data.minMatchCount || 2));
          }
        }

        if (linkedClue && (linkedClue.isPlayerCreated || isActingGM)) {
          linkedClue.title = node.title;
          linkedClue.body = node.body;
          linkedClue.category = node.category;
          linkedClue.img = node.img;
          linkedClue.docUuid = node.docUuid;
          linkedClue.updatedBy = actingUser?.id ?? "";
          linkedClue.updatedByName = actingUser?.name ?? "";
          linkedClue.updatedAt = Date.now();
          for (const otherBoard of [inv.playerBoard, inv.gmBoard]) {
            for (const otherNode of otherBoard.nodes) {
              if (otherNode.clueId === linkedClue.id && otherNode.id !== node.id) {
                otherNode.title = node.title;
                otherNode.body = node.body;
                otherNode.category = node.category;
                otherNode.img = node.img;
                otherNode.docUuid = node.docUuid;
                otherNode.updatedBy = linkedClue.updatedBy;
                otherNode.updatedByName = linkedClue.updatedByName;
                otherNode.updatedAt = linkedClue.updatedAt;
              }
            }
          }
        }
      }

      if (data.x !== undefined) node.x = sanitizeCoord(data.x, node.x);
      if (data.y !== undefined) node.y = sanitizeCoord(data.y, node.y);
      node.updatedBy = actingUser?.id ?? "";
      node.updatedByName = actingUser?.name ?? "";
      node.updatedAt = Date.now();

      if (boardTarget === "player") {
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "node_edit",
          summary: isLockedOfficial
            ? `a annoté « ${node.title} »`
            : `a modifié « ${node.title} »`,
          icon: isLockedOfficial ? "fa-solid fa-pen-fancy" : "fa-solid fa-pen",
          color: "#d97706",
          visibility: "all"
        });
      }
      resultExtra.node = node;
      shouldSave = true;
      break;
    }

    case "movePlayerNodes":
    case "moveGmNodes": {
      const board = getTargetBoard(inv, action === "moveGmNodes" ? "gm" : "player");
      shouldSave = mutateMoveNodes(board, data.moves);
      if (shouldSave && action === "movePlayerNodes" && data.reason === "autoLayout") {
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "layout",
          summary: "a réorganisé le tableau (G → D)",
          icon: "fa-solid fa-arrow-right-long",
          color: "#38bdf8",
          visibility: "all"
        });
      }
      break;
    }

    case "resizePlayerNode":
    case "resizeGmNode": {
      const board = getTargetBoard(inv, action === "resizeGmNode" ? "gm" : "player");
      const node = board.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };
      if (data.width === null) {
        delete node.width;
      } else if (data.width !== undefined) {
        const w = sanitizeCoord(data.width, null);
        if (w !== null) node.width = Math.max(200, w);
      }
      if (data.height === null) {
        delete node.height;
      } else if (data.height !== undefined) {
        const h = sanitizeCoord(data.height, null);
        if (h !== null) node.height = Math.max(110, h);
      }
      resultExtra.node = node;
      shouldSave = true;
      break;
    }

    case "mergePlayerNodes":
    case "mergeGmNodes": {
      const boardTarget = action === "mergeGmNodes" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const rawIds = Array.isArray(data.nodeIds) ? data.nodeIds : [];
      const seenIds = new Set();
      const validNodes = [];
      for (const id of rawIds) {
        if (!id || seenIds.has(id)) continue;
        const found = board.nodes.find((n) => n.id === id);
        if (found) {
          seenIds.add(id);
          validNodes.push(found);
        }
      }
      if (validNodes.length < 2) return { ok: false, reason: "need-two-nodes" };

      const orderedNodes = data.keepOrder
        ? validNodes
        : [...validNodes].sort((a, b) => (a.x ?? 0) - (b.x ?? 0) || (a.y ?? 0) - (b.y ?? 0));
      const hostNode = orderedNodes[0];
      const absorbedNodes = orderedNodes.slice(1);
      const absorbedIdSet = new Set(absorbedNodes.map((n) => n.id));

      hostNode.mergedItems = Array.isArray(hostNode.mergedItems) ? hostNode.mergedItems : [];
      const snapshotById = new Map();
      for (const existingSub of hostNode.mergedItems) {
        if (existingSub?.id) snapshotById.set(existingSub.id, existingSub);
      }

      const hostX = hostNode.x ?? 0;
      const hostY = hostNode.y ?? 0;
      for (const src of absorbedNodes) {
        const snap = snapshotNodeForMerge(src, hostX, hostY);
        hostNode.mergedItems.push(snap);
        snapshotById.set(snap.id, snap);

        for (const nested of src.mergedItems ?? []) {
          if (!nested?.id) continue;
          const nestedCopy = {
            ...foundry.utils.deepClone(nested),
            relX: Math.round(((src.x ?? 0) + (nested.relX ?? 0)) - hostX),
            relY: Math.round(((src.y ?? 0) + (nested.relY ?? 0)) - hostY),
            savedEdges: Array.isArray(nested.savedEdges) ? foundry.utils.deepClone(nested.savedEdges) : []
          };
          hostNode.mergedItems.push(nestedCopy);
          snapshotById.set(nestedCopy.id, nestedCopy);
        }
      }

      const saveEdgeOnSnapshot = (origEdge, preferredIdA, preferredIdB) => {
        const targetSnap =
          snapshotById.get(preferredIdA) ??
          snapshotById.get(preferredIdB) ??
          hostNode.mergedItems[0];
        if (!targetSnap) return;
        if (!Array.isArray(targetSnap.savedEdges)) targetSnap.savedEdges = [];
        if (!targetSnap.savedEdges.some((se) => se.id === origEdge.id)) {
          targetSnap.savedEdges.push(origEdge);
        }
      };

      const nextEdges = [];
      for (const edge of board.edges) {
        const fromAbs = absorbedIdSet.has(edge.from);
        const toAbs = absorbedIdSet.has(edge.to);
        if (!fromAbs && !toAbs) {
          nextEdges.push(edge);
          continue;
        }

        const origEdge = {
          id: edge.id,
          from: edge.mergedOrigin?.from ?? edge.from,
          to: edge.mergedOrigin?.to ?? edge.to,
          label: edge.label ?? "",
          style: edge.style ?? "link",
          hideEmptyBadge: Boolean(edge.hideEmptyBadge)
        };
        const newFrom = fromAbs ? hostNode.id : edge.from;
        const newTo = toAbs ? hostNode.id : edge.to;

        if (newFrom === newTo) {
          saveEdgeOnSnapshot(origEdge, origEdge.from, origEdge.to);
          continue;
        }

        const duplicate = nextEdges.some((ex) => ex.from === newFrom && ex.to === newTo);
        if (duplicate) {
          saveEdgeOnSnapshot(origEdge, fromAbs ? origEdge.from : origEdge.to, origEdge.to);
          continue;
        }

        edge.from = newFrom;
        edge.to = newTo;
        const origin = { ...(edge.mergedOrigin ?? {}) };
        if (fromAbs) origin.from = origEdge.from;
        if (toAbs) origin.to = origEdge.to;
        if (Object.keys(origin).length > 0) {
          edge.mergedOrigin = origin;
        }
        nextEdges.push(edge);
      }

      board.edges = nextEdges;
      board.nodes = board.nodes.filter((n) => !absorbedIdSet.has(n.id));

      if (boardTarget === "player") {
        for (const gmEdge of inv.gmBoard.edges) {
          const fromAbs = absorbedIdSet.has(gmEdge.from);
          const toAbs = absorbedIdSet.has(gmEdge.to);
          if (!fromAbs && !toAbs) continue;
          const origin = { ...(gmEdge.mergedOrigin ?? {}) };
          if (fromAbs && !origin.from) origin.from = gmEdge.from;
          if (toAbs && !origin.to) origin.to = gmEdge.to;
          if (fromAbs) gmEdge.from = hostNode.id;
          if (toAbs) gmEdge.to = hostNode.id;
          gmEdge.mergedOrigin = origin;
        }
        const summary =
          absorbedNodes.length === 1
            ? `a fusionné « ${hostNode.title} » + « ${absorbedNodes[0].title} »`
            : `a fusionné ${absorbedNodes.length} fiches dans « ${hostNode.title} »`;
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "node_merge",
          summary,
          icon: "fa-solid fa-layer-group",
          color: "#0ea5e9",
          visibility: "all"
        });
      }
      resultExtra.node = hostNode;
      shouldSave = true;
      break;
    }

    case "unmergePlayerNode":
    case "unmergeGmNode": {
      const boardTarget = action === "unmergeGmNode" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const hostNode = board.nodes.find((n) => n.id === data.nodeId);
      if (!hostNode || !Array.isArray(hostNode.mergedItems) || hostNode.mergedItems.length === 0) {
        return { ok: false, reason: "nothing-to-unmerge" };
      }

      const targetId = data.mergedItemId ?? null;
      const toRestore = targetId
        ? hostNode.mergedItems.filter((m) => m?.id === targetId)
        : [...hostNode.mergedItems];
      if (toRestore.length === 0) return { ok: false, reason: "merged-item-not-found" };

      const remaining = targetId
        ? hostNode.mergedItems.filter((m) => m?.id !== targetId)
        : [];
      if (remaining.length > 0) {
        hostNode.mergedItems = remaining;
      } else {
        delete hostNode.mergedItems;
      }

      const restoreIdSet = new Set(toRestore.map((m) => m.id));
      const remainingIds = new Set(remaining.map((m) => m.id));

      for (const item of toRestore) {
        const restored = restoreNodeFromSnapshot(item, hostNode, board);
        board.nodes.push(restored);
      }

      for (const edge of board.edges) {
        if (edge.mergedOrigin?.from && restoreIdSet.has(edge.mergedOrigin.from)) {
          edge.from = edge.mergedOrigin.from;
          delete edge.mergedOrigin.from;
        }
        if (edge.mergedOrigin?.to && restoreIdSet.has(edge.mergedOrigin.to)) {
          edge.to = edge.mergedOrigin.to;
          delete edge.mergedOrigin.to;
        }
        if (edge.mergedOrigin && Object.keys(edge.mergedOrigin).length === 0) {
          delete edge.mergedOrigin;
        }
      }
      if (boardTarget === "player") {
        for (const gmEdge of inv.gmBoard.edges) {
          if (gmEdge.mergedOrigin?.from && restoreIdSet.has(gmEdge.mergedOrigin.from)) {
            gmEdge.from = gmEdge.mergedOrigin.from;
            delete gmEdge.mergedOrigin.from;
          }
          if (gmEdge.mergedOrigin?.to && restoreIdSet.has(gmEdge.mergedOrigin.to)) {
            gmEdge.to = gmEdge.mergedOrigin.to;
            delete gmEdge.mergedOrigin.to;
          }
          if (gmEdge.mergedOrigin && Object.keys(gmEdge.mergedOrigin).length === 0) {
            delete gmEdge.mergedOrigin;
          }
        }
      }

      const nodeIdSet = new Set([
        ...board.nodes.map((n) => n.id),
        ...(boardTarget === "gm" ? inv.playerBoard.nodes.map((n) => n.id) : [])
      ]);
      const seenSavedIds = new Set();
      for (const item of toRestore) {
        for (const se of item.savedEdges ?? []) {
          if (!se?.id || seenSavedIds.has(se.id)) continue;
          seenSavedIds.add(se.id);

          const effFrom = remainingIds.has(se.from) ? hostNode.id : se.from;
          const effTo = remainingIds.has(se.to) ? hostNode.id : se.to;
          if (!nodeIdSet.has(effFrom) || !nodeIdSet.has(effTo) || effFrom === effTo) continue;
          if (board.edges.some((ex) => ex.from === effFrom && ex.to === effTo)) continue;

          const restoredEdge = {
            id: se.id,
            from: effFrom,
            to: effTo,
            label: se.label ?? "",
            style: VALID_EDGE_STYLES.has(se.style) ? se.style : "link",
            hideEmptyBadge: Boolean(se.hideEmptyBadge)
          };
          const origin = {};
          if (remainingIds.has(se.from)) origin.from = se.from;
          if (remainingIds.has(se.to)) origin.to = se.to;
          if (Object.keys(origin).length > 0) restoredEdge.mergedOrigin = origin;
          board.edges.push(restoredEdge);
        }
      }

      if (boardTarget === "player") {
        const summary =
          toRestore.length === 1
            ? `a détaché « ${toRestore[0].title} » de « ${hostNode.title} »`
            : `a défusionné « ${hostNode.title} » (${toRestore.length} fiches)`;
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "node_unmerge",
          summary,
          icon: "fa-solid fa-object-ungroup",
          color: "#38bdf8",
          visibility: "all"
        });
      }
      resultExtra.node = hostNode;
      shouldSave = true;
      break;
    }

    case "deletePlayerNode":
    case "deleteGmNode": {
      const boardTarget = action === "deleteGmNode" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const node = board.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };
      if (
        boardTarget === "player" &&
        !isActingGM &&
        (node.gmConclusionId || (node.mergedItems ?? []).some((m) => Boolean(m?.gmConclusionId)))
      ) {
        return { ok: false, reason: "locked-conclusion" };
      }
      const deletedTitle = node.title;
      const wasClue = Boolean(node.clueId);
      const removedIds = boardTarget === "player"
        ? new Set([node.id, ...(node.mergedItems ?? []).map((m) => m?.id).filter(Boolean)])
        : null;
      shouldSave = mutateDeleteNode(board, data.nodeId);
      if (shouldSave && boardTarget === "player") {
        if (removedIds && removedIds.size > 0) {
          inv.gmBoard.edges = inv.gmBoard.edges.filter(
            (e) =>
              !removedIds.has(e.from) &&
              !removedIds.has(e.to) &&
              !removedIds.has(e.mergedOrigin?.from) &&
              !removedIds.has(e.mergedOrigin?.to)
          );
        }
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "node_delete",
          summary: wasClue
            ? `a retiré « ${deletedTitle} » du tableau`
            : `a supprimé « ${deletedTitle} »`,
          icon: "fa-solid fa-xmark",
          color: "#dc2626",
          visibility: "all"
        });
      }
      break;
    }

    case "addPlayerEdge":
    case "addGmEdge": {
      const boardTarget = action === "addGmEdge" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const validNodes = boardTarget === "gm"
        ? [...inv.gmBoard.nodes, ...inv.playerBoard.nodes]
        : board.nodes;
      const edge = mutateAddEdge(board, data, validNodes);
      if (!edge) return { ok: false, reason: "invalid-edge" };
      if (boardTarget === "player") {
        const fromNode = board.nodes.find((n) => n.id === edge.from);
        const toNode = board.nodes.find((n) => n.id === edge.to);
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "edge_add",
          summary: `a relié « ${fromNode?.title || "?"} » → « ${toNode?.title || "?"} »`,
          icon: "fa-solid fa-link",
          color: "#dc2626",
          visibility: "all"
        });
      }
      resultExtra.edge = edge;
      shouldSave = true;
      break;
    }

    case "updatePlayerEdge":
    case "updateGmEdge": {
      const boardTarget = action === "updateGmEdge" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const edge = mutateUpdateEdge(board, data);
      if (!edge) return { ok: false, reason: "edge-not-found" };
      if (boardTarget === "player") {
        const fromNode = board.nodes.find((n) => n.id === edge.from);
        const toNode = board.nodes.find((n) => n.id === edge.to);
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "edge_edit",
          summary: `a modifié le lien « ${fromNode?.title || "?"} » → « ${toNode?.title || "?"} »${edge.label ? ` (${edge.label})` : ""}`,
          icon: "fa-solid fa-tag",
          color: "#d97706",
          visibility: "all"
        });
      }
      resultExtra.edge = edge;
      shouldSave = true;
      break;
    }

    case "deletePlayerEdge":
    case "deleteGmEdge": {
      const boardTarget = action === "deleteGmEdge" ? "gm" : "player";
      const board = getTargetBoard(inv, boardTarget);
      const existingEdge = board.edges.find((e) => e.id === data.edgeId);
      const fromNode = existingEdge ? board.nodes.find((n) => n.id === existingEdge.from) : null;
      const toNode = existingEdge ? board.nodes.find((n) => n.id === existingEdge.to) : null;
      shouldSave = mutateDeleteEdge(board, data.edgeId);
      if (shouldSave && boardTarget === "player" && existingEdge) {
        appendActivityLog(inv, {
          user: actingUser,
          actionType: "edge_delete",
          summary: `a coupé le lien « ${fromNode?.title || "?"} » → « ${toNode?.title || "?"} »`,
          icon: "fa-solid fa-scissors",
          color: "#dc2626",
          visibility: "all"
        });
      }
      break;
    }

    case "submitConclusionToGm": {
      const node = inv.playerBoard.nodes.find((n) => n.id === data.nodeId);
      if (!node) return { ok: false, reason: "node-not-found" };
      node.submittedAt = Date.now();
      node.submittedBy = actingUser?.name ?? "Joueur";
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "conclusion_submit",
        summary: `a soumis l'hypothèse « ${node.title} » au MJ`,
        icon: "fa-solid fa-paper-plane",
        color: "#7c3aed",
        visibility: "all"
      });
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
      const verdictText = verdict === "verified" ? "validé" : verdict === "false_lead" ? "marqué fausse piste" : "remis en hypothèse";
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "conclusion_verdict",
        summary: `a ${verdictText} « ${node.title} »`,
        icon: verdict === "verified" ? "fa-solid fa-check-double" : verdict === "false_lead" ? "fa-solid fa-triangle-exclamation" : "fa-solid fa-gavel",
        color: verdict === "verified" ? "#059669" : verdict === "false_lead" ? "#dc2626" : "#7c3aed",
        visibility: "all"
      });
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

    case "revealGmNodeToPlayers": {
      if (!isActingGM) return { ok: false, error: "not-gm" };
      const gmNodeIdx = inv.gmBoard.nodes.findIndex((n) => n.id === data.nodeId && n.kind !== "conclusion");
      if (gmNodeIdx < 0) return { ok: false, reason: "node-not-found" };

      const [gmNode] = inv.gmBoard.nodes.splice(gmNodeIdx, 1);

      const clueIdsToReveal = new Set();
      if (gmNode.clueId) clueIdsToReveal.add(gmNode.clueId);
      for (const sub of gmNode.mergedItems ?? []) {
        if (sub?.clueId) clueIdsToReveal.add(sub.clueId);
      }
      for (const clue of inv.clues) {
        if (clueIdsToReveal.has(clue.id) && !clue.revealed) {
          clue.revealed = true;
          if (!clue.revealedAt) clue.revealedAt = Date.now();
        }
      }

      let existingPlayer = inv.playerBoard.nodes.find((n) => n.id === gmNode.id) ?? null;
      if (!existingPlayer && gmNode.clueId) {
        existingPlayer = findNodeContainingClue(inv.playerBoard, gmNode.clueId);
      }

      let promotedNode = existingPlayer;
      if (existingPlayer) {
        const nextGmEdges = [];
        for (const edge of inv.gmBoard.edges) {
          const from = edge.from === gmNode.id ? existingPlayer.id : edge.from;
          const to = edge.to === gmNode.id ? existingPlayer.id : edge.to;
          if (from === to) continue;
          if (nextGmEdges.some((ex) => ex.from === from && ex.to === to)) continue;
          edge.from = from;
          edge.to = to;
          nextGmEdges.push(edge);
        }
        inv.gmBoard.edges = nextGmEdges;
      } else {
        promotedNode = foundry.utils.deepClone(gmNode);
        delete promotedNode.verdictType;
        delete promotedNode.expectedClueIds;
        delete promotedNode.minMatchCount;
        delete promotedNode.revealedToPlayers;
        delete promotedNode.revealedPlayerNodeId;
        promotedNode.updatedBy = actingUser?.id ?? "";
        promotedNode.updatedByName = actingUser?.name ?? "MJ";
        promotedNode.updatedAt = Date.now();
        inv.playerBoard.nodes.push(promotedNode);
      }

      appendActivityLog(inv, {
        user: actingUser,
        actionType: "node_reveal",
        summary: `a dévoilé « ${gmNode.title} » sur le tableau`,
        icon: "fa-solid fa-eye",
        color: "#059669",
        visibility: "all"
      });

      if (inv.visibleToPlayers) {
        broadcastInvestigationAlert({
          header: "NOUVEL ÉLÉMENT // ENQUÊTE",
          title: gmNode.title,
          subtitle: inv.title,
          detail: (gmNode.body || "").slice(0, 120),
          color: "#38bdf8",
          sound: "title",
          duration: 4500
        });
      }

      resultExtra.node = promotedNode;
      shouldSave = true;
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
        playerNode.updatedBy = actingUser?.id ?? "";
        playerNode.updatedByName = actingUser?.name ?? "MJ";
        playerNode.updatedAt = Date.now();
      } else {
        const slot = findFirstFreeSlot(
          [...inv.playerBoard.nodes, ...inv.gmBoard.nodes],
          sanitizeCoord(gmNode.x, 840),
          sanitizeCoord(gmNode.y, 100)
        );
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
          createdByName: "Officiel MJ",
          createdAt: Date.now(),
          updatedBy: "",
          updatedByName: "",
          updatedAt: null,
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

      appendActivityLog(inv, {
        user: actingUser,
        actionType: "conclusion_reveal",
        summary: `a dévoilé la conclusion « ${gmNode.title} »`,
        icon: "fa-solid fa-bullhorn",
        color: verdictInfo.color,
        visibility: "all"
      });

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
          inv.gmBoard.edges = inv.gmBoard.edges.filter(
            (e) =>
              !toRemove.has(e.from) &&
              !toRemove.has(e.to) &&
              !toRemove.has(e.mergedOrigin?.from) &&
              !toRemove.has(e.mergedOrigin?.to)
          );
        }
        for (const pNode of inv.playerBoard.nodes) {
          if (Array.isArray(pNode.mergedItems) && pNode.mergedItems.length > 0) {
            const nextMerged = pNode.mergedItems.filter((m) => m?.gmConclusionId !== gmNode.id);
            if (nextMerged.length > 0) {
              pNode.mergedItems = nextMerged;
            } else {
              delete pNode.mergedItems;
            }
          }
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
      appendActivityLog(inv, {
        user: actingUser,
        actionType: "conclusion_reveal",
        summary: `a remasqué la conclusion « ${gmNode.title} »`,
        icon: "fa-solid fa-eye-slash",
        color: "#9ca3af",
        visibility: "gm"
      });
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
