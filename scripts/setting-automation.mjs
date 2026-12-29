import {entryForPower} from "../../swade-better-powers/scripts/powers-data.mjs";
import {effectApplicationData} from "../../swade-better-effects/scripts/effects.mjs";
import {effectTemplate, replaceEffect} from "./effects.mjs";
import {rollResult} from "./healing.mjs";
import {EFFECTS, ID, POWERS, TEMPLATES, activeEffects, dialog, escape, flag, post, queue, report, requireOwner, selectedActor, skill, slug} from "./shared.mjs";

const serial = queue();
const itemKey = item => flag(item,"key") ?? slug(item?.name);
const owned = (actor,type,key) => actor?.items.some(item=>item.type===type && itemKey(item)===key);
const options = entries => entries.map(([key,label])=>`<option value="${escape(key)}">${escape(label)}</option>`).join("");
const select = (key,label,entries) => `<label>${escape(label)} <select name="${key}">${options(entries)}</select></label>`;
const number = (key,label,value,min=0) => `<label>${escape(label)} <input name="${key}" type="number" min="${min}" step="1" value="${value}" required></label>`;
const ask = (title,content,label="Apply") => dialog().prompt({window:{title},content,rejectClose:false,
  ok:{label,callback:(_event,button)=>new FormData(button.form)}});
const castContext = message => game.modules.get(POWERS).api.getCastContext(message);
const tags = actor => game.modules.get(EFFECTS).api.getFlags(actor);
const anima = power => slug(entryForPower(power)?.trait || power.system.actions?.trait)==="anima-shaping";

function commandingAlly(message,actor) {
  const token = game.scenes.get(message.speaker.scene)?.tokens.get(message.speaker.token) ?? actor.token;
  if (!token?.parent || !token.disposition) return false;
  const {grid,tokens} = token.parent;
  return tokens.some(ally=>ally.actor && ally.actor!==actor && ally.level===token.level && ally.disposition===token.disposition &&
    !ally.actor.statuses.has("incapacitated") && owned(ally.actor,"edge","courage") &&
    grid.measurePath([ally.getCenterPoint(),token.getCenterPoint()]).distance<=
      (owned(ally.actor,"edge","command-presence")?10:5)*grid.distance);
}

export async function configureFetish(actor = selectedActor()) {
  requireOwner(actor);
  const edge = actor.itemTypes.edge.find(item=>itemKey(item)==="potent-fetish");
  if (!edge) throw new Error("This character needs Potent Fetish.");
  const prior = flag(edge,"fetish") ?? {};
  const powers = actor.itemTypes.power.filter(anima);
  const items = actor.items.filter(item=>item.system.equippable || ["weapon","shield","armor"].includes(item.type));
  if (powers.length<2 || !items.length) throw new Error("Assign two powers to Anima Shaping and add an equippable fetish item first.");
  const form = await ask("Configure Potent Fetish",`<p>Choose two different Anima Shaping powers. Equip the selected item when it is held or prominently displayed.</p>
    ${select("item","Fetish",items.map(item=>[item.id,item.name]).sort(([a],[b])=>Number(b===prior.item)-Number(a===prior.item)))}
    ${powers.map(power=>`<label><input type="checkbox" name="power" value="${power.id}" ${prior.powers?.includes(power.id)?"checked":""}> ${escape(power.name)}</label>`).join(" ")}`,"Save Fetish");
  if (!form) return;
  const selected = form.getAll("power").filter(id=>powers.some(power=>power.id===id));
  if (selected.length!==2) throw new Error("Select exactly two different Anima Shaping powers.");
  await edge.setFlag(ID,"fetish",{item:form.get("item"),powers:selected});
}

const natureBond = actor=>actor?.itemTypes.edge.find(item=>itemKey(item)==="nature-bond");

