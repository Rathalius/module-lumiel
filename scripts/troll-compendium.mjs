import {
  MODULE_ID,
  QUERY_FETCH_CLASS,
  TROLL_PACK_NAME,
  TROLL_PACK_ID,
  TROLL_PACK_SCHEMA_VERSION
} from "./constants.mjs";
import {
  TROLL_CLASSES,
  buildSharedTrollFeatureDocuments,
  buildTrollFeatureDocuments,
  buildTrollClassDocument,
  buildTrollClassItems
} from "./troll-classes.mjs";
import {
  ensureResolvedIcons,
  upgradeExistingActorTrollIcons
} from "./icon-resolver.mjs";

const TROLL_PACK_LABEL = "Module Lumiel — Classes Débiles";

async function clearLumielDocumentsFromPack(pack) {
  try {
    const index = await pack.getIndex({ fields: ["flags.module-lumiel"] });
    const lumielDocIds = index
      .filter(
        (d) =>
          d.flags?.[MODULE_ID]?.isTrollClass ||
          d.flags?.[MODULE_ID]?.isTrollFeature ||
          d.flags?.[MODULE_ID]?.isSharedTrollFeature
      )
      .map((d) => d._id);
    if (lumielDocIds.length > 0) {
      await Item.deleteDocuments(lumielDocIds, { pack: pack.collection });
    }
    const lumielFolderIds = Array.from(pack.folders?.values?.() ?? [])
      .filter((f) => f.flags?.[MODULE_ID]?.isTrollFolder)
      .map((f) => f.id);
    if (lumielFolderIds.length > 0) {
      await Folder.deleteDocuments(lumielFolderIds, { pack: pack.collection });
    }
  } catch (err) {
    console.warn(`${MODULE_ID} | Nettoyage partiel du compendium ${pack.collection}:`, err);
  }
}

async function upgradeExistingActorTrollDescriptions(
  actor,
  { classesById, uniqueByKey, sharedByKey }
) {
  if (!actor || (!actor.isOwner && !game.user?.isGM)) return 0;

  const updates = [];
  for (const item of actor.items ?? []) {
    const flags = item.flags?.[MODULE_ID];
    if (!flags) continue;

    let src = null;
    if (item.type === "class" && flags.isTrollClass && flags.trollClassId) {
      src = classesById.get(flags.trollClassId) ?? null;
    } else if (flags.isSharedTrollFeature && flags.sharedKey) {
      src = sharedByKey.get(flags.sharedKey) ?? null;
    } else if (flags.isTrollFeature && flags.trollClassId && flags.featureLevel) {
      src = uniqueByKey.get(`${flags.trollClassId}:${flags.featureLevel}`) ?? null;
    }
    if (!src) continue;

    const rawItem = item.toObject();
    const patch = { _id: item.id };
    let changed = false;

    const nextDesc = src.system?.description?.value;
    const currentDesc = rawItem.system?.description?.value;
    if (typeof nextDesc === "string" && nextDesc !== currentDesc) {
      patch["system.description.value"] = nextDesc;
      changed = true;
    }

    const existingActivityId = Object.keys(rawItem.system?.activities ?? {})[0];
    const nextChatFlavor = Object.values(src.system?.activities ?? {})[0]?.description?.chatFlavor;
    if (existingActivityId && typeof nextChatFlavor === "string") {
      const currentChatFlavor = rawItem.system.activities[existingActivityId]?.description?.chatFlavor ?? "";
      if (nextChatFlavor !== currentChatFlavor) {
        patch[`system.activities.${existingActivityId}.description.chatFlavor`] = nextChatFlavor;
        changed = true;
      }
    }

    if (changed) {
      updates.push(patch);
    }
  }

  if (updates.length > 0) {
    await actor.updateEmbeddedDocuments("Item", updates);
  }
  return updates.length;
}

