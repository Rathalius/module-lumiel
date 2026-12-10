import {
  MODULE_ID,
  DEFAULT_TITLES,
  getLumielData,
  getRarityInfo
} from "./constants.mjs";
import { TROLL_CLASSES } from "./troll-classes.mjs";
import { getTitleIcon } from "./icon-resolver.mjs";

const syncingActors = new Set();
let hooksRegistered = false;

export function sanitizeTitleChanges(changes) {
  if (!Array.isArray(changes)) return [];
  const result = [];
  for (const ch of changes) {
    if (!ch || typeof ch !== "object") continue;
    const key = String(ch.key ?? "").trim();
    if (!key) continue;
    const value = ch.value !== undefined && ch.value !== null ? String(ch.value).trim() : "";
    if (!value) continue;
    result.push({
      key,
      type: String(ch.type || "add").trim() || "add",
      value,
      phase: String(ch.phase || "initial").trim() || "initial"
    });
  }
  return result;
}

function getKnownTitleCatalog() {
  let custom = [];
  try {
    custom = game.settings?.get?.(MODULE_ID, "customTitles") ?? [];
  } catch {
    custom = [];
  }
  const trollTitles = TROLL_CLASSES.map((t) => t.title).filter(Boolean);
  return [...DEFAULT_TITLES, ...trollTitles, ...(Array.isArray(custom) ? custom : [])];
}

export function enrichTitleData(titleObj) {
  if (!titleObj || typeof titleObj !== "object") return titleObj;
  const catalog = getKnownTitleCatalog();
  const match =
    catalog.find((c) => titleObj.id && c.id === titleObj.id) ||
    catalog.find((c) => titleObj.name && c.name === titleObj.name) ||
    null;

  const ownChanges = sanitizeTitleChanges(titleObj.changes);
  const matchChanges = sanitizeTitleChanges(match?.changes);
  const changes = ownChanges.length > 0 ? ownChanges : matchChanges;

  const bonusLabel =
    String(titleObj.bonusLabel ?? "").trim() ||
    String(match?.bonusLabel ?? "").trim() ||
    (changes.length > 0
      ? changes.map((c) => `${c.value} (${c.key})`).join(", ")
      : "");

  const merged = {
    ...titleObj,
    rarity: titleObj.rarity || match?.rarity || "common",
    description: String(titleObj.description ?? match?.description ?? "").trim(),
    effectPresetId: titleObj.effectPresetId || match?.effectPresetId || undefined,
    bonusLabel,
    changes
  };
  merged.img = getTitleIcon({
    ...merged,
    img: titleObj.img || match?.img
  });
  return merged;
}

function buildTitleEffectName(titleObj) {
  return `Titre : « ${titleObj.name} »`;
}

function buildTitleEffectDescription(titleObj) {
  const esc = foundry.utils.escapeHTML;
  const rarityLabel = getRarityInfo(titleObj.rarity).label;
  const parts = [`<p><strong>Titre Isekai [${esc(rarityLabel)}]</strong></p>`];
  if (titleObj.description) {
    parts.push(`<p>${esc(titleObj.description)}</p>`);
  }
  if (titleObj.bonusLabel) {
    parts.push(`<p><strong>Effet actif :</strong> ${esc(titleObj.bonusLabel)}</p>`);
  } else {
    parts.push("<p><em>Titre honorifique (aucun modificateur de règle associé).</em></p>");
  }
  return parts.join("");
}

export function buildTitleActiveEffectData(rawTitleObj, { active = false } = {}) {
  const titleObj = enrichTitleData(rawTitleObj);
  const changes = sanitizeTitleChanges(titleObj.changes);
  const img = getTitleIcon(titleObj);

  return {
    _id: foundry.utils.randomID(),
    name: buildTitleEffectName(titleObj),
    img,
    type: "base",
    transfer: false,
    disabled: !active,
    statuses: [],
    description: buildTitleEffectDescription(titleObj),
    system: {
      changes
    },
    flags: {
      [MODULE_ID]: {
        isTitleEffect: true,
        titleId: titleObj.id,
        titleName: titleObj.name,
        titleRarity: titleObj.rarity || "common",
        bonusLabel: titleObj.bonusLabel || ""
      }
    }
  };
}

function serializeChanges(changes) {
  return JSON.stringify(
    sanitizeTitleChanges(changes).map((c) => ({
      key: c.key,
      type: c.type,
      value: c.value,
      phase: c.phase
    }))
  );
}

export function isSyncingTitleEffects(actorId) {
  return Boolean(actorId && syncingActors.has(actorId));
}

export function actorNeedsTitleEffectSync(actor) {
  if (!actor) return false;
  const lumiel = getLumielData(actor);
  const existingEffects = Array.from(actor.effects ?? []).filter(
    (e) => e.flags?.[MODULE_ID]?.isTitleEffect
  );

  if (lumiel.titles.length !== existingEffects.length) return true;

  for (const rawTitle of lumiel.titles) {
    const title = enrichTitleData(rawTitle);
    const eff = existingEffects.find((e) => e.flags?.[MODULE_ID]?.titleId === title.id);
    if (!eff) return true;
    const expectedDisabled = title.id !== lumiel.activeTitleId;
    if (Boolean(eff.disabled) !== expectedDisabled) return true;
    if (eff.img !== getTitleIcon(title)) return true;
    if (serializeChanges(eff.system?.changes) !== serializeChanges(title.changes)) return true;
  }
  return false;
}

