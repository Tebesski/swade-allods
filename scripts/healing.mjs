import {criticalFailure} from "../../swade-better-effects/scripts/roll-outcomes.mjs";
import {expendGear} from "./gear-consumption.mjs";
import {gearQueue} from "./gear-state.mjs";
import {ID, POWERS, activeEffects, dialog, effectData, escape, flag, post, queue,
  requireOwner, selectedActor, selectedTargets, skill, slug} from "./shared.mjs";

const serial = queue();
const names = {mundane:"Mundane Healing", healing:"Magical Healing", recovery:"Accelerated Recovery"};
const effectNames = {
  mundane:"Mundane Healing Cooldown", healing:"Magical Healing Immunity", recovery:"Accelerated Recovery Immunity"
};
const wounds = patient => patient.system.wounds.value;
const effectsFor = (patient, mode, practitioner) => activeEffects(patient).filter(effect =>
  flag(effect,"treatment") === mode && (mode!=="mundane" || !flag(effect,"practitioner") || flag(effect,"practitioner")===practitioner.uuid));
const mod = (label,value) => ({label,value});
const firstRoll = message => message?.rolls.find(roll=>!roll.isCritFailConfirmationRoll);
const rollMessage = roll => game.messages.get(roll?.messageId ?? roll?.options?.messageId);
const checkCooldown = (patient, mode, practitioner) => {
  if (effectsFor(patient,mode,practitioner).length) throw new Error(`${patient.name} has ${effectNames[mode]}. Disable or remove the effect to allow treatment early.`);
};

export async function rollResult(roll, message = rollMessage(roll)) {
  const initial = firstRoll(message) ?? roll;
  if (message?.speakerActor?.isWildcard === false && !initial.groupRoll && criticalFailure(initial) &&
      initial.terms[0]?.dice?.length === 1 && !message.rolls.some(r=>r.isCritFailConfirmationRoll)) {
    await CONFIG.Dice.TraitRoll.confirmCritfail(message);
  }
  const evaluated = firstRoll(message) ?? roll;
  const critical = criticalFailure(evaluated) && !message?.rolls.some(r=>r.isCritFailConfirmationRoll && r.total!==1);
  const total = evaluated.total + (Number(message?.flags?.["swade-tools"]?.gmmod) || 0);
  const tn = Number(evaluated.targetNumber) || 4;
  return {total,critical,success:!critical && total>=tn,raise:!critical && total>=tn+4};
}

async function review(actor, patient, label, original, summarize, {spend = async () => {}} = {}) {
  let roll = original;
  let message = rollMessage(roll);
  while (true) {
    const result = await rollResult(roll, message);
    const state = result.critical ? "Critical failure" : result.raise ? "Raise" : result.success ? "Success" : "Failure";
    const buttons = [{action:"apply",label:"Apply Result",default:true}];
    if (!result.critical) {
      buttons.push({action:"free",label:"Free Reroll"},
        {action:"benny",label:"Benny Reroll",disabled:actor.bennies<1});
    }
    if (game.user.isGM && !result.success) buttons.push({action:"override",label:"Apply as Success"},{action:"raised",label:"Apply as Raise"});
    const choice = await dialog().wait({window:{title:`${label} · ${patient.name}`},
      content:`<p>${escape(actor.name)} rolled <strong>${result.total}</strong>. ${state}.</p><p>${summarize(result)}</p>`,
      buttons,rejectClose:false});
    if (!choice) return null;
    if (choice==="apply") { await spend(result); return result; }
    if (choice==="override" || choice==="raised") {
      const override = {...result,critical:false,success:true,raise:choice==="raised"};
      await spend(override);
      return override;
    }
    if (choice==="benny" && !await actor.spendBenny()) continue;
    roll.rerollMode = choice==="benny" ? "benny" : "free";
    if (choice==="benny") roll.applyReroll?.(actor);
    roll = await roll.reroll();
    message = await roll.toMessage({speaker:message?.speaker ?? ChatMessage.getSpeaker({actor}),
      flavor:message?.flavor ?? label,...(message ? {flags:message.flags,whisper:message.whisper,blind:message.blind} : {})});
  }
}

const numField = (key,label,max = 0,value = 0) =>
  `<div class="form-group"><label for="allods-${key}">${label}</label><input id="allods-${key}" name="${key}" type="number" step="1" ${max ? `min="0" max="${max}"` : ""} value="${value}"></div>`;