export async function ensureTrollCompendium({ forceRebuild = false, silent = false } = {}) {
  if (!game.user?.isGM) {
    return { pack: game.packs?.get(TROLL_PACK_ID) ?? null, created: 0, skipped: true };
  }

  let pack = game.packs?.get(TROLL_PACK_ID) ?? null;
  if (!pack) {
    pack = await foundry.documents.collections.CompendiumCollection.createCompendium({
      type: "Item",
      label: TROLL_PACK_LABEL,
      name: TROLL_PACK_NAME,
      system: game.system.id
    });
  }

  if (!pack) {
    throw new Error(`Impossible de créer ou d'accéder au compendium ${TROLL_PACK_ID}`);
  }

  try {
    await pack.configure({
      ownership: {
        PLAYER: "OBSERVER",
        TRUSTED: "OBSERVER"
      },
      locked: false
    });
  } catch (err) {
    console.warn(`${MODULE_ID} | Configuration des droits du compendium ignorée:`, err);
  }

  const existingIndex = await pack.getIndex({ fields: ["type", "flags.module-lumiel"] });
  const upToDateClasses = existingIndex.filter(
    (d) =>
      d.type === "class" &&
      d.flags?.[MODULE_ID]?.isTrollClass &&
      Number(d.flags?.[MODULE_ID]?.schemaVersion ?? 0) >= TROLL_PACK_SCHEMA_VERSION
  );

  if (!forceRebuild && upToDateClasses.length === TROLL_CLASSES.length) {
    return { pack, created: 0, skipped: true };
  }

  await ensureResolvedIcons({ forceRefresh: forceRebuild });
  await clearLumielDocumentsFromPack(pack);

  let classesFolderId = null;
  let uniqueFolderId = null;
  let sharedFolderId = null;
  try {
    const createdFolders = await Folder.createDocuments(
      [
        {
          name: "Classes Débiles (1–20)",
          type: "Item",
          color: "#ff3b9a",
          sorting: "a",
          flags: { [MODULE_ID]: { isTrollFolder: true } }
        },
        {
          name: "Capacités Uniques d'Anomalie",
          type: "Item",
          color: "#00e5ff",
          sorting: "a",
          flags: { [MODULE_ID]: { isTrollFolder: true } }
        },
        {
          name: "Paliers D&D d'Anomalie (Combat & Survie)",
          type: "Item",
          color: "#fbbf24",
          sorting: "a",
          flags: { [MODULE_ID]: { isTrollFolder: true } }
        }
      ],
      { pack: pack.collection }
    );
    classesFolderId = createdFolders[0]?.id ?? null;
    uniqueFolderId = createdFolders[1]?.id ?? null;
    sharedFolderId = createdFolders[2]?.id ?? null;
  } catch (err) {
    console.warn(`${MODULE_ID} | Création des dossiers compendium ignorée:`, err);
  }

  const sharedEntries = buildSharedTrollFeatureDocuments(sharedFolderId);
  const createdShared = await Item.createDocuments(
    sharedEntries.map((e) => e.data),
    { pack: pack.collection }
  );
  const sharedUuids = {};
  for (let i = 0; i < createdShared.length; i++) {
    const doc = createdShared[i];
    const key = doc?.flags?.[MODULE_ID]?.sharedKey ?? sharedEntries[i]?.key;
    if (key && doc?.uuid) {
      sharedUuids[key] = doc.uuid;
    }
  }

  const allUniqueData = [];
  for (const trollDef of TROLL_CLASSES) {
    const uniqueEntries = buildTrollFeatureDocuments(trollDef, uniqueFolderId);
    for (const entry of uniqueEntries) {
      allUniqueData.push(entry.data);
    }
  }

  const createdUnique = await Item.createDocuments(allUniqueData, { pack: pack.collection });
  const uniqueUuidsByClass = {};
  for (const doc of createdUnique) {
    const flags = doc?.flags?.[MODULE_ID] ?? {};
    const clsId = flags.trollClassId;
    const lvl = flags.featureLevel;
    if (clsId && lvl && doc?.uuid) {
      uniqueUuidsByClass[clsId] ??= {};
      uniqueUuidsByClass[clsId][lvl] = doc.uuid;
    }
  }

  const classDataList = TROLL_CLASSES.map((trollDef) =>
    buildTrollClassDocument(
      trollDef,
      {
        uniqueUuids: uniqueUuidsByClass[trollDef.id] ?? {},
        sharedUuids
      },
      classesFolderId
    )
  );
  const createdClasses = await Item.createDocuments(classDataList, { pack: pack.collection });
  const createdCount = createdClasses.length;

  const sharedByKey = new Map(sharedEntries.map((e) => [e.key, e.data]));
  const uniqueByKey = new Map();
  for (const itemData of allUniqueData) {
    const f = itemData.flags?.[MODULE_ID];
    if (f?.trollClassId && f?.featureLevel) {
      uniqueByKey.set(`${f.trollClassId}:${f.featureLevel}`, itemData);
    }
  }
  const classesById = new Map();
  for (const clsData of classDataList) {
    const id = clsData.flags?.[MODULE_ID]?.trollClassId;
    if (id) {
      classesById.set(id, clsData);
    }
  }

  for (const actor of game.actors ?? []) {
    if (actor.type === "character") {
      try {
        await upgradeExistingActorTrollIcons(actor);
      } catch (err) {
        console.warn(`${MODULE_ID} | Mise à jour des icônes ignorée pour ${actor.name}:`, err);
      }
      try {
        await upgradeExistingActorTrollDescriptions(actor, {
          classesById,
          uniqueByKey,
          sharedByKey
        });
      } catch (err) {
        console.warn(`${MODULE_ID} | Mise à jour des descriptions ignorée pour ${actor.name}:`, err);
      }
    }
  }

  if (!silent) {
    ui.notifications?.info(
      game.i18n.format("LUMIEL.Notifications.TrollPackSynced", {
        count: createdCount,
        label: TROLL_PACK_LABEL
      })
    );
  }

  return { pack, created: createdCount, skipped: false };
}

