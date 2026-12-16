import {
  MODULE_ID,
  SOCKET_NAME,
  QUERY_FETCH_CLASS,
  QUERY_SUBMIT_PLAYER_MESSAGE,
  getLumielData,
  getRankInfo,
  getRarityInfo,
  getSystemMessageStyle
} from "./constants.mjs";
import { showSystemAlert } from "./system-overlay.mjs";
import { enrichTitleData, sanitizeTitleChanges, syncActorTitleEffects } from "./title-effects.mjs";
import { ClassQuizApp } from "./apps/class-quiz.mjs";
import { GmDashboardApp } from "./apps/gm-dashboard.mjs";
import { SystemMessageApp } from "./apps/system-message.mjs";

export const liveQuizProgress = new Map();

export const SOCKET_EVENTS = {
  OPEN_QUIZ: "OPEN_QUIZ",
  OPEN_CUSTOM_QUIZ: "OPEN_CUSTOM_QUIZ",
  OPEN_INVESTIGATION: "OPEN_INVESTIGATION",
  INVESTIGATION_CONCLUSION_SUBMITTED: "INVESTIGATION_CONCLUSION_SUBMITTED",
  SYSTEM_ALERT: "SYSTEM_ALERT",
  SYSTEM_MESSAGE: "SYSTEM_MESSAGE",
  ADMIN_PLAYER_MESSAGE: "ADMIN_PLAYER_MESSAGE",
  QUIZ_PROGRESS: "QUIZ_PROGRESS",
  QUIZ_COMPLETED: "QUIZ_COMPLETED",
  GM_APPLY_FLAGS: "GM_APPLY_FLAGS"
};

let socketRegistered = false;

export function emitToSocket(type, payload = {}) {
  game.socket.emit(SOCKET_NAME, {
    type,
    senderId: game.user?.id,
    payload
  });
}

function getOnlineOwnerUserIds(actor) {
  if (!actor) return [];
  return game.users
    .filter((u) => !u.isGM && u.active && actor.testUserPermission(u, "OWNER"))
    .map((u) => u.id);
}

function refreshDashboardIfOpen() {
  const instances = Array.from(foundry.applications?.instances?.values?.() ?? [])
    .filter((a) => a instanceof GmDashboardApp);
  for (const app of instances) {
    app.render({ force: false });
  }
}

export function registerQueries() {
  CONFIG.queries[QUERY_FETCH_CLASS] = async ({ uuid }) => {
    if (!game.user?.isGM) return null;
    if (!uuid || typeof uuid !== "string") return null;
    try {
      const doc = await fromUuid(uuid);
      if (!doc || doc.type !== "class") return null;
      return doc.toObject();
    } catch (err) {
      console.error(`${MODULE_ID} | Échec query ${QUERY_FETCH_CLASS} pour ${uuid}:`, err);
      return null;
    }
  };

  CONFIG.queries[QUERY_SUBMIT_PLAYER_MESSAGE] = async (payload) => {
    return handleSubmittedPlayerMessage(payload);
  };
}

