import {
  MODULE_ID,
  QUERY_CLAIM_CUSTOM_QUIZ_OUTCOME,
  getSystemMessageStyle
} from "./constants.mjs";
import {
  SOCKET_EVENTS,
  emitToSocket,
  grantActorTitle
} from "./socket.mjs";

const OUTCOME_COLOR_PALETTE = [
  "#00e5ff",
  "#fbbf24",
  "#34d399",
  "#ff3b9a",
  "#a855f7",
  "#38bdf8"
];

let claimQueue = Promise.resolve();

export function getNextOutcomeColor(index = 0) {
  return OUTCOME_COLOR_PALETTE[index % OUTCOME_COLOR_PALETTE.length];
}

export function createBlankOutcome(index = 0) {
  return {
    id: foundry.utils.randomID(8),
    name: `Arbre de Compétence #${index + 1}`,
    tagline: "",
    description: "",
    img: "",
    color: getNextOutcomeColor(index),
    linkedDocs: [],
    grantTitle: "",
    claimedBy: null
  };
}

export function createBlankCustomQuiz() {
  const out1 = createBlankOutcome(0);
  const out2 = createBlankOutcome(1);
  return {
    id: foundry.utils.randomID(10),
    title: "Éveil de Compétence Unique",
    introText:
      "Le Système analyse les résonances cachées de votre âme pour déverrouiller votre Arbre de Compétence unique…",
    uniqueResults: true,
    ownershipLevel: 3,
    postToChat: true,
    outcomes: [out1, out2],
    questions: [
      {
        id: foundry.utils.randomID(8),
        prompt: "Face à une épreuve inconnue, quel instinct prend immédiatement le dessus ?",
        options: [
          {
            id: foundry.utils.randomID(8),
            text: "Réponse A",
            quip: "",
            weights: { [out1.id]: 2 }
          },
          {
            id: foundry.utils.randomID(8),
            text: "Réponse B",
            quip: "",
            weights: { [out2.id]: 2 }
          }
        ]
      }
    ],
    completions: {},
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

export function getCustomQuizzes() {
  try {
    const raw = game.settings?.get?.(MODULE_ID, "customQuizzes");
    if (!Array.isArray(raw)) return [];
    return foundry.utils.deepClone(raw);
  } catch {
    return [];
  }
}

export function getCustomQuizById(quizId) {
  if (!quizId) return null;
  return getCustomQuizzes().find((q) => q.id === quizId) ?? null;
}

export async function saveCustomQuiz(quizData) {
  if (!game.user?.isGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
    return null;
  }

  const clean = foundry.utils.deepClone(quizData);
  if (!clean.id) clean.id = foundry.utils.randomID(10);
  clean.title = String(clean.title ?? "").trim() || "QCM Personnalisé";
  clean.introText = String(clean.introText ?? "").trim();
  clean.uniqueResults = Boolean(clean.uniqueResults);
  clean.ownershipLevel = Number(clean.ownershipLevel ?? 3) || 3;
  clean.postToChat = clean.postToChat !== false;
  clean.outcomes = Array.isArray(clean.outcomes) ? clean.outcomes : [];
  clean.questions = Array.isArray(clean.questions) ? clean.questions : [];
  clean.completions = clean.completions && typeof clean.completions === "object" ? clean.completions : {};
  clean.updatedAt = Date.now();
  if (!clean.createdAt) clean.createdAt = clean.updatedAt;

  const list = getCustomQuizzes();
  const idx = list.findIndex((q) => q.id === clean.id);
  if (idx >= 0) {
    list[idx] = clean;
  } else {
    list.push(clean);
  }

  await game.settings.set(MODULE_ID, "customQuizzes", list);
  return clean;
}

export async function deleteCustomQuiz(quizId) {
  if (!game.user?.isGM || !quizId) return false;
  const list = getCustomQuizzes().filter((q) => q.id !== quizId);
  await game.settings.set(MODULE_ID, "customQuizzes", list);
  return true;
}

export async function resetCustomQuizClaims(quizId) {
  if (!game.user?.isGM || !quizId) return null;
  const quiz = getCustomQuizById(quizId);
  if (!quiz) return null;

  quiz.outcomes = (quiz.outcomes ?? []).map((o) => ({
    ...o,
    claimedBy: null
  }));
  quiz.completions = {};
  return saveCustomQuiz(quiz);
}

export async function unclaimCustomQuizOutcome(quizId, outcomeId) {
  if (!game.user?.isGM || !quizId || !outcomeId) return null;
  const quiz = getCustomQuizById(quizId);
  if (!quiz) return null;

  quiz.outcomes = (quiz.outcomes ?? []).map((o) =>
    o.id === outcomeId ? { ...o, claimedBy: null } : o
  );
  const nextCompletions = {};
  for (const [key, comp] of Object.entries(quiz.completions ?? {})) {
    if (comp?.outcomeId !== outcomeId) {
      nextCompletions[key] = comp;
    }
  }
  quiz.completions = nextCompletions;
  return saveCustomQuiz(quiz);
}

export function scoreCustomQuizOutcomes(quiz, selectedOptions = []) {
  const outcomes = Array.isArray(quiz?.outcomes) ? quiz.outcomes : [];
  const scoreMap = new Map();
  for (const out of outcomes) {
    scoreMap.set(out.id, 0);
  }

  for (const opt of selectedOptions) {
    if (!opt?.weights) continue;
    for (const out of outcomes) {
      const w = Number(opt.weights[out.id] ?? 0);
      if (!Number.isNaN(w)) {
        scoreMap.set(out.id, (scoreMap.get(out.id) ?? 0) + w);
      }
    }
  }

  const scored = outcomes.map((outcome, index) => {
    const isClaimed = Boolean(quiz?.uniqueResults && outcome.claimedBy);
    return {
      outcome,
      score: scoreMap.get(outcome.id) ?? 0,
      isClaimed,
      available: !isClaimed,
      originalIndex: index
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return scored;
}

async function grantOutcomeDocumentsToActor(outcome, actor, initiatingUserId, ownershipLevel = 3) {
  const targetUserIds = new Set();
  if (initiatingUserId) {
    const user = game.users.get(initiatingUserId);
    if (user && !user.isGM) {
      targetUserIds.add(user.id);
    }
  }
  if (actor) {
    for (const u of game.users ?? []) {
      if (u.isGM) continue;
      if (u.character?.id === actor.id || actor.testUserPermission(u, "OWNER")) {
        targetUserIds.add(u.id);
      }
    }
  }

  const grantedDocs = [];

  for (const linked of outcome.linkedDocs ?? []) {
    if (!linked?.uuid) continue;
    let doc = null;
    try {
      doc = await fromUuid(linked.uuid);
    } catch (err) {
      console.warn(`${MODULE_ID} | Résolution impossible pour ${linked.uuid}:`, err);
    }

    if (!doc) {
      grantedDocs.push({
        uuid: linked.uuid,
        name: linked.name || "Document introuvable",
        type: linked.type || "JournalEntry",
        img: linked.img || "icons/svg/book.svg",
        missing: true
      });
      continue;
    }

    if (doc.documentName === "JournalEntryPage" && doc.parent) {
      doc = doc.parent;
    }

    if (doc.documentName === "Item") {
      let resultUuid = doc.uuid;
      if (actor) {
        const already = actor.items?.some(
          (i) =>
            i.flags?.[MODULE_ID]?.customQuizOutcomeDocUuid === doc.uuid ||
            (i.name === doc.name && i.type === doc.type)
        );
        if (!already) {
          const itemData = doc.toObject();
          delete itemData._id;
          foundry.utils.setProperty(itemData, `flags.${MODULE_ID}.customQuizOutcomeDocUuid`, doc.uuid);
          const createdItems = await actor.createEmbeddedDocuments("Item", [itemData]);
          if (createdItems?.[0]?.uuid) {
            resultUuid = createdItems[0].uuid;
          }
        }
      }
      grantedDocs.push({
        uuid: resultUuid,
        name: doc.name,
        type: "Item",
        img: doc.img || linked.img || "icons/svg/item-bag.svg"
      });
      continue;
    }

    let targetDoc = doc;
    if (doc.pack) {
      try {
        const docCls = getDocumentClass(doc.documentName);
        const rawData = doc.toObject();
        delete rawData._id;
        rawData.ownership = rawData.ownership ?? { default: 0 };
        for (const uid of targetUserIds) {
          rawData.ownership[uid] = ownershipLevel;
        }
        if (docCls && typeof docCls.create === "function") {
          targetDoc = await docCls.create(rawData);
        }
      } catch (err) {
        console.warn(`${MODULE_ID} | Impossible d'importer ${doc.uuid} depuis le compendium:`, err);
      }
    } else if (targetUserIds.size > 0) {
      const ownershipPatch = {};
      for (const uid of targetUserIds) {
        ownershipPatch[`ownership.${uid}`] = ownershipLevel;
      }
      try {
        await targetDoc.update(ownershipPatch);
      } catch (err) {
        console.warn(`${MODULE_ID} | Échec d'attribution des droits sur ${targetDoc.name}:`, err);
      }
    }

    grantedDocs.push({
      uuid: targetDoc.uuid,
      name: targetDoc.name,
      type: targetDoc.documentName,
      img: targetDoc.img || linked.img || "icons/svg/book.svg"
    });
  }

  return grantedDocs;
}

async function postCustomQuizChatCard(quiz, actor, outcome) {
  const esc = foundry.utils.escapeHTML;
  const color = outcome.color || getSystemMessageStyle("system").color;
  const content = `
    <div class="lumiel-chat-card is-sysmsg" style="--lumiel-msg-color: ${esc(color)};">
      <div class="lumiel-chat-header">
        <i class="fa-solid fa-diagram-project"></i>
        <span>ÉVEIL DE COMPÉTENCE // ${esc(quiz.title)}</span>
      </div>
      <div class="lumiel-chat-body">
        <div class="lumiel-chat-row">
          <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.Subject"))}</span>
          <span class="val">${esc(actor.name)}</span>
        </div>
        <div class="lumiel-chat-row">
          <span class="lbl">Compétence débloquée</span>
          <span class="val highlight">${esc(outcome.name)}</span>
        </div>
        ${outcome.grantTitle ? `
          <div class="lumiel-chat-row">
            <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.AssignedTitle"))}</span>
            <span class="val">« ${esc(outcome.grantTitle)} »</span>
          </div>
        ` : ""}
      </div>
    </div>
  `;

  await ChatMessage.create(
    {
      speaker: ChatMessage.getSpeaker({ actor }),
      content
    },
    { messageMode: "public" }
  );
}

async function processClaimCustomQuizOutcome({
  quizId,
  actorId = null,
  userId = null,
  rankedOutcomeIds = [],
  answers = []
}) {
  if (!game.user?.isGM) {
    return { ok: false, error: "not-gm" };
  }

  const quizzes = getCustomQuizzes();
  const quizIdx = quizzes.findIndex((q) => q.id === quizId);
  if (quizIdx < 0) {
    return { ok: false, reason: "quiz-not-found" };
  }

  const quiz = foundry.utils.deepClone(quizzes[quizIdx]);
  quiz.outcomes ??= [];
  quiz.completions ??= {};

  const actor = actorId ? (game.actors.get(actorId) ?? null) : null;
  const user = userId ? (game.users.get(userId) ?? null) : null;
  const completionKey = actor?.id || (user?.id ? `user:${user.id}` : null);

  const existingCompletion = completionKey ? quiz.completions[completionKey] : null;
  if (existingCompletion?.outcomeId) {
    const existingOutcome = quiz.outcomes.find((o) => o.id === existingCompletion.outcomeId) ?? null;
    if (existingOutcome) {
      return {
        ok: true,
        alreadyCompleted: true,
        outcome: existingOutcome,
        grantedDocs: (existingOutcome.linkedDocs ?? []).map((d) => ({ ...d }))
      };
    }
  }

  const isOutcomeAvailable = (o) => {
    if (!quiz.uniqueResults || !o.claimedBy) return true;
    if (actor?.id && o.claimedBy.actorId === actor.id) return true;
    if (!actor?.id && user?.id && o.claimedBy.userId === user.id) return true;
    return false;
  };

  const availableOutcomes = quiz.outcomes.filter(isOutcomeAvailable);
  if (availableOutcomes.length === 0) {
    return { ok: false, reason: "no-outcomes-left" };
  }

  let chosenOutcome = null;
  for (const candidateId of rankedOutcomeIds) {
    const match = availableOutcomes.find((o) => o.id === candidateId);
    if (match) {
      chosenOutcome = match;
      break;
    }
  }
  if (!chosenOutcome) {
    chosenOutcome = availableOutcomes[0];
  }

  chosenOutcome.claimedBy = {
    actorId: actor?.id ?? actorId ?? null,
    actorName: actor?.name ?? user?.name ?? "Inconnu",
    userId: user?.id ?? userId ?? null,
    userName: user?.name ?? "",
    claimedAt: Date.now()
  };

  if (completionKey) {
    quiz.completions[completionKey] = {
      outcomeId: chosenOutcome.id,
      outcomeName: chosenOutcome.name,
      completedAt: Date.now(),
      userId: user?.id ?? userId ?? null,
      answers: Array.isArray(answers) ? answers : []
    };
  }

  quiz.updatedAt = Date.now();
  quizzes[quizIdx] = quiz;
  await game.settings.set(MODULE_ID, "customQuizzes", quizzes);

  const ownershipLevel = Number(
    quiz.ownershipLevel ?? globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3
  );
  const grantedDocs = await grantOutcomeDocumentsToActor(
    chosenOutcome,
    actor,
    user?.id ?? userId,
    ownershipLevel
  );

  if (chosenOutcome.grantTitle && actor) {
    await grantActorTitle(
      actor,
      {
        id: `custom-quiz-${quiz.id}-${chosenOutcome.id}`,
        name: String(chosenOutcome.grantTitle).trim(),
        rarity: "rare",
        description: `Obtenu lors de l'épreuve « ${quiz.title} » (${chosenOutcome.name}).`
      },
      { equip: true, notify: false }
    );
  }

  if (quiz.postToChat && actor) {
    await postCustomQuizChatCard(quiz, actor, chosenOutcome);
  }

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.CustomQuizClaimed", {
      actor: actor?.name ?? user?.name ?? "Un joueur",
      outcome: chosenOutcome.name,
      quiz: quiz.title
    })
  );

  return {
    ok: true,
    alreadyCompleted: false,
    outcome: chosenOutcome,
    grantedDocs
  };
}

function enqueueClaimCustomQuizOutcome(payload) {
  const run = claimQueue.then(() => processClaimCustomQuizOutcome(payload));
  claimQueue = run.catch(() => {});
  return run;
}

export function registerCustomQuizQueries() {
  CONFIG.queries[QUERY_CLAIM_CUSTOM_QUIZ_OUTCOME] = async (payload) => {
    return enqueueClaimCustomQuizOutcome(payload);
  };
}

export async function claimCustomQuizOutcomeForPlayer({
  quizId,
  actor = null,
  rankedOutcomeIds = [],
  answers = []
}) {
  const payload = {
    quizId,
    actorId: actor?.id ?? null,
    userId: game.user?.id ?? null,
    rankedOutcomeIds,
    answers
  };

  if (game.user?.isGM) {
    return enqueueClaimCustomQuizOutcome(payload);
  }

  const activeGM = game.users?.activeGM ?? game.users?.find((u) => u.isGM && u.active);
  if (!activeGM) {
    ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return { ok: false, reason: "no-gm" };
  }

  try {
    return await activeGM.query(QUERY_CLAIM_CUSTOM_QUIZ_OUTCOME, payload, { timeout: 15000 });
  } catch (err) {
    console.error(`${MODULE_ID} | Erreur query ${QUERY_CLAIM_CUSTOM_QUIZ_OUTCOME}:`, err);
    return { ok: false, reason: "query-error", error: err?.message };
  }
}

export function resolveActorForUser(user) {
  if (!user) return null;
  if (user.character?.type === "character") return user.character;
  return (
    game.actors?.find(
      (a) => a.type === "character" && a.testUserPermission(user, "OWNER")
    ) ?? null
  );
}

export function pushCustomQuizToActor(quizId, actor, { forcePreview = false } = {}) {
  const quiz = getCustomQuizById(quizId);
  if (!quiz) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizNotFound"));
    return null;
  }

  if (forcePreview || !actor) {
    game.modules.get(MODULE_ID)?.api?.openCustomQuiz?.(quizId, actor ?? null, { previewMode: Boolean(forcePreview) });
    return quiz;
  }

  const onlineOwners = game.users.filter(
    (u) => !u.isGM && u.active && (u.character?.id === actor.id || actor.testUserPermission(u, "OWNER"))
  );

  if (onlineOwners.length > 0) {
    for (const user of onlineOwners) {
      emitToSocket(SOCKET_EVENTS.OPEN_CUSTOM_QUIZ, {
        quizId,
        targetUserId: user.id,
        targetActorId: actor.id
      });
    }
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.CustomQuizSentToPlayer", {
        quiz: quiz.title,
        player: onlineOwners.map((u) => u.name).join(", "),
        actor: actor.name
      })
    );
  } else {
    game.modules.get(MODULE_ID)?.api?.openCustomQuiz?.(quizId, actor, { previewMode: false });
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.CustomQuizOpenedLocalReal", {
        quiz: quiz.title,
        actor: actor.name
      })
    );
  }
  return quiz;
}

export function pushCustomQuizToAllPlayers(quizId) {
  const quiz = getCustomQuizById(quizId);
  if (!quiz) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.CustomQuizNotFound"));
    return 0;
  }

  const onlinePlayers = game.users.filter((u) => !u.isGM && u.active);
  if (onlinePlayers.length === 0) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.SystemMessageNoOnlinePlayers"));
    return 0;
  }

  for (const user of onlinePlayers) {
    const actor = resolveActorForUser(user);
    emitToSocket(SOCKET_EVENTS.OPEN_CUSTOM_QUIZ, {
      quizId,
      targetUserId: user.id,
      targetActorId: actor?.id ?? null
    });
  }

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.CustomQuizSentToAll", {
      quiz: quiz.title,
      count: onlinePlayers.length
    })
  );
  return onlinePlayers.length;
}