export async function openTrollCompendium() {
  let pack = game.packs?.get(TROLL_PACK_ID) ?? null;
  if (!pack && game.user?.isGM) {
    const result = await ensureTrollCompendium({ forceRebuild: false, silent: true });
    pack = result.pack;
  }
  if (!pack) {
    ui.notifications?.warn(game.i18n.localize("LUMIEL.Notifications.ClassFetchFailed"));
    return null;
  }
  pack.render({ force: true });
  return pack;
}

export async function resolveTrollClassItemData(trollDef) {
  if (!trollDef) return null;
  let pack = game.packs?.get(TROLL_PACK_ID) ?? null;

  if (!pack && game.user?.isGM) {
    try {
      const result = await ensureTrollCompendium({ forceRebuild: false, silent: true });
      pack = result.pack;
    } catch (err) {
      console.warn(`${MODULE_ID} | Reconstruction du compendium impossible:`, err);
    }
  }

  if (pack) {
    try {
      const index = await pack.getIndex({ fields: ["type", "flags.module-lumiel"] });
      const entry = index.find(
        (d) => d.type === "class" && d.flags?.[MODULE_ID]?.trollClassId === trollDef.id
      );

      if (entry) {
        try {
          const doc = await pack.getDocument(entry._id);
          if (doc) {
            return { classData: doc.toObject(), extraItems: [] };
          }
        } catch (err) {
          console.warn(`${MODULE_ID} | Lecture directe compendium impossible, requête MJ:`, err);
        }

        const activeGM = game.users?.find((u) => u.isGM && u.active);
        if (activeGM) {
          const remoteData = await activeGM.query(
            QUERY_FETCH_CLASS,
            { uuid: entry.uuid },
            { timeout: 15000 }
          );
          if (remoteData) {
            return { classData: remoteData, extraItems: [] };
          }
        }
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Indexation du compendium troll impossible:`, err);
    }
  }

  const [fallbackClass, ...fallbackExtras] = buildTrollClassItems(trollDef);
  return {
    classData: fallbackClass,
    extraItems: fallbackExtras
  };
}

export async function applyClassItemToActor(actor, classItemData, extraItems = []) {
  if (!actor || !classItemData) {
    throw new Error("Acteur ou données de classe manquants.");
  }

  const cleanData = foundry.utils.deepClone(classItemData);
  delete cleanData._id;
  cleanData.system = cleanData.system ?? {};
  cleanData.system.levels = 1;

  const cleanExtras = extraItems.map((item) => {
    const copy = foundry.utils.deepClone(item);
    delete copy._id;
    return copy;
  });

  const AdvManager = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
  if (AdvManager && typeof AdvManager.forNewItem === "function") {
    try {
      const manager = await Promise.resolve(AdvManager.forNewItem(actor, cleanData));
      if (manager?.steps?.length > 0) {
        if (cleanExtras.length > 0) {
          await actor.createEmbeddedDocuments("Item", cleanExtras);
        }
        await manager.render({ force: true });
        manager.bringToFront?.();
        return { appliedVia: "advancement", manager };
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Échec AdvancementManager.forNewItem, repli sur création directe:`, err);
    }
  }

  const created = await actor.createEmbeddedDocuments("Item", [cleanData, ...cleanExtras]);
  return { appliedVia: "direct", created };
}