export function registerSocketListeners() {
  if (socketRegistered) return;
  socketRegistered = true;

  game.socket.on(SOCKET_NAME, async (message) => {
    const { type, payload } = message ?? {};
    if (!type || !payload) return;

    switch (type) {
      case SOCKET_EVENTS.OPEN_QUIZ: {
        if (game.user.isGM) return;
        const { targetUserId, targetActorId } = payload;
        const isTargetedUser = targetUserId && targetUserId === game.user.id;
        const actor = game.actors.get(targetActorId);
        if (!actor) return;
        const isAssignedOrOwned = isTargetedUser || (!targetUserId && actor.isOwner);
        if (!isAssignedOrOwned) return;
        ClassQuizApp.openForActor(actor, { previewMode: false });
        break;
      }

      case SOCKET_EVENTS.OPEN_CUSTOM_QUIZ: {
        if (game.user.isGM) return;
        const { quizId, targetUserId, targetActorId } = payload;
        if (!quizId) return;
        const isTargetedUser = targetUserId && targetUserId === game.user.id;
        const actor = targetActorId ? (game.actors.get(targetActorId) ?? null) : null;
        const isAssignedOrOwned = isTargetedUser || (!targetUserId && actor?.isOwner);
        if (!isAssignedOrOwned) return;
        game.modules.get(MODULE_ID)?.api?.openCustomQuiz?.(quizId, actor, { previewMode: false });
        break;
      }

      case SOCKET_EVENTS.OPEN_INVESTIGATION: {
        if (game.user.isGM) return;
        const { investigationId, targetUserId } = payload;
        if (targetUserId && targetUserId !== game.user.id) return;
        game.modules.get(MODULE_ID)?.api?.openInvestigationBoard?.(investigationId ?? null);
        break;
      }

      case SOCKET_EVENTS.INVESTIGATION_CONCLUSION_SUBMITTED: {
        if (!game.user.isGM) return;
        if (payload.alert) {
          showSystemAlert(payload.alert);
        }
        if (payload.notification) {
          ui.notifications?.info(payload.notification);
        }
        break;
      }

      case SOCKET_EVENTS.SYSTEM_ALERT: {
        const { targetUserIds, alert } = payload;
        if (!alert) return;
        const targetsAll = targetUserIds === "all";
        const targetsMe = Array.isArray(targetUserIds) && targetUserIds.includes(game.user.id);
        if (targetsAll || targetsMe) {
          showSystemAlert(alert);
        }
        break;
      }

      case SOCKET_EVENTS.SYSTEM_MESSAGE: {
        const { targetUserIds, message } = payload;
        if (!message) return;
        const targetsAll = targetUserIds === "all" && !game.user.isGM;
        const targetsMe = Array.isArray(targetUserIds) && targetUserIds.includes(game.user.id);
        if (targetsAll || targetsMe) {
          SystemMessageApp.show(message);
        }
        break;
      }

      case SOCKET_EVENTS.ADMIN_PLAYER_MESSAGE: {
        if (!game.user.isGM || !payload.message) return;
        SystemMessageApp.show(payload.message);
        break;
      }

      case SOCKET_EVENTS.QUIZ_PROGRESS: {
        if (!game.user.isGM) return;
        const { actorId, phase, step, totalSteps } = payload;
        if (actorId) {
          liveQuizProgress.set(actorId, {
            phase,
            step,
            totalSteps,
            updatedAt: Date.now()
          });
          refreshDashboardIfOpen();
        }
        break;
      }

      case SOCKET_EVENTS.QUIZ_COMPLETED: {
        if (!game.user.isGM) return;
        const { actorId, actorName, className, isTroll } = payload;
        if (actorId) liveQuizProgress.delete(actorId);
        ui.notifications?.info(
          `${actorName ?? "Un PJ"} a scellé sa classe : ${className ?? "Inconnue"}${isTroll ? " (Classe Débile !)" : ""}.`
        );
        refreshDashboardIfOpen();
        break;
      }

      case SOCKET_EVENTS.GM_APPLY_FLAGS: {
        if (!game.user.isGM) return;
        const activeGmId = game.users.activeGM?.id;
        if (activeGmId && activeGmId !== game.user.id) return;
        const { actorId, flagUpdates } = payload;
        const actor = game.actors.get(actorId);
        if (!actor || !flagUpdates) return;
        await actor.update(flagUpdates);
        const touchedTitles = Object.keys(flagUpdates).some(
          (k) => k.endsWith(".titles") || k.endsWith(".activeTitleId")
        );
        if (touchedTitles) {
          await syncActorTitleEffects(actor);
        }
        break;
      }
    }
  });
}

export async function updateActorLumielFlags(actor, updates) {
  if (!actor) return;
  const flatUpdates = {};
  for (const [key, value] of Object.entries(updates)) {
    flatUpdates[`flags.${MODULE_ID}.${key}`] = value;
  }
  if (actor.isOwner || game.user.isGM) {
    return actor.update(flatUpdates);
  }
  const activeGM = game.users.find((u) => u.isGM && u.active);
  if (!activeGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return null;
  }
  emitToSocket(SOCKET_EVENTS.GM_APPLY_FLAGS, {
    actorId: actor.id,
    flagUpdates: flatUpdates
  });
  return null;
}

