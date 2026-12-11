import {queueActor} from "../../swade-better-powers/scripts/spellcasting.mjs";
import {EFFECTS, ID, POWERS, activeEffects, dialog, escape, flag, report, requireOwner, selectedActor, skill, slug} from "./shared.mjs";

const flags = `flags.${POWERS}.spellcastingEntries`;
const attributes = {Healing:"smarts", Intimidation:"spirit", Notice:"smarts", Stealth:"agility", Survival:"smarts"};

async function grantSkill(actor, name, attribute, sides, increase = false) {
  const current = skill(actor, name);
  if (!current) {
    await actor.createEmbeddedDocuments("Item", [{name,type:"skill",img:"systems/swade/assets/icons/skill.svg",
      system:{attribute, swid:slug(name), die:{sides,modifier:0}}}]);
  } else {
    const old = current._source.system.die;
    const next = increase ? Math.min(12, old.sides+2) : Math.max(sides, old.sides);
    if (next !== old.sides || (increase && old.sides === 12)) {
      await current.update({"system.die.sides":next,
        ...(increase && old.sides===12 ? {"system.die.modifier":old.modifier+1} : {})});
    }
  }
}

async function coreGrant(actor, label) {
  const name = label.replace(/ \((Minor|Major)\)$/, "");
  const major = label.endsWith("(Major)") || name === "Vow";
  const minor = label.endsWith("(Minor)") || name === "Greedy";
  const owned = actor.items.find(existing => ["edge","hindrance"].includes(existing.type) && slug(existing.name)===slug(name) &&
    (!(major || minor) || existing.system.isMajor === major));
  if (owned) return;
  const libraries = ["swade-core-rules.swade-edges","swade-core-rules.swade-hindrances","swade.edges","swade.hindrances"];
  for (const key of libraries) {
    const pack = game.packs.get(key);
    if (!pack?.visible) continue;
    const index = await pack.getIndex();
    const hit = index.find(entry => slug(entry.name)===slug(name));
    if (!hit) continue;
    const source = (await pack.getDocument(hit._id)).toObject();
    if (source.type === "hindrance" && (major || minor)) Object.assign(source.system,{major,severity:major?"major":"minor"});
    await actor.createEmbeddedDocuments("Item",[source]);
    return;
  }
  return label;
}

async function grantCoreFeatures(actor, grants) {
  const missing = [];
  for (const grant of grants) {
    const unavailable = await coreGrant(actor,grant);
    if (unavailable) missing.push(unavailable);
  }
  if (missing.length) ui.notifications.warn(`Add these features from your rules library: ${missing.join(", ")}.`);
}

