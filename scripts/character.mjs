import {queueActor} from "../../swade-better-powers/scripts/spellcasting.mjs";
import {EFFECTS, ID, POWERS, activeEffects, dialog, effectData, escape, flag, report, requireOwner, rollFlag, row, selectedActor, skill, slug} from "./shared.mjs";

const flags = `flags.${POWERS}.spellcastingEntries`;
const attributes = {Healing:"smarts", Intimidation:"spirit", Notice:"smarts", Stealth:"agility", Survival:"smarts"};

export async function grantSkill(actor, name, attribute, sides, increase = false, source) {
  const current = skill(actor, name);
  if (!current) {
    await actor.createEmbeddedDocuments("Item", [{...source,name,type:"skill",folder:null,img:source?.img ?? "systems/swade/assets/icons/skill.svg",
      system:{...source?.system,attribute, swid:source?.system?.swid || slug(name), die:{sides,modifier:0}}}]);
  } else {
    const old = current._source.system.die;
    const next = increase ? Math.min(12, old.sides+2) : Math.max(sides, old.sides);
    if (next !== old.sides || (increase && old.sides === 12)) {
      await current.update({"system.die.sides":next,
        ...(increase && old.sides===12 ? {"system.die.modifier":old.modifier+1} : {})});
    }
  }
}

const fallback = {
  "fast-healer":["edge","Gain +2 on natural healing Vigor rolls. Check every three days."],
  outsider:["hindrance","Influencing people outside your ancestry incurs −2 Eloquence. The Major version also limits legal rights."],
  mean:["hindrance","Apply −1 to Eloquence."],
  small:["hindrance","Size is reduced by 1.",[row("system.stats.size",-1)]],
  "danger-sense":["edge","Resolve the Notice check when surprised or ambushed."],
  alertness:["edge","Gain +2 Notice.",[row("@Skill{Notice}[system.die.modifier]",2)]],
  scavenger:["edge","Confirm any useful item scavenged with the GM."],
  yellow:["hindrance","Subtract 2 from Fear checks.",[row("system.stats.globalMods.trait",-2,"add",rollFlag("fear"))]],
  greedy:["hindrance","Resolve temptations involving wealth or valuables at the table."],
  arrogant:["hindrance","Roleplay the character’s need to demonstrate superiority."],
  "all-thumbs":["hindrance","Resolve the Hindrance when handling complex machinery."],
  brawny:["edge","Increase Size and encumbrance by one step.",[row("system.stats.size",1),row("system.attributes.strength.encumbranceSteps",1)]]
};
const grantRules = {
  "fast-healer":[row("system.stats.globalMods.trait",2,"add",rollFlag("natural-healing"))],
  outsider:[row("@Skill{Eloquence}[system.die.modifier]",-2,"add",rollFlag("other-ancestry"))],
  mean:[row("@Skill{Eloquence}[system.die.modifier]",-1)]
};

export async function coreGrant(actor, label, ancestry) {
  const name = label.replace(/ \((Minor|Major)\)$/, "");
  const key = slug(name);
  const major = label.endsWith("(Major)") || name === "Vow";
  const minor = label.endsWith("(Minor)") || name === "Greedy";
  const owned = actor.items.find(existing => ["edge","hindrance"].includes(existing.type) &&
    [existing.system.swid,existing.name].some(value=>slug(value)===key) && (!(major || minor) || existing.system.isMajor === major));
  if (owned) {
    if (ancestry && grantRules[key]) {
      const fromCore = {"fast-healer":"system.attributes.vigor.die.modifier",outsider:"@Skill{Persuasion}[system.die.modifier]",
        mean:"@Skill{Persuasion}[system.die.modifier]"}[key];
      const original = owned.effects.find(effect=>slug(effect.name)===key && effect.system.changes.length===1 && effect.system.changes[0].key===fromCore);
      if (original) {
        const mapped = effectData(name,{transfer:true,rules:grantRules[key]});
        await original.update({"system.changes":mapped.system.changes,[`flags.${EFFECTS}`]:mapped.flags[EFFECTS]});
      }
    }
    const rules = ancestry && (grantRules[key] ?? fallback[key]?.[2]);
    if (rules?.length && !owned.effects.size) await owned.createEmbeddedDocuments("ActiveEffect",[effectData(name,{transfer:true,rules})]);
    return;
  }
  const libraries = ["swade-core-rules.swade-edges","swade-core-rules.swade-hindrances","swade-fantasy-companion.swade-fc-edges",
    "swade.edges","swade.hindrances"];
  let source;
  for (const key of libraries) {
    const pack = game.packs.get(key);
    if (!pack?.visible) continue;
    const index = await pack.getIndex();
    const hit = index.find(entry => slug(entry.name)===slug(name));
    if (!hit) continue;
    source = (await pack.getDocument(hit._id)).toObject();
    break;
  }
  if (!source && ancestry && fallback[key]) {
    const [type,description,rules = []] = fallback[key];
    source = {type,name,img:type==="edge"?"icons/svg/upgrade.svg":"icons/svg/downgrade.svg",
      system:{swid:key,description:`<p>${description}</p>`},effects:rules.length?[effectData(name,{transfer:true,rules})]:[]};
  }
  if (!source) return label;
  if (source.type === "hindrance" && (major || minor || ["arrogant","yellow"].includes(key))) {
    const severe = major || key==="arrogant" || key==="yellow";
    Object.assign(source.system,{major:severe,severity:severe?"major":"minor"});
  }
  if (ancestry) {
    source.flags ??= {};
    source.flags[ID] = {...source.flags[ID],ancestryGrant:ancestry.id};
    if (grantRules[key]) source.effects = [effectData(name,{transfer:true,rules:grantRules[key]})];
    else if (!source.effects?.length && fallback[key]?.[2]?.length) source.effects = [effectData(name,{transfer:true,rules:fallback[key][2]})];
  }
  await actor.createEmbeddedDocuments("Item",[source]);
}