export async function syncActorTitleEffects(actor) {
  if (!actor || (!actor.isOwner && !game.user?.isGM)) {
    return { created: 0, updated: 0, deleted: 0, skipped: true };
  }
  if (syncingActors.has(actor.id)) {
    return { created: 0, updated: 0, deleted: 0, skipped: true };
  }

  syncingActors.add(actor.id);
  try {
    const lumiel = getLumielData(actor);
    const enrichedTitles = lumiel.titles.map(enrichTitleData);
    const titleIdSet = new Set(enrichedTitles.map((t) => t.id));
    const existingEffects = Array.from(actor.effects ?? []).filter(
      (e) => e.flags?.[MODULE_ID]?.isTitleEffect
    );

    const matchedByTitleId = new Map();
    const toDeleteIds = [];

    for (const eff of existingEffects) {
      const tid = eff.flags?.[MODULE_ID]?.titleId;
      if (!tid || !titleIdSet.has(tid) || matchedByTitleId.has(tid)) {
        toDeleteIds.push(eff.id);
      } else {
        matchedByTitleId.set(tid, eff);
      }
    }

    const toCreate = [];
    const toUpdate = [];

    for (const title of enrichedTitles) {
      const isActive = title.id === lumiel.activeTitleId;
      const expected = buildTitleActiveEffectData(title, { active: isActive });
      const existing = matchedByTitleId.get(title.id);

      if (!existing) {
        toCreate.push(expected);
        continue;
      }

      const existingFlags = existing.flags?.[MODULE_ID] ?? {};
      const needsUpdate =
        Boolean(existing.disabled) !== Boolean(expected.disabled) ||
        existing.name !== expected.name ||
        existing.img !== expected.img ||
        serializeChanges(existing.system?.changes) !== serializeChanges(expected.system.changes) ||
        (existingFlags.bonusLabel ?? "") !== (title.bonusLabel ?? "");

      if (needsUpdate) {
        toUpdate.push({
          _id: existing.id,
          name: expected.name,
          img: expected.img,
          disabled: expected.disabled,
          description: expected.description,
          "system.changes": expected.system.changes,
          [`flags.${MODULE_ID}.titleName`]: title.name,
          [`flags.${MODULE_ID}.titleRarity`]: title.rarity || "common",
          [`flags.${MODULE_ID}.bonusLabel`]: title.bonusLabel || ""
        });
      }
    }

    if (toDeleteIds.length > 0) {
      await actor.deleteEmbeddedDocuments("ActiveEffect", toDeleteIds);
    }
    if (toUpdate.length > 0) {
      await actor.updateEmbeddedDocuments("ActiveEffect", toUpdate);
    }
    if (toCreate.length > 0) {
      await actor.createEmbeddedDocuments("ActiveEffect", toCreate);
    }

    return {
      created: toCreate.length,
      updated: toUpdate.length,
      deleted: toDeleteIds.length,
      skipped: false
    };
  } finally {
    syncingActors.delete(actor.id);
  }
}

export function registerTitleEffectHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  Hooks.on("updateActiveEffect", async (effect, changes, options, userId) => {
    if (userId !== game.user?.id) return;
    const flags = effect?.flags?.[MODULE_ID];
    if (!flags?.isTitleEffect || !flags.titleId) return;
    if (!changes || typeof changes.disabled !== "boolean") return;

    const actor = effect.parent;
    if (!actor || actor.documentName !== "Actor") return;
    if (syncingActors.has(actor.id)) return;
    if (!actor.isOwner && !game.user?.isGM) return;

    const lumiel = getLumielData(actor);
    const titleId = flags.titleId;
    if (!lumiel.titles.some((t) => t.id === titleId)) return;

    syncingActors.add(actor.id);
    try {
      if (changes.disabled === false) {
        const otherEnabledUpdates = Array.from(actor.effects ?? [])
          .filter((e) => e.id !== effect.id && e.flags?.[MODULE_ID]?.isTitleEffect && !e.disabled)
          .map((e) => ({ _id: e.id, disabled: true }));

        if (otherEnabledUpdates.length > 0) {
          await actor.updateEmbeddedDocuments("ActiveEffect", otherEnabledUpdates);
        }
        if (lumiel.activeTitleId !== titleId) {
          await actor.update({ [`flags.${MODULE_ID}.activeTitleId`]: titleId });
        }
      } else if (changes.disabled === true) {
        if (lumiel.activeTitleId === titleId) {
          await actor.update({ [`flags.${MODULE_ID}.activeTitleId`]: null });
        }
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Erreur lors de la synchronisation bidirectionnelle du Titre:`, err);
    } finally {
      syncingActors.delete(actor.id);
    }
  });

  Hooks.on("deleteActiveEffect", async (effect, options, userId) => {
    if (userId !== game.user?.id) return;
    const flags = effect?.flags?.[MODULE_ID];
    if (!flags?.isTitleEffect || !flags.titleId) return;

    const actor = effect.parent;
    if (!actor || actor.documentName !== "Actor") return;
    if (syncingActors.has(actor.id)) return;
    if (!actor.isOwner && !game.user?.isGM) return;

    const lumiel = getLumielData(actor);
    if (lumiel.activeTitleId !== flags.titleId) return;

    syncingActors.add(actor.id);
    try {
      await actor.update({ [`flags.${MODULE_ID}.activeTitleId`]: null });
    } catch (err) {
      console.warn(`${MODULE_ID} | Erreur lors du nettoyage de activeTitleId après suppression d'effet:`, err);
    } finally {
      syncingActors.delete(actor.id);
    }
  });
}