export async function configureNatureBond(edge) {
  requireOwner(edge.actor);
  const prior = flag(edge,"natureBond") ?? {};
  const powers = edge.actor.itemTypes.power.filter(anima);
  const modes = prior.mode ? `<p>Specialization: ${prior.mode==="attuned"?"Attuned":"Beast Master"}.</p>` :
    `<fieldset><legend>Choose one ability</legend>
      <label><input type="radio" name="bond" value="attuned" checked> Attuned</label>
      <label><input type="radio" name="bond" value="beast-master"> Beast Master</label>
    </fieldset>`;
  const attunement = prior.mode==="beast-master"?"":`<fieldset><legend>Attuned · Choose two Anima Shaping powers</legend>
    ${powers.map(power=>`<label><input type="checkbox" name="power" value="${power.id}" ${prior.powers?.includes(power.id)?"checked":""}> ${escape(power.name)}</label>`).join("") || "Assign your powers to Anima Shaping first."}
    </fieldset>`;
  const form = await ask("Configure Nature Bond",`${modes}${attunement}
    <p>With Beast Master, open <strong>Link Companion</strong> on each owned Beast Master Edge and identify that companion.</p>`,"Save Nature Bond");
  if (!form) return;
  await serial(edge.actor.uuid,async()=>{
    if (!edge.actor.items.has(edge.id)) return;
    const mode = flag(edge,"natureBond")?.mode ?? form.get("bond");
    if (!["attuned","beast-master"].includes(mode)) throw new Error("Choose a Nature Bond specialization.");
    const chosen = [...new Set(form.getAll("power"))].filter(id=>edge.actor.items.get(id)?.type==="power" && anima(edge.actor.items.get(id)));
    if (mode==="attuned" && chosen.length!==2) throw new Error("Select exactly two different Anima Shaping powers.");
    await edge.setFlag(ID,"natureBond",{mode,powers:mode==="attuned"?chosen:[]});
  });
}

export async function linkBeastCompanion(edge) {
  const actor = edge.actor;
  requireOwner(actor);
  if (flag(natureBond(actor),"natureBond")?.mode!=="beast-master") return;
  const candidates = new Map([...game.actors,...Array.from(canvas.tokens?.controlled ?? [],token=>token.actor)]
    .filter(companion=>companion?.type==="npc" && companion.isOwner && companion.uuid!==actor.uuid)
    .map(companion=>[companion.uuid,companion]));
  if (!candidates.size) throw new Error("Import or select an owned NPC to link as the animal companion.");
  const form = await ask("Link Beast Master Companion",`<p>Choose the companion acquired with this Edge. Nature Bond makes that actor a Wild Card.</p>
    ${select("companion","Companion",[["","Choose a companion"],...[...candidates].map(([uuid,entry])=>[uuid,entry.name]).sort((a,b)=>a[1].localeCompare(b[1]))])}`,"Link Companion");
  if (!form) return;
  const companion = candidates.get(form.get("companion"));
  if (!companion || !companion.isOwner) throw new Error("Choose a companion you own.");
  await companion.update({"system.wildcard":true});
  await edge.setFlag(ID,"beastCompanion",companion.uuid);
}

const spentCastRerolls = actor=>[...flag(actor,"fetishRerolls") ?? [],...flag(actor,"settingCastRerolls") ?? []];