export function provisionBackground(edge, {restore = false, traitIndex, theory} = {}) {
  const actor = edge.actor;
  const background = flag(edge,"background");
  if (!actor?.isOwner || !background?.traits?.length) return Promise.resolve();
  return queueActor(actor, async () => {
    if (!actor.items.has(edge.id)) return;
    const entries = actor.flags[POWERS]?.spellcastingEntries ?? {};
    const removed = actor.flags[POWERS]?.removedSpellcastingSources ?? [];
    const existing = Object.values(entries).find(entry => entry.sources?.includes(edge.id));
    const configuring = traitIndex !== undefined || theory !== undefined;
    if (!restore && !configuring && (existing || removed.includes(edge.id))) return existing;
    const name = existing?.name ?? edge.name;
    const arcane = existing?.arcane ?? edge.name;
    const id = existing?.id ?? foundry.utils.randomID();
    const trait = background.traits[traitIndex ?? flag(edge,"castingTrait") ?? 0] ?? background.traits[0];
    const unified = theory ?? flag(edge,"unifiedTheory") ?? false;
    const pp = unified ? 10 : background.points;
    const updates = {
      [`${flags}.${id}`]:{...existing,id,name,arcane,trait:trait.name,attribute:trait.attribute,
        noPowerPoints:existing?.noPowerPoints ?? background.noPP,sources:[...new Set([...(existing?.sources ?? []),edge.id])]}
    };
    const pool = actor._source.system.powerPoints?.[arcane];
    if (!pool || theory !== undefined && theory !== Boolean(flag(edge,"unifiedTheory"))) {
      const difference = pool ? pp-(flag(edge,"unifiedTheory") ? 10 : background.points) : pp;
      const max = Math.max(0,(pool?.max ?? 0)+difference);
      updates[`system.powerPoints.${arcane}`] = {max,value:Math.min(max,Math.max(0,(pool?.value ?? 0)+difference))};
    }
    if (removed.includes(edge.id)) updates[`flags.${POWERS}.removedSpellcastingSources`] = removed.filter(source => source !== edge.id);
    await actor.update(updates);
    const changedTrait = existing && existing.trait !== trait.name;
    const initialized = flag(edge,"initialized");
    const innateTrait = flag(edge,"innateTrait");
    const grantInnate = background.innate && (background.traits.length===1 || traitIndex!==undefined);
    if (grantInnate && (!innateTrait || innateTrait===trait.name && restore)) {
      await grantSkill(actor,trait.name,trait.attribute,4,!innateTrait);
      await edge.setFlag(ID,"innateTrait",trait.name);
    } else if (grantInnate && innateTrait && changedTrait) {
      ui.notifications.info(`${edge.name} already granted Innate Talent for ${innateTrait}. Review the skill dice if switching.`);
    }
    const powerUpdates = (actor.itemTypes.power ?? []).filter(power=>power.system.arcane===arcane && power.system.actions.trait!==trait.name)
      .map(power=>({_id:power.id,"system.actions.trait":trait.name}));
    if (powerUpdates.length) await actor.updateEmbeddedDocuments("Item",powerUpdates);
    await edge.update({[`flags.${ID}.initialized`]:true,[`flags.${ID}.castingTrait`]:traitIndex ?? flag(edge,"castingTrait") ?? 0,
      [`flags.${ID}.unifiedTheory`]:unified});
    if (!initialized || restore) await grantCoreFeatures(actor,background.grants);
    return updates[`${flags}.${id}`];
  });
}

async function ancestryFeatures(ancestry) {
  const actor = ancestry.actor;
  const data = flag(ancestry,"ancestry");
  if (!actor?.isOwner || !data) return;
  for (const [name,sides] of Object.entries(data.startingSkills ?? {})) await grantSkill(actor,name,attributes[name],sides);
  await grantCoreFeatures(actor,data.grants);
}