export async function setActorRank(actor, newRank, { notify = true } = {}) {
  if (!actor) return;
  const rankInfo = getRankInfo(newRank);
  await updateActorLumielFlags(actor, { rank: rankInfo.id });

  if (notify) {
    const alert = {
      variant: "rank",
      header: game.i18n.localize("LUMIEL.Alerts.RankHeader"),
      title: `${actor.name} — Rang [${rankInfo.label}]`,
      subtitle: rankInfo.subtitle,
      detail: "Votre signature éthérique a été réévaluée par le Système.",
      color: rankInfo.color,
      glitch: rankInfo.id === "???",
      sound: rankInfo.id === "???" ? "glitch" : "rank",
      duration: 5000
    };
    const ownerIds = getOnlineOwnerUserIds(actor);
    if (ownerIds.length > 0) {
      emitToSocket(SOCKET_EVENTS.SYSTEM_ALERT, { targetUserIds: ownerIds, alert });
    }
    if (game.user.isGM || actor.isOwner) {
      showSystemAlert(alert);
    }
  }

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.RankUpdated", {
      actor: actor.name,
      rank: rankInfo.label
    })
  );
}

export async function grantActorTitle(actor, titleObj, { equip = false, notify = true } = {}) {
  if (!actor || !titleObj?.name) return;
  const lumiel = getLumielData(actor);
  const enriched = enrichTitleData(titleObj);
  const titleId = enriched.id || foundry.utils.randomID(12);
  const cleanTitle = {
    id: titleId,
    name: String(enriched.name).trim(),
    rarity: enriched.rarity || "common",
    description: String(enriched.description || "").trim(),
    effectPresetId: enriched.effectPresetId || undefined,
    img: enriched.img || "",
    bonusLabel: String(enriched.bonusLabel || "").trim(),
    changes: sanitizeTitleChanges(enriched.changes),
    grantedAt: Date.now()
  };

  const existingIndex = lumiel.titles.findIndex((t) => t.id === titleId || t.name === cleanTitle.name);
  const nextTitles = [...lumiel.titles];
  if (existingIndex >= 0) {
    cleanTitle.id = nextTitles[existingIndex].id;
    nextTitles[existingIndex] = { ...nextTitles[existingIndex], ...cleanTitle };
  } else {
    nextTitles.push(cleanTitle);
  }

  const updates = { titles: nextTitles };
  if (equip || !lumiel.activeTitleId) {
    updates.activeTitleId = cleanTitle.id;
  }
  await updateActorLumielFlags(actor, updates);
  await syncActorTitleEffects(actor);

  if (notify) {
    const rarity = getRarityInfo(cleanTitle.rarity);
    const detailParts = [];
    if (cleanTitle.bonusLabel) detailParts.push(`Effet : ${cleanTitle.bonusLabel}`);
    if (cleanTitle.description) detailParts.push(cleanTitle.description);

    const alert = {
      variant: "title",
      header: game.i18n.localize("LUMIEL.Alerts.TitleHeader"),
      title: `« ${cleanTitle.name} »`,
      subtitle: `${actor.name} • Rareté : ${rarity.label}`,
      detail: detailParts.join(" — "),
      color: rarity.color,
      glitch: cleanTitle.rarity === "cursed",
      sound: cleanTitle.rarity === "cursed" ? "glitch" : "title",
      duration: 5200
    };
    const ownerIds = getOnlineOwnerUserIds(actor);
    if (ownerIds.length > 0) {
      emitToSocket(SOCKET_EVENTS.SYSTEM_ALERT, { targetUserIds: ownerIds, alert });
    }
    if (game.user.isGM || actor.isOwner) {
      showSystemAlert(alert);
    }
  }

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.TitleGranted", {
      actor: actor.name,
      title: cleanTitle.name
    })
  );
}

export async function equipActorTitle(actor, titleId) {
  if (!actor) return;
  const lumiel = getLumielData(actor);
  if (!titleId) {
    await updateActorLumielFlags(actor, { activeTitleId: null });
    await syncActorTitleEffects(actor);
    ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.TitleUnequipped"));
    return;
  }
  const found = lumiel.titles.find((t) => t.id === titleId);
  if (!found) return;
  await updateActorLumielFlags(actor, { activeTitleId: found.id });
  await syncActorTitleEffects(actor);
  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.TitleEquipped", { title: found.name })
  );
}