function rerollChoice(message) {
  const actor = message.speakerActor;
  const roll = message.significantRoll;
  if (!actor?.isOwner || !message.isContentVisible || !(message.isAuthor || game.user.isGM) || !roll?.isRerollable || message.isCritfail) return null;
  const cast = castContext(message);
  const power = cast && actor.items.find(item=>item.uuid===cast.itemUuid && item.type==="power");
  if (cast?.id && power && anima(power) && (cast.successes ?? Number(roll.total>=(cast.targetNumber ?? 4)))===0) {
    const bond = flag(natureBond(actor),"natureBond");
    const natureKey = `nature-bond-${cast.id}`;
    if (bond?.mode==="attuned" && bond.powers.includes(power.id) && !spentCastRerolls(actor).includes(natureKey)) {
      return {actor,roll,key:natureKey,label:"Nature Bond",perCast:true};
    }
    const edge = actor.itemTypes.edge.find(entry=>itemKey(entry)==="potent-fetish");
    const setup = flag(edge,"fetish");
    const fetish = actor.items.get(setup?.item);
    if (setup?.powers.includes(power.id) && fetish && Number(fetish.system.equipStatus)>=3 && Number(fetish.system.quantity ?? 1)>0) {
      return {actor,roll,key:`fetish-${cast.id}`,label:"Potent Fetish",perCast:true};
    }
  }
  const context = game.modules.get(EFFECTS).api.getRollContext(message);
  if (!context) return null;
  const active = tags(actor);
  const hasRoll = key => (context.roll ?? []).includes(key);
  const name = slug(context.skill?.name);
  const fortune = activeEffects(actor).find(effect=>effect.flags[EFFECTS]?.tags?.some(tag=>["allods-fortune","allods-fortune-raise"].includes(tag)));
  if (fortune) return {actor,roll,key:message.id,label:"Fortune",fortune,
    bonus:fortune.flags[EFFECTS].tags.includes("allods-fortune-raise")?2:0};
  if (owned(actor,"edge","take-the-hit") && (hasRoll("soak") || hasRoll("knockout-blow"))) return {actor,roll,key:message.id,label:"Take the Hit!"};
  const combat = game.combats.find(entry=>entry.started && entry.getCombatantsByActor(actor).length);
  const memory = combat && cast && owned(actor,"edge","good-memory-improved") && `good-memory-${combat.id}`;
  if (memory && !spentCastRerolls(actor).includes(memory)) return {actor,roll,key:memory,label:"Good Memory+",perCast:true};
  if (roll.total>=(roll.targetNumber ?? 4)) return null;
  const duty = combat && owned(actor,"edge","remember-your-duty") && hasRoll("imperial-duty") && `imperial-duty-${combat.id}`;
  if (duty && !spentCastRerolls(actor).includes(duty)) return {actor,roll,key:duty,label:"Remember Your Duty!",perCast:true};
  if (hasRoll("fear") && commandingAlly(message,actor)) return {actor,roll,key:message.id,label:"Courage"};
  const actorFlagsAtRoll = context.attacker ?? active;
  if (name==="stealth" && (actorFlagsAtRoll.includes("allods-boots-of-elvenkind")
    || actorFlagsAtRoll.includes("allods-cloak-of-elvenkind") && actorFlagsAtRoll.includes("hood-up"))) {
    return {actor,roll,key:message.id,label:"Elfinkind"};
  }
  if (name==="notice" && active.includes("allods-eyes-of-the-eagle") && hasRoll("sight")) return {actor,roll,key:message.id,label:"Eyes of the Eagle"};
  if (hasRoll("evasion") && active.includes("allods-ring-of-evasion")) return {actor,roll,key:message.id,label:"Ring of Evasion"};
  return null;
}

async function spendReroll(message) {
  const current = rerollChoice(message);
  if (!current) return;
  const {actor,key} = current;
  await serial(actor.uuid,async()=>{
    const choice = rerollChoice(message);
    if (choice?.key!==key || flag(message,"freeSettingReroll")) return;
    const spent = flag(actor,"settingCastRerolls") ?? [];
    if (choice.perCast && spentCastRerolls(actor).includes(key)) return;
    if ((await rollResult(choice.roll,message)).critical) return;
    const source = Roll.fromData(choice.roll.toJSON());
    source.rerollMode = "free";
    if (choice.bonus) {
      source.options.modifiers = [...(source.options.modifiers ?? []),{label:"Fortune",value:choice.bonus}];
      source.terms.push(new foundry.dice.terms.OperatorTerm({operator:"+"}),
        new foundry.dice.terms.StringTerm({term:String(choice.bonus),options:{flavor:"Fortune"}}));
    }
    const next = await source.reroll();
    if (choice.perCast) await actor.setFlag(ID,"settingCastRerolls",[...spent.slice(-99),key]);
    await message.setFlag(ID,"freeSettingReroll",key);
    try {
      await next.toMessage({speaker:message.speaker,flavor:message.flavor,flags:foundry.utils.deepClone(message.flags),
        whisper:message.whisper,blind:message.blind},{messageMode:message.getFlag("swade","messageMode") ?? game.settings.get("core","messageMode")});
      if (choice.fortune) await choice.fortune.delete();
    } catch (error) {
      await message.unsetFlag(ID,"freeSettingReroll");
      if (choice.perCast) await actor.setFlag(ID,"settingCastRerolls",spent);
      throw error;
    }
  });
}