export async function restore(actor = selectedActor()) {
  requireOwner(actor);
  const entries = (actor.itemTypes.edge ?? []).filter(edge => flag(edge,"background"));
  for (const edge of entries) {
    const data = flag(edge,"background");
    const choices = data.traits.length > 1 || data.choices.length > 0;
    if (!choices) { await provisionBackground(edge,{restore:true}); continue; }
    const trait = flag(edge,"castingTrait") ?? 0;
    const theory = Boolean(flag(edge,"unifiedTheory"));
    const dataForm = await dialog().prompt({window:{title:edge.name},
      content:(data.traits.length > 1 ? `<div class="form-group"><label>Arcane skill</label><select name="trait">${data.traits.map((choice,i)=>
        `<option value="${i}" ${i===trait?"selected":""}>${escape(choice.name)}</option>`).join("")}</select></div>` : "") +
        (data.choices.length ? `<label><input type="checkbox" name="theory" ${theory?"checked":""}> Unified Magical Theory</label>` : ""),
      ok:{label:"Save casting entry",callback:(_event, button)=>new FormData(button.form)},rejectClose:false});
    if (!dataForm) continue;
    await provisionBackground(edge,{restore:true,traitIndex:dataForm.has("trait") ? Number(dataForm.get("trait")) : undefined,
      theory:data.choices.length ? dataForm.has("theory") : undefined});
  }
  for (const ancestry of actor.itemTypes.ancestry ?? []) {
    await ancestryFeatures(ancestry);
    for (const grant of ancestry.system.grants ?? []) {
      const document = await fromUuid(grant.uuid);
      if (!document || actor.items.some(owned => owned.type===document.type && owned.system.swid===document.system.swid)) continue;
      await actor.createEmbeddedDocuments("Item",[document.toObject()]);
    }
  }
  const rulePacks = {ancestry:"ancestries",edge:"edges",hindrance:"hindrances",ability:"mutations"};
  for (const item of actor.items) {
    const key = flag(item,"key");
    if (!key || !rulePacks[item.type]) continue;
    const pack = flag(item,"background") ? "backgrounds" : rulePacks[item.type];
    const source = game.packs.get(`${ID}.${pack}`);
    const index = await source.getIndex({fields:[`flags.${ID}.key`]});
    const original = index.find(entry=>flag(entry,"key")===key);
    if (!original) continue;
    const document = await source.getDocument(original._id);
    const missing = document.effects.filter(effect=>!item.effects.some(owned=>owned.name===effect.name));
    if (missing.length) await item.createEmbeddedDocuments("ActiveEffect",missing.map(effect=>effect.toObject()));
  }
  ui.notifications.info(`Character features reviewed for ${actor.name}.`);
}

export function installCharacterHooks() {
  const provision = item => {
    if (flag(item,"background") && item.system.isArcaneBackground) void provisionBackground(item).catch(report);
    if (flag(item,"ancestry")) void ancestryFeatures(item).catch(report);
  };
  Hooks.on("createItem",(item,_options,userId)=>{if (userId===game.user.id && item.actor) provision(item);});
  Hooks.on("createActor",(actor,_options,userId)=>{
    if (userId===game.user.id) for (const item of actor.items) provision(item);
  });
  Hooks.on("preCreateItem", item => {
    if (item.type==="power" && item.actor && /^Key Spellcasting Attribute\b/i.test(item.system.range)) {
      const entry = Object.values(item.actor.flags[POWERS]?.spellcastingEntries ?? {}).find(entry=>entry.arcane===item.system.arcane);
      const attributes = {agility:"@agi",smarts:"@sma",spirit:"@spi",strength:"@str",vigor:"@vig"};
      const range = attributes[entry?.attribute];
      if (range && !/\bmile\b/i.test(item.system.range)) {
        item.updateSource({"system.range":item.system.range.replace(/^Key Spellcasting Attribute/i,range)});
      }
    }
    const key = flag(item,"key");
    if (!flag(item,"background") || !item.actor?.itemTypes.edge?.some(edge=>flag(edge,"key")===key)) return;
    ui.notifications.warn(`${item.actor.name} already has ${item.name}.`);
    return false;
  });
}

export function installVisionHooks() {
  const vision = (actor,_trait,_roll,modifiers) => {
    const matching = activeEffects(actor).flatMap(effect=>effect.flags[EFFECTS]?.tags ?? []);
    const penumbral = matching.includes("allods-penumbral-vision");
    const sensitive = matching.includes("allods-light-sensitive");
    if (!penumbral && !sensitive) return;
    const illumination = CONFIG.SWADE.rollModifiers.illumination.modifiers;
    const labels = Object.entries(illumination).flatMap(([key,mod])=>[[mod.label,key],[game.i18n.localize(mod.label),key]]);
    for (const modifier of modifiers) {
      const level = labels.find(([label])=>modifier.label===label)?.[1];
      if (!level || modifier.value>=0) continue;
      const value = sensitive && level==="dim" ? 0 : sensitive && level==="dark" ? -1 : Number(modifier.value);
      modifier.value = Math.min(0,value+(penumbral?2:0));
    }
  };
  Hooks.on("swadePreRollSkill",vision);
  Hooks.on("swadePreRollAttribute",vision);
}