export async function removeActorTitle(actor, titleId) {
  if (!actor) return;
  const lumiel = getLumielData(actor);
  const nextTitles = lumiel.titles.filter((t) => t.id !== titleId);
  const nextActive = lumiel.activeTitleId === titleId ? (nextTitles[0]?.id ?? null) : lumiel.activeTitleId;
  await updateActorLumielFlags(actor, {
    titles: nextTitles,
    activeTitleId: nextActive
  });
  await syncActorTitleEffects(actor);
  ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.TitleRemoved"));
}

export async function setActorSystemNote(actor, note) {
  if (!actor) return;
  await updateActorLumielFlags(actor, { systemNote: String(note ?? "").trim() });
  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.NoteUpdated", { actor: actor.name })
  );
}

export async function resetActorAwakening(actor) {
  if (!actor) return;
  liveQuizProgress.delete(actor.id);
  await updateActorLumielFlags(actor, {
    originMemory: null,
    awakening: {
      completed: false,
      inProgress: false,
      chosenType: null,
      chosenClassName: null,
      chosenClassUuid: null,
      offeredRealClass: null,
      offeredTrollClass: null,
      answers: []
    }
  });
  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.AwakeningReset", { actor: actor.name })
  );
}

export function pushQuizToActor(actor, { forcePreview = false } = {}) {
  if (!actor) return;
  if (forcePreview) {
    ClassQuizApp.openForActor(actor, { previewMode: true });
    return;
  }

  const onlineOwners = game.users.filter(
    (u) => !u.isGM && u.active && actor.testUserPermission(u, "OWNER")
  );

  if (onlineOwners.length > 0) {
    for (const user of onlineOwners) {
      emitToSocket(SOCKET_EVENTS.OPEN_QUIZ, {
        targetUserId: user.id,
        targetActorId: actor.id
      });
    }
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.QuizSentToPlayer", {
        player: onlineOwners.map((u) => u.name).join(", "),
        actor: actor.name
      })
    );
  } else {
    ClassQuizApp.openForActor(actor, { previewMode: false });
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.QuizOpenedLocalReal", { actor: actor.name })
    );
  }
}

export function pushQuizToAllPlayers() {
  const activePlayers = game.users.filter((u) => !u.isGM && u.active && u.character);
  if (activePlayers.length === 0) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoConnectedPlayers"));
    return 0;
  }

  for (const user of activePlayers) {
    emitToSocket(SOCKET_EVENTS.OPEN_QUIZ, {
      targetUserId: user.id,
      targetActorId: user.character.id
    });
  }

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.QuizSentToAll", { count: activePlayers.length })
  );
  return activePlayers.length;
}