export async function resolveMirrorImage(actor = selectedActor()) {
  requireOwner(actor);
  const effect = activeEffects(actor).find(effect=>flag(effect,"family")==="mirror-image");
  if (!effect || effect.parent!==actor) throw new Error("Apply Mirror Image from the cast card first.");
  const choice = await ask("Mirror Image",select("attack","Attack result",[
    ["hit","Hit"],["critical-success","Critical success"],["miss","Miss"],["critical-failure","Critical failure"]]),"Resolve Images");
  if (!choice) return;
  await serial(actor.uuid,async()=>{
    if (!effect.active || !actor.effects.has(effect.id)) return;
    const count = Number(flag(effect,"mirrorImages") ?? 3);
    const attack = choice.get("attack");
    if (attack==="critical-failure") return;
    const roll = attack==="miss" ? null : await new Roll(count===3?"1d4":"1d6").evaluate();
    const hitsActor = roll && roll.total<=(count===3?1:count===2?2:3);
    const imageLost = !hitsActor;
    const hit = hitsActor || attack==="critical-success";
    const text = `Mirror Image · ${hit?"Resolve damage against the caster":"The caster takes no damage"} · ${count-Number(imageLost)} images left`;
    if (roll) await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:text});
    else await post(actor,`<p>${text}</p>`);
    if (imageLost && count===1) await effect.delete();
    else if (imageLost) await effect.setFlag(ID,"mirrorImages",count-1);
  });
}

export async function useItemRule(item, target = item?.actor) {
  const actor = target?.actor ?? target;
  requireOwner(item?.actor);
  requireOwner(actor);
  const data = flag(item,"gearRule");
  if (!data) throw new Error("This item has no linked Allods effect.");
  const key = itemKey(item);
  await serial(actor.uuid,async()=>{
    const existing = actor.effects.filter(effect=>flag(effect,"gearRule")===key);
    if (!data.duration && existing.some(effect=>effect.active)) return actor.deleteEmbeddedDocuments("ActiveEffect",existing.map(effect=>effect.id));
    const template = await effectTemplate(`gear-${key}`);
    const source = effectApplicationData(template.effects.contents[0],template.uuid);
    const timed = data.duration.match(/^([\dd+ ]+) (hour|minute|round)s?$/i);
    if (timed) {
      const duration = await new Roll(timed[1]).evaluate();
      const double = data.drug && (owned(actor,"edge","drug-fiend") || owned(actor,"edge","logan-s-loophole"));
      source.duration = {value:duration.total*(double?2:1),units:`${timed[2]}s`,expiry:timed[2]==="round"?"turnEnd":"turnStart"};
    }
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect",[source]);
    if (effect && existing.length) await actor.deleteEmbeddedDocuments("ActiveEffect",existing.map(entry=>entry.id));
  });
}

const radiationProfiles = [["Increased",1440,1440],["High",240,240],["Extreme",60,60],["Superextreme",10,null],["Overwhelming",1,10]];
const radiationOptions = profiles=>profiles.map(([label])=>[label,label]);