const box = (key,label, enabled = true) => enabled ? `<label><input type="checkbox" name="${key}"> ${label}</label><br>` : "";
const number = (form,key) => Math.trunc(Number(form.get(key))) || 0;
const count = (form,key,max) => Math.min(max,Math.max(0,number(form,key)));
const steadyHandsLimit = actor => Math.max(0,-actor.calcWoundPenalties()-(actor.system.woundsOrFatigue?.ignored ?? 0));
const healingPenalty = patient => Math.max(0,...activeEffects(patient).map(effect=>Number(flag(effect,"manaStage")) || 0)
  .filter(stage=>stage>=2));

function baseImmunity(mode, patient) {
  const die = patient.system.attributes.vigor.die;
  if (mode==="mundane") return 24;
  if (mode==="recovery") return Math.max(1,5-Math.floor(die.sides/2));
  const rank = Math.max(1,Math.floor((die.sides-2)/2) + Math.max(0,die.modifier ?? 0));
  return Math.max(0,5-rank);
}

async function configuration(actor, patients, mode, powers) {
  const [patient] = patients;
  const multiple = powers.length>1;
  const tech = mode==="mundane";
  const recovery = mode==="recovery";
  const summary = patients.map(p=>`${escape(p.name)} (${wounds(p)} Wounds)`).join(", ");
  const capacity = Math.floor(actor.system.attributes.smarts.die.sides/2);
  const triage = actor.itemTypes.edge?.some(edge=>slug(edge.name)==="triage");
  const time = tech ? "<p>Confirm access to suitable equipment, a facility and sufficient time. Each medic can try once per patient per 24 hours.</p>"
    : recovery ? "<p>Confirm the patient is within Touch range and outside the Golden Hour, or take Extended Window. Treatment uses 120 minutes before Expedite.</p>"
    : "<p>Confirm the patient is within Touch range and eligible under the Golden Hour, or take Extended Window. Treatment uses 20 minutes per Wound before modifiers.</p>";
  const diet = tech ? numField("facility","Equipment or Facility Modifier") +
    (triage && patients.length>capacity ? numField("capacity","Concurrent Capacity with Triage",100,patients.length) : "")
    : (multiple ? `<div class="form-group"><label>Power and Casting Entry</label><select name="power">${powers.map(p=>
      `<option value="${p.id}">${escape(p.name)} · ${escape(p.system.arcane || "General")}</option>`).join("")}</select></div>` : "") +
      (baseImmunity(mode,patient)>0 ? numField("intensive",`Intensive Care PP (base immunity ${baseImmunity(mode,patient)}h)`,
        Math.max(1,baseImmunity(mode,patient)-(recovery?1:0))) : "") +
      numField("expedite",recovery ? "Expedite PP (30 min each)" : "Rapid Triage PP (10 min each)",
        recovery?3:Math.max(1,2*wounds(patient)-1)) +
      (recovery ? box("interoception","Interoception (+1 PP). Waive the self-treatment penalty.",actor.uuid===patient.uuid)
        : box("complicated","Complicated Operation (+2 PP)") + (steadyHandsLimit(actor)>0 ? numField("hands","Steady Hands PP",steadyHandsLimit(actor)) : "") +
          box("greater","Greater Healing (+3 PP)")) + box("extended","Extended Window (+1 PP)");
  return dialog().prompt({window:{title:names[mode]},position:{width:560},
    content:`<p><strong>${summary}</strong></p>${time}${diet}`,
    ok:{label:tech?"Start Treatment":"Review Cost and Treatment Time",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
}

async function treatmentRoll(actor, patient, extra, {patientPenalty = false, steady = 0, facility = 0} = {}) {
  const conditions = [mod("Patient Wounds",patientPenalty ? -wounds(patient) : 0),
    mod("Steady Hands",Math.min(steady,steadyHandsLimit(actor))),
    mod("Equipment or Facility",facility),mod("Mana-Sickness",-healingPenalty(patient))].filter(entry=>entry.value);
  return actor.rollSkill(skill(actor,"Healing")?.id,{flavour:`${extra} · ${patient.name}`,
    additionalMods:conditions,effectFlags:["healing","medical"]});
}

const healed = (result, criticalWound) => result.critical ? Number(criticalWound) : result.raise ? -2 : result.success ? -1 : 0;
const preview = (delta,hours) => `Wounds change by ${delta}. ${hours ? `Next treatment in ${hours} hours of world time.` : ""}`;
function cooldownData(patient, actor, mode, hours) {
  const label = mode==="mundane" ? `${effectNames[mode]} (${actor.name})` : effectNames[mode];
  return effectData(label,{duration:{value:hours,units:"hours"},tags:[`allods-${mode}-immunity`],
    description:`<p>${escape(patient.name)} can receive this treatment again when the effect expires. Disable or remove the effect to reopen treatment.</p>`,
    metadata:{treatment:mode, ...(mode==="mundane" ? {practitioner:actor.uuid} : {})}});
}

async function applyTreatment(actor, patient, mode, delta, hours) {
  checkCooldown(patient,mode,actor);
  const before = wounds(patient);
  const cap = patient.system.wounds.max;
  const after = Math.min(cap,Math.max(0,before+delta));
  const source = hours ? {...cooldownData(patient,actor,mode,hours),_id:foundry.utils.randomID(),
    start:CONFIG.ActiveEffect.documentClass.getEffectStart()} : null;
  if (source) {
    const old = patient.effects.filter(effect=>flag(effect,"treatment")===mode &&
      (mode!=="mundane" || flag(effect,"practitioner")===actor.uuid));
    const keep = patient.effects.filter(effect=>!old.includes(effect)).map(effect=>effect.toObject());
    await patient.update({effects:[...keep,source],"system.wounds.value":after});
  } else if (before!==after) await patient.update({"system.wounds.value":after});
  if (delta>0 && before>=cap && !patient.statuses.has("incapacitated")) await patient.toggleActiveEffect("incapacitated",{active:true});
  await post(actor,`<p><strong>${names[mode]} · ${escape(patient.name)}</strong> · Wounds ${before} → ${after}.${hours ? ` Cooldown ${hours} hours.` : ""}</p>`);
}

async function magicalTreatment(actor, patient, mode, power, form) {
  const recovery = mode==="recovery";
  const baseline = baseImmunity(mode,patient);
  const intensive = count(form,"intensive",Math.max(0,baseline-(recovery?1:0)));
  const speed = count(form,"expedite",recovery?3:Math.max(0,2*wounds(patient)-1));
  const greater = !recovery && form.has("greater");
  const complicated = !recovery && form.has("complicated") && !greater;
  const hands = recovery || greater ? 0 : count(form,"hands",steadyHandsLimit(actor));
  const self = patient.uuid===actor.uuid;
  const interoception = recovery && self && form.has("interoception");
  const sizeCost = recovery ? 0 : Math.max(0,patient.system.stats.size-2);
  const pp = power.system.pp + sizeCost + intensive + speed*Number(!greater) + Number(form.has("extended"))
    + 3*Number(greater) + 2*Number(complicated) + hands + Number(interoception);
  const time = greater ? `${wounds(patient)} action(s)` : `${recovery ? 120-30*speed : Math.max(10,wounds(patient)*20-10*speed)} minutes`;
  const hours = baseline-intensive;
  const noPP = game.modules.get(POWERS).api.usesNoPowerPoints(power);
  const pool = power.system.arcane || "general";
  const available = () => Number(actor.system.powerPoints?.[pool]?.value ?? 0);
  if (!noPP && available()<pp) throw new Error(`This treatment requires ${pp} Power Points in ${pool}.`);
  const trait = power.system.actions.trait;
  const configured = skill(actor,trait);
  const attribute = Object.hasOwn(CONFIG.SWADE.attributes,trait);
  if (!configured && !attribute) throw new Error(`Train ${trait || "the casting skill"} and assign the power to its spellcasting entry first.`);
  if (!await dialog().confirm({window:{title:names[mode]},
    content:`<p>Confirm ${time} of treatment and the patient’s eligibility. ${noPP ? `No Power Points activation penalty: −${Math.ceil(pp/2)}.` : `Power Point cost: ${pp}.`}</p>`,
    yes:{label:"Roll Activation"},no:{label:"Cancel"},rejectClose:false})) return;
  const additionalMods = [...power.traitModifiers];
  if (recovery && self && !interoception) additionalMods.push(mod("Self-Treatment",-2));
  const options = {item:power,sbsPowerCost:pp,allodsTreatment:true,flavour:`${names[mode]} · ${patient.name}`,additionalMods};
  const roll = attribute ? await actor.rollAttribute(trait,options) : await actor.rollSkill(configured.id,options);
  if (!roll) return;
  const cast = await review(actor,patient,"Review Activation",roll,
    result=>result.success ? (!self && result.total+2<=patient.system.stats.parry.value ?
      "Activation succeeds. The Touch delivery check fails against Parry." : "Continue to treatment.")
      : "The power fails to activate.",{spend:async result=>{
      if (noPP) return;
      const cost = result.success ? pp : 1;
      if (available()<cost) throw new Error(`The ${pool} pool no longer has enough Power Points.`);
      await actor.update({[`system.powerPoints.${pool}.value`]:available()-cost});
    }});
  if (!cast?.success) return;
  if (!self && cast.total+2<=patient.system.stats.parry.value) {
    await post(actor,`<p>${names[mode]} activates, but Touch delivery (${cast.total}+2) fails against ${escape(patient.name)}’s Parry ${patient.system.stats.parry.value}.</p>`);
    return;
  }
  const woundDelta = result => healed(result,recovery);
  if (greater) {
    await applyTreatment(actor,patient,mode,woundDelta(cast),hours);
    return;
  }
  const bonus = cast.raise ? 4 : 2;
  const treatment = recovery ? await patient.rollAttribute("vigor",{flavour:`Natural Healing · ${patient.name}`,
    additionalMods:[mod(names.recovery,bonus),mod("Mana-Sickness",-healingPenalty(patient))].filter(entry=>entry.value),
    effectFlags:["healing","natural-healing"]})
    : await treatmentRoll(actor,patient,names.healing,{patientPenalty:!complicated,steady:hands});
  if (!treatment) {
    await applyTreatment(actor,patient,mode,0,hours);
    return;
  }
  const result = await review(recovery?patient:actor,patient,recovery?"Review Natural Healing":"Review Healing",treatment,
    result=>preview(woundDelta(result),hours));
  if (result) await applyTreatment(actor,patient,mode,woundDelta(result),hours);
}

export async function heal(mode, actor = selectedActor(), targetActors = selectedTargets(), {item,salve} = {}) {
  requireOwner(actor);
  if (!Object.hasOwn(names,mode)) throw new Error("Choose a treatment mode.");
  const patients = [...new Map(targetActors.map(patient=>[patient.uuid,patient])).values()];
  if (!patients.length || mode!=="mundane" && patients.length!==1) throw new Error("Target the patient. Mundane Healing can treat multiple patients.");
  if (patients.some(patient=>!patient.isOwner || !patient.system.wounds)) throw new Error("Use a GM or user who owns every patient.");
  if (patients.some(patient=>wounds(patient)<1)) throw new Error("Each patient needs at least one Wound.");
  const key = mode==="recovery" ? "accelerated-recovery" : "healing";
  const availablePowers = (actor.itemTypes.power ?? []).filter(power => flag(power,"key")===key || slug(power.name)===key);
  const powers = item && availablePowers.includes(item) ? [item] : availablePowers;
  if (mode!=="mundane" && !powers.length) throw new Error(`Add the Allods ${names[mode]} power to the practitioner's spellcasting entry.`);
  for (const patient of patients) checkCooldown(patient,mode,actor);
  const capacity = Math.floor(actor.system.attributes.smarts.die.sides/2);
  const triage = actor.itemTypes.edge?.some(edge=>slug(edge.name)==="triage");
  if (mode==="mundane" && !triage && patients.length>capacity) throw new Error(`This medic can treat ${capacity} patients concurrently.`);
  const form = await configuration(actor,patients,mode,powers);
  if (!form) return;
  if (mode==="mundane" && patients.length>Math.max(capacity,number(form,"capacity"))) throw new Error("The selected patients exceed the medic’s Triage capacity.");
  const power = powers.find(candidate=>candidate.id===form.get("power")) ?? powers[0];
  await serial(`practitioner:${actor.uuid}`,async()=>{
    for (const patient of patients) await serial(`patient:${patient.uuid}`,async()=>{
      checkCooldown(patient,mode,actor);
      if (!wounds(patient)) return;
      if (mode!=="mundane") return magicalTreatment(actor,patient,mode,power,form);
      const roll = await treatmentRoll(actor,patient,salve?"Mundane Healing with salve":names.mundane,
        {facility:number(form,"facility")+(salve?2:0)});
      if (!roll) return;
      if (salve) await gearQueue(actor.uuid,()=>expendGear(salve));
      const result = await review(actor,patient,names.mundane,roll,result=>preview(healed(result,true),24));
      if (result) await applyTreatment(actor,patient,mode,healed(result,true),24);
    });
  });
}

export function installHealingHooks() {
  const tag = (_actor,_trait,roll,_mods,options) => {
    if (options.allodsTreatment) roll.options[ID] = {treatment:true};
  };
  Hooks.on("swadePreRollSkill",tag);
  Hooks.on("swadePreRollAttribute",tag);
  Hooks.on("renderApplicationV2",(app,root)=>{
    if (app.ctx?.roll?.options?.[ID]?.treatment) root.querySelector(".sbs-casting-modifiers")?.remove();
  });
}