async function grantCoreFeatures(actor, grants, ancestry) {
  const missing = [];
  for (const grant of grants) {
    const unavailable = await coreGrant(actor,grant,ancestry);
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

export async function ancestryFeatures(ancestry) {
  const actor = ancestry.actor;
  const data = flag(ancestry,"ancestry");
  if (!actor?.isOwner || !data) return;
  return queueActor(actor,async()=>{
    if (!actor.items.has(ancestry.id)) return;
    const floors = Object.fromEntries(Object.entries(data.startingAttributes ?? {}).filter(([key,sides])=>
      actor._source.system.attributes[key].die.sides < sides).map(([key,sides])=>[`system.attributes.${key}.die.sides`,sides]));
    if (Object.keys(floors).length) await actor.update(floors);
    for (const [name,sides] of Object.entries(data.startingSkills ?? {})) await grantSkill(actor,name,attributes[name],sides);
    await grantCoreFeatures(actor,data.grants ?? [],ancestry);
  });
}

async function refreshAncestry(ancestry) {
  const key = flag(ancestry,"key");
  const pack = game.packs.get(`${ID}.ancestries`);
  const index = await pack?.getIndex({fields:[`flags.${ID}.key`]});
  const entry = index?.find(item=>flag(item,"key")===key);
  const source = entry && await pack.getDocument(entry._id);
  if (!source) return;
  await ancestry.setFlag(ID,"ancestry",flag(source,"ancestry"));
  for (const original of source.effects) {
    const existing = ancestry.effects.find(effect=>flag(effect,"ancestryRule")===key ||
      effect.name===source.name && effect.transfer && effect.flags[EFFECTS]?.itemEffect);
    if (!existing) continue;
    const {system,flags} = original.toObject();
    await existing.update({system,flags});
  }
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
    if (flag(ancestry,"ancestry")) await refreshAncestry(ancestry);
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
  Hooks.on("deleteItem",(item,_options,userId)=>{
    if (userId!==game.user.id || !flag(item,"ancestry") || !item.actor?.isOwner) return;
    const granted = item.actor.items.filter(owned=>flag(owned,"ancestryGrant")===item.id);
    if (granted.length) void item.actor.deleteEmbeddedDocuments("Item",granted.map(owned=>owned.id)).catch(report);
  });
  Hooks.on("swadeBetterEffectsEquipmentFlags",(actor,flags)=>{
    const edge = actor.itemTypes.edge?.find(item=>[item.name,item.system.swid].some(value=>slug(value)==="brawny"));
    if (edge && (!edge.effects.size || edge.effects.some(effect=>effect.active))) flags.push("allods-active-brawny");
  });
  Hooks.on("preCreateItem", item => {
    const profile = flag(item,"background");
    if (profile && item.system.isArcaneBackground && ["orc","half-orc"].includes(flag(item.actor?.ancestry,"key")) &&
        !profile.traits.some(trait=>["anima-shaping","light-shaping"].includes(slug(trait.name)))) {
      ui.notifications.warn(`${item.actor.ancestry.name} can only take backgrounds that use Anima Shaping or Light Shaping.`);
      return false;
    }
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
  const visionPenalty = (actor,penalty) => {
    if (!actor) return penalty;
    const matching = Array.from(actor.allApplicableEffects()).filter(effect=>effect.active).flatMap(effect=>effect.flags[EFFECTS]?.tags ?? []);
    if (matching.includes("allods-deep-kobold") && !matching.includes("cannot-hear") && !matching.includes("silenced") &&
        !game.modules.get(EFFECTS).api.getFlags(actor).some(tag=>["cannot-hear","silenced","deaf"].includes(tag))) return 0;
    const penumbral = matching.includes("allods-penumbral-vision");
    const sensitive = matching.includes("allods-light-sensitive");
    if (sensitive && penalty===0) return -1;
    if (sensitive && penalty===-2) return 0;
    if (sensitive && penalty===-4) return penumbral?0:-1;
    return penalty<0 && penumbral ? Math.min(0,penalty+2) : penalty;
  };
  Hooks.on("swadeBetterCombatIlluminationPenalty",(actor,penalty,_source,_target,result)=>{
    result.value = visionPenalty(actor,penalty);
  });
  const vision = (actor,_trait,roll,modifiers,options={}) => {
    if (options.betterCombatAutomaticIllumination) return;
    const illumination = CONFIG.SWADE.rollModifiers.illumination.modifiers;
    const labels = Object.entries(illumination).flatMap(([key,mod])=>[[mod.label,key],[game.i18n.localize(mod.label),key]]);
    if (options.effectFlags?.includes("sight") && options.effectFlags.includes("bright-light") && visionPenalty(actor,0)<0) {
      const legacy = activeEffects(actor).some(effect=>effect.flags[EFFECTS]?.tags?.includes("allods-light-sensitive") && effect.system.changes.length);
      if (!legacy) modifiers.push({label:"Light Sensitive",value:-1});
    }
    for (const modifier of modifiers) {
      const level = labels.find(([label])=>modifier.label===label)?.[1];
      if (!level || modifier.value>=0) continue;
      modifier.value = visionPenalty(actor,Number(modifier.value));
    }
  };
  Hooks.on("swadePreRollSkill",vision);
  Hooks.on("swadePreRollAttribute",vision);
}