async function radiationHealing(edge) {
  const actor = edge.actor;
  const form = await ask(edge.name,select("level","Current background",radiationOptions(radiationProfiles.filter(([, ,time])=>time))),"Roll Natural Healing");
  if (!form) return;
  const [, ,minutes] = radiationProfiles.find(([name])=>name===form.get("level"));
  await serial(actor.uuid,async()=>{
    const last = flag(actor,"radiationHealingAt");
    if (last!=null && game.time.worldTime-last<minutes*60) throw new Error(`At this background, wait ${minutes} minutes between checks.`);
    const roll = await actor.rollAttribute("vigor",{flavour:"Radiation Healing",effectFlags:["natural-healing","astral"]});
    if (!roll) return;
    const result = await rollResult(roll);
    await actor.update({[`flags.${ID}.radiationHealingAt`]:game.time.worldTime,
      "system.wounds.value":Math.max(0,Math.min(actor.system.wounds.max,actor.system.wounds.value+(result.critical?1:result.raise?-2:result.success?-1:0)))});
  });
}

async function radiationBlast(edge) {
  const actor = edge.actor;
  const capacity = Math.min(6,Number(actor.system.attributes.vigor.die.sides));
  const target = [...game.user.targets][0];
  const charges = Number(flag(actor,"radiationCharges") ?? 0);
  const form = await ask(edge.name,`<p>Stored charges ${charges}/${capacity}. To release one, confirm skin-to-skin contact with a single targeted creature.</p>
    ${select("action","Action",[["store","Record exposure"],["release","Release charge"]])}
    ${select("level","Exposure background",radiationOptions(radiationProfiles))}${number("minutes","Minutes of exposure",0)}
    <label><input type="checkbox" name="contact"> Skin-to-skin contact confirmed</label>`);
  if (!form) return;
  return serial(actor.uuid,async()=>{
    const count = Number(flag(actor,"radiationCharges") ?? 0);
    if (form.get("action")==="store") {
      const [,minutes] = radiationProfiles.find(([name])=>name===form.get("level"));
      const stored = Math.min(capacity,count+Math.floor(Number(form.get("minutes"))/minutes));
      await actor.setFlag(ID,"radiationCharges",stored);
      return ui.notifications.info(`${stored}/${capacity} Radiation Blast charges.`);
    }
    if (!count || !target?.actor || game.user.targets.size!==1 || !form.has("contact")) throw new Error("Store a charge and confirm contact with exactly one target first.");
    requireOwner(target.actor);
    const attack = await actor.rollAttribute("vigor",{flavour:edge.name,effectFlags:["astral","radiation-blast"]});
    if (!attack) return;
    const defence = await target.actor.rollAttribute("vigor",{flavour:`Resist ${edge.name}`,effectFlags:["astral","resistance"]});
    if (!defence) return;
    const [source,result] = await Promise.all([rollResult(attack),rollResult(defence)]);
    await actor.update({[`flags.${ID}.radiationCharges`]:count-1,[`flags.${ID}.radiationBlastAt`]:game.time.worldTime});
    if (!source.success || !result.critical && result.total>=source.total) return;
    const damage = new CONFIG.Dice.DamageRoll("3d6x",actor.getRollData());
    game.modules.get(EFFECTS).api.tagRoll(damage,["astral","radiation-blast"],{actor,targetUuids:[target.document.uuid]});
    await damage.evaluate();
    await target.actor.setFlag(ID,"manaRads",Number(flag(target.actor,"manaRads") ?? 0)+damage.total);
    await damage.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:`${edge.name} · Astral`,
      flags:{swade:{ap:0,targets:[{name:target.name,uuid:target.document.uuid}]},[EFFECTS]:{context:damage.options[EFFECTS]}}});
  });
}

async function radiationBroadcast(edge) {
  const last = flag(edge.actor,"radiationBlastAt");
  const background = last!=null && game.time.worldTime-last<86400 ? "Minor" : "Mild";
  const region = await game.modules.get(TEMPLATES).api.placeTemplate(edge,"large");
  if (region?.setFlag && region.isOwner) await region.setFlag(ID,"manaBackground",background);
  if (region) await post(edge.actor,`<p>${edge.name} · ${background} mana background. Use Mana-Radiation Exposure when recording time in the region.</p>`);
}

