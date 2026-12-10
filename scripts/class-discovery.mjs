import { MODULE_ID, QUERY_FETCH_CLASS, TROLL_PACK_ID } from "./constants.mjs";
import { KNOWN_CLASS_PROFILES, getClassQuip } from "./quiz-data.mjs";

export function normalizeKey(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function getDominantArchetype(weights) {
  let bestKey = "brute";
  let bestVal = -1;
  for (const [key, val] of Object.entries(weights)) {
    if (val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey;
}

export function inferProfileForClass(entry) {
  const normId = normalizeKey(entry.identifier);
  const normName = normalizeKey(entry.name);

  for (const key of [normId, normName]) {
    if (key && KNOWN_CLASS_PROFILES[key]) {
      const known = KNOWN_CLASS_PROFILES[key];
      return {
        weights: { ...known.weights },
        archetype: known.archetype,
        quip: known.quip
      };
    }
  }

  for (const [profileKey, profileVal] of Object.entries(KNOWN_CLASS_PROFILES)) {
    if ((normId && normId.includes(profileKey)) || (normName && normName.includes(profileKey))) {
      return {
        weights: { ...profileVal.weights },
        archetype: profileVal.archetype,
        quip: profileVal.quip
      };
    }
  }

  const weights = {
    brute: 0,
    arcane: 0,
    tech: 0,
    shadow: 0,
    divine: 0,
    nature: 0,
    social: 0,
    martialArts: 0
  };

  const hd = entry.hd ?? "d8";
  const prog = entry.spellcasting ?? "none";
  const ability = entry.spellAbility ?? "";

  if (hd === "d12") weights.brute += 4;
  else if (hd === "d10") {
    weights.brute += 3;
    weights.martialArts += 1;
  } else if (hd === "d8") {
    weights.shadow += 1;
    weights.nature += 1;
    weights.divine += 1;
  } else if (hd === "d6") {
    weights.arcane += 3;
  }

  if (prog === "artificer") {
    weights.tech += 5;
    weights.arcane += 2;
  } else if (prog === "full" || prog === "pact") {
    if (ability === "wis") {
      weights.divine += 3;
      weights.nature += 2;
    } else if (ability === "cha") {
      weights.social += 3;
      weights.arcane += 3;
    } else {
      weights.arcane += 4;
    }
  } else if (prog === "half") {
    if (ability === "wis") weights.nature += 3;
    else if (ability === "cha") weights.divine += 3;
    else if (ability === "int") weights.tech += 2;
    weights.brute += 2;
  }

  if (/artific|ingen|mech|steam|vapeur|invent|alch|gun|pistol|tinker/.test(normName)) {
    weights.tech += 4;
  }
  if (/knight|cheval|guard|garde|slayer|berserk|war|martial|soldier|soldat/.test(normName)) {
    weights.brute += 3;
  }
  if (/mage|witch|sorc|necro|psion|chrono|wizard|arcan|summon|spell|run/.test(normName)) {
    weights.arcane += 3;
  }
  if (/assassin|roub|thief|vol|shadow|ombre|ninja|hunter|stalk/.test(normName)) {
    weights.shadow += 3;
  }
  if (/priest|pret|palad|templar|oracle|cleric|clerc|angel|saint/.test(normName)) {
    weights.divine += 3;
  }
  if (/druid|shaman|cham|beast|bete|rang|rodeur|warden|wild/.test(normName)) {
    weights.nature += 3;
  }
  if (/bard|skald|noble|envoy|lord|diplom|chant/.test(normName)) {
    weights.social += 3;
  }
  if (/monk|moine|pugil|brawl|fist|poing|samurai/.test(normName)) {
    weights.martialArts += 3;
  }

  const archetype = getDominantArchetype(weights);
  return {
    weights,
    archetype,
    quip: getClassQuip(entry)
  };
}

function buildClassEntry(rawDoc, { pack = null, isWorldItem = false, excludedPacks = new Set(), excludedUuids = new Set() }) {
  const sys = rawDoc.system ?? {};
  const sourceObj = sys.source ?? {};
  const rules = sourceObj.rules ?? "";
  const hd = sys.hd?.denomination ?? "d8";
  const spellcasting = sys.spellcasting?.progression ?? "none";
  const spellAbility = sys.spellcasting?.ability ?? "";
  const identifier = sys.identifier || normalizeKey(rawDoc.name);
  const packId = pack ? pack.collection : "world";
  const packLabel = pack
    ? `${pack.metadata?.label ?? pack.collection}`
    : "Monde (Classes personnalisées)";
  const sourceLabel = sourceObj.book || packLabel;

  const baseEntry = {
    uuid: rawDoc.uuid,
    id: rawDoc._id ?? rawDoc.id,
    name: rawDoc.name,
    identifier,
    normIdentifier: normalizeKey(identifier),
    normName: normalizeKey(rawDoc.name),
    img: rawDoc.img || "icons/svg/mystery-man.svg",
    packId,
    packLabel,
    sourceLabel,
    rules,
    hd,
    spellcasting,
    spellAbility,
    isWorldItem,
    excluded: excludedPacks.has(packId) || excludedUuids.has(rawDoc.uuid)
  };

  const inferred = inferProfileForClass(baseEntry);
  return {
    ...baseEntry,
    weights: inferred.weights,
    archetype: inferred.archetype,
    quip: inferred.quip
  };
}

function getSourcePriority(entry) {
  if (entry.isWorldItem) return 40;
  if (entry.rules === "2024") return 30;
  if (entry.packId.startsWith("dnd5e.")) return 10;
  return 25;
}

export function deduplicateClasses(entries) {
  const byKey = new Map();
  for (const entry of entries) {
    const key = entry.normIdentifier || entry.normName || entry.uuid;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, entry);
      continue;
    }
    const existingPrio = getSourcePriority(existing);
    const candidatePrio = getSourcePriority(entry);
    if (candidatePrio > existingPrio) {
      byKey.set(key, entry);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

export async function discoverAllClasses({ includeExcluded = false } = {}) {
  const excludedPacksList = game.settings.get(MODULE_ID, "excludedPacks") ?? [];
  const excludedUuidsList = game.settings.get(MODULE_ID, "excludedClassUuids") ?? [];
  const excludedPacks = new Set(Array.isArray(excludedPacksList) ? excludedPacksList : []);
  const excludedUuids = new Set(Array.isArray(excludedUuidsList) ? excludedUuidsList : []);

  const rawEntries = [];
  const packCounts = new Map();

  // 1. World classes (hors classes débiles)
  const worldClasses = game.items?.filter(
    (i) => i.type === "class" && !i.flags?.[MODULE_ID]?.isTrollClass
  ) ?? [];
  for (const item of worldClasses) {
    const entry = buildClassEntry(item, {
      pack: null,
      isWorldItem: true,
      excludedPacks,
      excludedUuids
    });
    rawEntries.push(entry);
  }
  if (worldClasses.length > 0) {
    packCounts.set("world", {
      packId: "world",
      label: "Monde (Items de campagne)",
      packageTitle: game.world?.title ?? "Monde",
      count: worldClasses.length,
      excluded: excludedPacks.has("world")
    });
  }

  // 2. All Item compendiums (PHB 2024, Eberron, Tasha, homebrew modules, etc.)
  const itemPacks = game.packs?.filter(
    (p) => p.metadata?.type === "Item" && p.collection !== TROLL_PACK_ID
  ) ?? [];
  for (const pack of itemPacks) {
    try {
      const index = await pack.getIndex({
        fields: [
          "type",
          "system.identifier",
          "system.hd.denomination",
          "system.spellcasting.progression",
          "system.spellcasting.ability",
          "system.source",
          "flags.module-lumiel"
        ]
      });
      const classDocs = index.filter(
        (doc) => doc.type === "class" && !doc.flags?.[MODULE_ID]?.isTrollClass
      );
      if (classDocs.length === 0) continue;

      packCounts.set(pack.collection, {
        packId: pack.collection,
        label: pack.metadata?.label ?? pack.collection,
        packageTitle: pack.metadata?.packageName ?? "",
        count: classDocs.length,
        excluded: excludedPacks.has(pack.collection)
      });

      for (const doc of classDocs) {
        const entry = buildClassEntry(doc, {
          pack,
          isWorldItem: false,
          excludedPacks,
          excludedUuids
        });
        rawEntries.push(entry);
      }
    } catch (err) {
      console.warn(`${MODULE_ID} | Impossible d'indexer le compendium ${pack.collection}:`, err);
    }
  }

  const allClasses = rawEntries.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const activeEntries = includeExcluded
    ? allClasses
    : allClasses.filter((entry) => !entry.excluded);
  const deduplicatedClasses = deduplicateClasses(activeEntries);

  return {
    allClasses,
    deduplicatedClasses,
    packsSummary: Array.from(packCounts.values()).sort((a, b) => a.label.localeCompare(b.label, "fr")),
    updatedAt: Date.now()
  };
}

export async function refreshAndCacheClasses() {
  const result = await discoverAllClasses({ includeExcluded: false });
  const cachePayload = {
    allClasses: result.allClasses,
    deduplicatedClasses: result.deduplicatedClasses,
    packsSummary: result.packsSummary,
    updatedAt: result.updatedAt
  };
  if (game.user?.isGM) {
    await game.settings.set(MODULE_ID, "discoveredClassesCache", cachePayload);
  }
  return cachePayload;
}

export async function getAvailableClassesForQuiz() {
  const excludedPacks = new Set(game.settings.get(MODULE_ID, "excludedPacks") ?? []);
  const excludedUuids = new Set(game.settings.get(MODULE_ID, "excludedClassUuids") ?? []);
  const cached = game.settings.get(MODULE_ID, "discoveredClassesCache");

  if (cached?.allClasses?.length) {
    const filtered = cached.allClasses
      .map((c) => ({
        ...c,
        excluded: excludedPacks.has(c.packId) || excludedUuids.has(c.uuid)
      }))
      .filter((c) => !c.excluded);
    return deduplicateClasses(filtered);
  }

  const discovered = await discoverAllClasses({ includeExcluded: false });
  return discovered.deduplicatedClasses;
}

export async function resolveClassItemData(uuid) {
  if (!uuid) return null;

  try {
    const localDoc = await fromUuid(uuid);
    if (localDoc && localDoc.type === "class") {
      return localDoc.toObject();
    }
  } catch (err) {
    console.warn(`${MODULE_ID} | Lecture locale impossible pour ${uuid}, bascule sur requête MJ:`, err);
  }

  const activeGM = game.users?.find((u) => u.isGM && u.active);
  if (!activeGM) {
    ui.notifications?.error(game.i18n.localize("LUMIEL.Notifications.NoGmOnline"));
    return null;
  }

  try {
    const itemData = await activeGM.query(QUERY_FETCH_CLASS, { uuid }, { timeout: 15000 });
    return itemData ?? null;
  } catch (err) {
    console.error(`${MODULE_ID} | Erreur query ${QUERY_FETCH_CLASS}:`, err);
    return null;
  }
}