export async function postAwakeningChatCard(actor, { className, isTroll, originTitleName, assignedTitleName, rankLabel }) {
  if (!game.settings.get(MODULE_ID, "postAwakeningToChat")) return;

  const titleText = isTroll
    ? game.i18n.localize("LUMIEL.Chat.AnomalyTitle")
    : game.i18n.localize("LUMIEL.Chat.AwakeningTitle");

  const esc = foundry.utils.escapeHTML;
  const content = `
    <div class="lumiel-chat-card ${isTroll ? "is-troll" : ""}">
      <div class="lumiel-chat-header">
        <i class="fa-solid ${isTroll ? "fa-triangle-exclamation" : "fa-microchip"}"></i>
        <span>${esc(titleText)}</span>
      </div>
      <div class="lumiel-chat-body">
        <div class="lumiel-chat-row">
          <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.Subject"))}</span>
          <span class="val">${esc(actor.name)}</span>
        </div>
        <div class="lumiel-chat-row">
          <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.UnlockedClass"))}</span>
          <span class="val highlight">${esc(className)}</span>
        </div>
        ${originTitleName ? `
          <div class="lumiel-chat-row">
            <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.OriginTitle"))}</span>
            <span class="val">« ${esc(originTitleName)} »</span>
          </div>
        ` : ""}
        ${assignedTitleName ? `
          <div class="lumiel-chat-row">
            <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.AssignedTitle"))}</span>
            <span class="val">« ${esc(assignedTitleName)} »</span>
          </div>
        ` : ""}
        <div class="lumiel-chat-row">
          <span class="lbl">${esc(game.i18n.localize("LUMIEL.Chat.RankLabel"))}</span>
          <span class="val rank">[${esc(rankLabel)}]</span>
        </div>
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

const MAX_HISTORY_ENTRIES = 200;

function formatSentTimestamps(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const sentAt = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const sentDateTime = `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${sentAt}`;
  return {
    timestamp: date.getTime(),
    sentAt,
    sentDateTime
  };
}

export function getAllMessageHistory() {
  try {
    const raw = game.settings?.get?.(MODULE_ID, "systemMessageHistory");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function isMessageVisibleToUser(msg, user = game.user) {
  if (!msg || !user) return false;
  if (user.isGM) return true;
  if (msg.direction !== "player-to-gm" && !msg.isPrivate) return true;
  if (msg.senderUserId && msg.senderUserId === user.id) return true;
  if (Array.isArray(msg.recipientUserIds) && msg.recipientUserIds.includes(user.id)) return true;
  return false;
}

export function getVisibleMessageHistory(user = game.user) {
  return getAllMessageHistory()
    .filter((msg) => isMessageVisibleToUser(msg, user))
    .sort((a, b) => Number(b.timestamp ?? 0) - Number(a.timestamp ?? 0));
}

async function appendMessageToHistory(entry) {
  if (!game.user?.isGM || !entry) return;
  try {
    const current = getAllMessageHistory();
    const next = [entry, ...current].slice(0, MAX_HISTORY_ENTRIES);
    await game.settings.set(MODULE_ID, "systemMessageHistory", next);
  } catch (err) {
    console.warn(`${MODULE_ID} | Échec d'enregistrement dans l'historique des messages:`, err);
  }
}

export async function deleteHistoryMessage(messageId) {
  if (!game.user?.isGM || !messageId) return false;
  const next = getAllMessageHistory().filter((m) => m.id !== messageId);
  await game.settings.set(MODULE_ID, "systemMessageHistory", next);
  return true;
}

export async function clearMessageHistory() {
  if (!game.user?.isGM) return false;
  await game.settings.set(MODULE_ID, "systemMessageHistory", []);
  return true;
}

async function handleSubmittedPlayerMessage({
  senderUserId,
  senderActorId = null,
  title = "",
  body = "",
  replyToId = null,
  replyToTitle = ""
} = {}) {
  if (!game.user?.isGM) {
    return { ok: false, error: "not-gm" };
  }

  const cleanBody = String(body ?? "").trim();
  if (!cleanBody) {
    return { ok: false, error: "empty" };
  }

  const senderUser = game.users.get(senderUserId);
  if (!senderUser) {
    return { ok: false, error: "unknown-user" };
  }

  const senderActor = (senderActorId ? game.actors.get(senderActorId) : null) ?? senderUser.character ?? null;
  const senderName = senderActor && senderActor.name !== senderUser.name
    ? `${senderActor.name} (${senderUser.name})`
    : senderUser.name;

  const styleInfo = getSystemMessageStyle("player");
  const ts = formatSentTimestamps();
  const msgEntry = {
    id: foundry.utils.randomID(10),
    direction: "player-to-gm",
    style: styleInfo.id,
    isPrivate: true,
    senderUserId: senderUser.id,
    senderName,
    senderActorId: senderActor?.id ?? null,
    recipientUserIds: [],
    recipientLabel: "Administrateur (MJ)",
    header: styleInfo.defaultHeader,
    title: String(title ?? "").trim() || styleInfo.defaultTitle,
    body: cleanBody,
    footer: "",
    replyToId: replyToId || null,
    replyToTitle: String(replyToTitle ?? "").trim(),
    timestamp: ts.timestamp,
    sentAt: ts.sentAt,
    sentDateTime: ts.sentDateTime,
    playSound: true
  };

  await appendMessageToHistory(msgEntry);
  SystemMessageApp.show(msgEntry);
  emitToSocket(SOCKET_EVENTS.ADMIN_PLAYER_MESSAGE, { message: msgEntry });

  ui.notifications?.info(
    game.i18n.format("LUMIEL.Notifications.PlayerRequestReceived", {
      sender: senderName
    })
  );

  return { ok: true, message: msgEntry };
}

export async function sendPlayerMessageToAdmin({
  title = "",
  body = "",
  replyToId = null,
  replyToTitle = ""
} = {}) {
  const cleanBody = String(body ?? "").trim();
  if (!cleanBody) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.SystemMessageEmpty"));
    return null;
  }

  const senderActor =
    game.user?.character ??
    game.actors?.find((a) => a.type === "character" && a.isOwner) ??
    null;

  const activeGM = game.users?.activeGM ?? game.users?.find((u) => u.isGM && u.active);
  if (!activeGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return null;
  }

  const payload = {
    senderUserId: game.user.id,
    senderActorId: senderActor?.id ?? null,
    title: String(title ?? "").trim(),
    body: cleanBody,
    replyToId: replyToId || null,
    replyToTitle: String(replyToTitle ?? "").trim()
  };

  try {
    const res = game.user.isGM
      ? await handleSubmittedPlayerMessage(payload)
      : await activeGM.query(QUERY_SUBMIT_PLAYER_MESSAGE, payload, { timeout: 15000 });

    if (res?.ok) {
      if (!game.user.isGM) {
        ui.notifications?.info(game.i18n.localize("LUMIEL.Notifications.PlayerRequestSent"));
      }
      return res.message;
    }
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return null;
  } catch (err) {
    console.error(`${MODULE_ID} | Erreur lors de l'envoi de la demande à l'Admin:`, err);
    ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return null;
  }
}

async function postSystemMessageChatCard(message, { isPrivate = false, recipientUserIds = [] } = {}) {
  const styleInfo = getSystemMessageStyle(message.style);
  const esc = foundry.utils.escapeHTML;
  const bodyHtml = esc(message.body).replace(/\n/g, "<br>");

  const content = `
    <div class="lumiel-chat-card is-sysmsg" style="--lumiel-msg-color: ${esc(styleInfo.color)};">
      <div class="lumiel-chat-header">
        <i class="${esc(styleInfo.icon)}"></i>
        <span>${esc(message.header)}</span>
      </div>
      <div class="lumiel-chat-body">
        <div class="lumiel-chat-row">
          <span class="val highlight">${esc(message.title)}</span>
        </div>
        <div class="lumiel-chat-msg-body">${bodyHtml}</div>
        ${message.footer ? `<div class="lumiel-chat-row"><span class="lbl">${esc(message.footer)}</span></div>` : ""}
      </div>
    </div>
  `;

  const chatData = {
    speaker: { alias: "SYSTÈME LUMIEL" },
    content
  };
  const createOptions = {};
  if (isPrivate) {
    chatData.whisper = Array.from(new Set([...recipientUserIds, game.user.id]));
  } else {
    createOptions.messageMode = "public";
  }

  return ChatMessage.create(chatData, createOptions);
}

export async function sendSystemMessage({
  target = "all",
  style = "system",
  header = "",
  title = "",
  body = "",
  footer = "",
  replyToId = null,
  replyToTitle = "",
  playSound = true,
  showSelfPreview = true,
  postToChat = false
} = {}) {
  if (!game.user?.isGM) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.GmOnly"));
    return null;
  }

  const cleanBody = String(body ?? "").trim();
  if (!cleanBody) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.SystemMessageEmpty"));
    return null;
  }

  let isPrivate = false;
  let targetUserIds = "all";
  let recipientUserIds = [];
  let onlineRecipients = [];
  let recipientLabel = "Tous les joueurs";

  if (!target || target === "all") {
    onlineRecipients = game.users.filter((u) => !u.isGM && u.active);
    recipientUserIds = onlineRecipients.map((u) => u.id);
  } else if (target instanceof User || (typeof target === "string" && target.startsWith("user:"))) {
    const userId = target instanceof User ? target.id : target.slice(5);
    const user = target instanceof User ? target : game.users.get(userId);
    if (!user) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoConnectedPlayers"));
      return null;
    }
    isPrivate = true;
    targetUserIds = [user.id];
    recipientUserIds = [user.id];
    onlineRecipients = user.active ? [user] : [];
    recipientLabel = user.character ? `${user.character.name} (${user.name})` : user.name;
  } else if (target instanceof Actor || (typeof target === "string" && target.startsWith("actor:"))) {
    const actorId = target instanceof Actor ? target.id : target.slice(6);
    const actor = target instanceof Actor ? target : game.actors.get(actorId);
    if (!actor) {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoActorSelected"));
      return null;
    }
    const matched = game.users.filter(
      (u) => !u.isGM && (u.character?.id === actor.id || actor.testUserPermission(u, "OWNER"))
    );
    isPrivate = true;
    targetUserIds = matched.map((u) => u.id);
    recipientUserIds = targetUserIds;
    onlineRecipients = matched.filter((u) => u.active);
    recipientLabel = actor.name;
  } else if (typeof target === "string") {
    const maybeUser = game.users.get(target);
    const maybeActor = maybeUser ? null : game.actors.get(target);
    if (maybeUser) {
      isPrivate = true;
      targetUserIds = [maybeUser.id];
      recipientUserIds = [maybeUser.id];
      onlineRecipients = maybeUser.active ? [maybeUser] : [];
      recipientLabel = maybeUser.character ? `${maybeUser.character.name} (${maybeUser.name})` : maybeUser.name;
    } else if (maybeActor) {
      const matched = game.users.filter(
        (u) => !u.isGM && (u.character?.id === maybeActor.id || maybeActor.testUserPermission(u, "OWNER"))
      );
      isPrivate = true;
      targetUserIds = matched.map((u) => u.id);
      recipientUserIds = targetUserIds;
      onlineRecipients = matched.filter((u) => u.active);
      recipientLabel = maybeActor.name;
    } else {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.NoActorSelected"));
      return null;
    }
  }

  const styleInfo = getSystemMessageStyle(style);
  const ts = formatSentTimestamps();
  const messagePayload = {
    id: foundry.utils.randomID(10),
    direction: "gm-to-player",
    style: styleInfo.id,
    senderUserId: game.user.id,
    senderName: "SYSTÈME",
    header: String(header ?? "").trim() || styleInfo.defaultHeader,
    title: String(title ?? "").trim() || styleInfo.defaultTitle,
    body: cleanBody,
    footer: String(footer ?? "").trim(),
    recipientUserIds: isPrivate ? recipientUserIds : [],
    recipientLabel,
    isPrivate,
    replyToId: replyToId || null,
    replyToTitle: String(replyToTitle ?? "").trim(),
    timestamp: ts.timestamp,
    sentAt: ts.sentAt,
    sentDateTime: ts.sentDateTime,
    playSound: Boolean(playSound)
  };

  await appendMessageToHistory(messagePayload);

  if (targetUserIds === "all" || (Array.isArray(targetUserIds) && targetUserIds.length > 0)) {
    emitToSocket(SOCKET_EVENTS.SYSTEM_MESSAGE, {
      targetUserIds,
      message: messagePayload
    });
  }

  if (showSelfPreview) {
    SystemMessageApp.show(messagePayload);
  }

  if (postToChat) {
    await postSystemMessageChatCard(messagePayload, { isPrivate, recipientUserIds });
  }

  if (!isPrivate) {
    if (onlineRecipients.length > 0) {
      ui.notifications?.info(
        game.i18n.format("LUMIEL.Notifications.SystemMessageBroadcast", {
          count: onlineRecipients.length
        })
      );
    } else {
      ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.SystemMessageNoOnlinePlayers"));
    }
  } else if (onlineRecipients.length > 0) {
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.SystemMessageSentPrivate", {
        recipient: recipientLabel
      })
    );
  } else {
    ui.notifications?.warn(
      game.i18n.format("LUMIEL.Notifications.SystemMessageTargetOffline", {
        recipient: recipientLabel
      })
    );
  }

  return {
    sentCount: onlineRecipients.length,
    message: messagePayload
  };
}