async function spiritFit(item) {
  const actor = item.actor;
  const shaping = skill(actor,"Anima Shaping");
  if (!shaping) throw new Error("Add Anima Shaping before making this check.");
  const roll = await actor.rollSkill(shaping.id,{flavour:"Spirit’s Fit · Session check",rerollable:false});
  if (!roll) return;
  const result = await rollResult(roll);
  if (!result.success) await actor.update({"system.bennies.value":Math.max(0,actor.system.bennies.value-(result.critical?2:1))});
}

async function gallowsHumour(edge) {
  const actor = edge.actor;
  const eloquence = skill(actor,"Eloquence");
  if (!eloquence) throw new Error("Add Eloquence before making a Gallows Humour Fear check.");
  const setup = await ask(edge.name,number("modifier","Fear modifier",0,-20),"Roll Eloquence");
  if (!setup) return;
  const modifier = Number(setup.get("modifier"));
  const roll = await actor.rollSkill(eloquence.id,{flavour:"Gallows Humour · Fear",
    additionalMods:modifier ? [{label:"Fear",value:modifier}] : [],effectFlags:["fear"]});
  if (!roll) return;
  const result = await rollResult(roll);
  if (result.raise) await post(actor,"<p><strong>Gallows Humour</strong> · Allies making the same Fear check gain +1 Support. Apply it to those rolls.</p>");
}

async function toggleRage(edge) {
  const actor = edge.actor;
  const active = actor.effects.find(effect=>flag(effect,"rage"));
  if (active) return active.delete();
  return replaceEffect(actor,"rage");
}

async function terminalIllness(item) {
  const actor = item.actor;
  requireOwner(actor);
  if (!await dialog().confirm({window:{title:"Terminal Illness · Session Start",},content:"<p>Draw once for this character at the start of the session.</p>",
    yes:{label:"Draw Session Card"},no:{label:"Cancel"},rejectClose:false})) return;
  await serial(actor.uuid,async()=>{
    const roll = await new Roll("1d54").evaluate();
    const joker = roll.total>52, rank = 1+(roll.total-1)%13;
    const face = !joker && rank>=11;
    const template = await effectTemplate("terminal-illness-symptomatic");
    const prior = actor.effects.filter(effect=>effect.flags[EFFECTS]?.templateUuid===template.uuid);
    if (face) await replaceEffect(actor,"terminal-illness-symptomatic");
    else if (prior.length) await actor.updateEmbeddedDocuments("ActiveEffect",prior.map(effect=>({_id:effect.id,disabled:true})));
    if (joker && actor.bennies>0) {
      const max = Math.max(0,actor._source.system.bennies.max-1);
      await actor.update({"system.bennies.max":max,"system.bennies.value":Math.max(0,Math.min(max,actor.bennies-1))});
      await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:"Terminal Illness · Joker · one Benny permanently lost"});
    } else await roll.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:joker?
      "Terminal Illness · Joker · the GM sets the character’s final moment this session":face?
      `Terminal Illness · ${["Jack","Queen","King"][rank-11]} · −1 to Trait rolls this session`:"Terminal Illness · no symptoms this session"});
  });
}

const controls = {"potent-fetish":["Configure Potent Fetish",item=>configureFetish(item.actor)],
  "nature-bond":["Configure Nature Bond",configureNatureBond],
  "gallows-humour":["Roll Fear with Eloquence",gallowsHumour],
  "radiation-healing":["Radiation Healing",radiationHealing],"radiation-blast":["Radiation Blast",radiationBlast],
  "radiation-broadcast":["Place Radiation Broadcast",radiationBroadcast],"spirit-s-fit-major":["Resolve Session Check",spiritFit],
  rage:["Toggle Rage",toggleRage],"terminally-ill-major":["Draw Session Card",terminalIllness]};

export function installSettingAutomation() {
  Hooks.on("getHeaderControlsApplicationV2",(app,entries)=>{
    const item = app.document;
    const key = itemKey(item);
    const control = key==="beast-master" && flag(natureBond(item.actor),"natureBond")?.mode==="beast-master"
      ? ["Link Companion",linkBeastCompanion] : controls[key];
    if (!control || !item?.actor?.isOwner || item.documentName!=="Item") return;
    entries.push({action:"allodsSettingRule",icon:"fa-solid fa-wand-sparkles",label:control[0],onClick:()=>void control[1](item).catch(report)});
  });
  Hooks.on("createItem",(edge,_options,userId)=>{
    if (userId!==game.user.id || edge.type!=="edge" || itemKey(edge)!=="beast-master" ||
        flag(natureBond(edge.actor),"natureBond")?.mode!=="beast-master" || flag(edge,"beastCompanion")) return;
    void linkBeastCompanion(edge).catch(report);
  });
  Hooks.on("renderChatMessageHTML",(message,html)=>{
    const choice = rerollChoice(message);
    const footer = html.querySelector(".swade-roll-message .roll-interaction");
    if (!choice || !footer || flag(message,"freeSettingReroll") || (choice.perCast && spentCastRerolls(choice.actor).includes(choice.key))) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Free Reroll · ${choice.label}`;
    button.addEventListener("click",()=>void spendReroll(message).then(()=>{button.disabled=true;}).catch(report));
    footer.after(button);
  });
  Hooks.on("swadePreRollSkill",settingModifiers);
  Hooks.on("swadePreRollAttribute",settingModifiers);
  Hooks.on("swadeRollDamage",(actor,item,roll,modifiers,options)=>{
    if (owned(actor,"edge","tooth-and-nail") && actor.system.wounds.value>0) modifiers.push({label:"Tooth and Nail",value:actor.system.wounds.value});
  });
}

function settingModifiers(actor,trait,_roll,modifiers,options = {}) {
  const active = tags(actor);
  const flags = options.effectFlags ?? [];
  const labelMatches = (modifier,key) => modifier.label===key || modifier.label===game.i18n.localize(key);
  if (active.includes("allods-heartstopper")) {
    const map = modifiers.find(modifier=>labelMatches(modifier,"SWADE.MAP"));
    if (map?.value<0) map.value = Math.min(0,map.value+2);
  }
  if (active.includes("allods-night-vision")) {
    const illum = CONFIG.SWADE.rollModifiers.illumination.modifiers;
    for (const modifier of modifiers) if ([illum.dim,illum.dark].some(level=>level && labelMatches(modifier,level.label))) modifier.value = 0;
  }
  if (active.includes("allods-magistim") && options.item?.type==="power" && /biokinesis|psionics|applied-wizardry|intuitive-shaping|spellsword|esper/.test(slug(options.item.system.arcane))) {
    modifiers.push({label:"Magistim",value:1});
  }
  if (flags.includes("physical-fatigue")) {
    const relief = Math.max(0,...active.filter(tag=>tag.startsWith("allods-painkiller-")).map(tag=>Number(tag.split("-").at(-1))||0));
    const fatigue = modifiers.find(modifier=>labelMatches(modifier,"SWADE.Fatigue"));
    if (relief && fatigue?.value<0) fatigue.value = Math.min(0,fatigue.value+relief);
  }
  if (Number(actor.system.wounds?.value)>=3 && flags.includes("not-escaping-fatal-danger")) {
    const penalty = owned(actor,"hindrance","fear-of-death-major")?-4:owned(actor,"hindrance","fear-of-death-minor")?-2:0;
    if (penalty) modifiers.push({label:"Fear of Death",value:penalty});
  }
  if (owned(actor,"edge","fast-and-silent") && slug(trait?.name)==="stealth") {
    const running = modifiers.find(modifier=>labelMatches(modifier,"SWADE.Running"));
    if (running?.value<0) running.value = 0;
  }
}
