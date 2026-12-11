import {effectApplicationData} from "../../swade-better-effects/scripts/effects.mjs";
import {EFFECTS, ID, activeEffects, dialog, effectData, escape, flag, post, queue, requireOwner,
  selectedActor, selectedTargets} from "./shared.mjs";
import {rollResult} from "./healing.mjs";

const serial = queue();
const index = () => game.packs.get(`${ID}.effects`).getIndex({fields:[`flags.${ID}.key`]});
export async function effectTemplate(key) {
  const found = (await index()).find(entry=>flag(entry,"key")===key);
  if (!found) throw new Error(`Missing Allods effect: ${key}.`);
  return game.packs.get(`${ID}.effects`).getDocument(found._id);
}

export async function replaceEffect(actor, key, matches = () => false) {
  requireOwner(actor);
  const item = await effectTemplate(key);
  const data = item.effects.map(effect=>({...effectApplicationData(effect,item.uuid),_id:foundry.utils.randomID()}));
  const keep = actor.effects.filter(effect=>effect.flags[EFFECTS]?.templateUuid!==item.uuid && !matches(effect))
    .map(effect=>effect.toObject());
  return actor.update({effects:[...keep,...data]});
}

export async function applyEffect(actors = selectedTargets()) {
  if (!actors.length) actors = Array.from(canvas.tokens?.controlled ?? [],token=>token.actor).filter(Boolean);
  if (!actors.length && game.user.character) actors = [game.user.character];
  if (!actors.length) throw new Error("Target or control at least one token.");
  actors.forEach(requireOwner);
  const options = (await index()).filter(item=>flag(item,"key")).sort((a,b)=>a.name.localeCompare(b.name));
  const key = await dialog().prompt({window:{title:"Restore or Replace Effect"},
    content:`<div class="form-group"><label>Allods Effect</label><select name="effect">${options.map(entry=>
      `<option value="${flag(entry,"key")}">${escape(entry.name)}</option>`).join("")}</select></div>`,
    ok:{label:"Apply to Selected Actors",callback:(_event,button)=>button.form.elements.effect.value},rejectClose:false});
  if (!key) return;
  for (const actor of new Map(actors.map(actor=>[actor.uuid,actor])).values()) {
    const family = key.replace(/-raise$/,"");
    const matches = effect=>Boolean(flag(effect,"manaStage") && key.startsWith("mana-sickness-")) ||
      (["blessing","mind-shake","relief-numb","paralysis","weakening-ground"].includes(family) &&
        [family,`${family}-raise`].includes(flag(effect,"family")));
    await replaceEffect(actor,key,matches);
  }
}

const backgrounds = ["None","Minor","Mild","Increased","High","Extreme","Superextreme","Overwhelming"];
const rates = [0,1/28800,1/3600,1/600,1/60,1/6,1,2];
const field = (name,label,value,min=0) => `<div class="form-group"><label>${label}</label><input name="${name}" type="number" value="${value}" step="any" min="${min}"></div>`;

export async function expose(actor = selectedActor()) {
  requireOwner(actor);
  const data = await dialog().prompt({window:{title:"Mana-Radiation Exposure"},
    content:`<p>${escape(actor.name)} has ${Number(flag(actor,"manaRads") ?? 0).toFixed(2)} mRads.</p>
      <div class="form-group"><label>Mana background</label><select name="background">${backgrounds.map((label,i)=>
        `<option value="${i}" ${i===4?"selected":""}>${label}</option>`).join("")}</select></div>
      ${field("minutes","Minutes exposed (1 round = 0.1 min)",1)}
      <label><input type="checkbox" name="suit"> Anti-Mana Suit (divide exposure by six)</label>
      <label><input type="checkbox" name="accept"> Accept the full background (Blessings or Radiation Broadcast)</label>`,
    ok:{label:"Record Exposure",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
  if (!data) return;
  const tags = game.modules.get(EFFECTS).api.getFlags(actor);
  const mutant = actor.itemTypes.edge ?? [];
  const blessing = mutant.some(edge=>flag(edge,"key")==="blessings-o-the-astral");
  const broadcast = mutant.some(edge=>flag(edge,"key")==="radiation-broadcast");
  const mutantReduction = data.has("accept")?0:blessing&&broadcast?3:blessing||broadcast?2:0;
  const tolerant = Math.max(tags.includes("allods-astral-tolerant")?1:0,mutantReduction);
  const sensitive = tags.includes("allods-astral-intolerant-major") ? 2 : tags.includes("allods-astral-intolerant-minor") ? 1 : 0;
  const background = Number(data.get("background"));
  const level = background ? Math.min(7,Math.max(0,background-tolerant+sensitive)) : 0;
  const minutes = Math.max(0,Number(data.get("minutes"))||0);
  const gain = level ? minutes*60*rates[level]/(data.has("suit") ? 6 : 1) : 0;
  await serial(actor.uuid,async()=>{
    const total = (Number(flag(actor,"manaRads")) || 0)+gain;
    await actor.setFlag(ID,"manaRads",total);
    await post(actor,`<p>${escape(actor.name)} absorbed exposure worth ${gain.toFixed(2)} mRads. Current exposure ${total.toFixed(2)} mRads.</p>`);
  });
}

export async function manaDamage(actor = selectedActor()) {
  requireOwner(actor);
  const stage = Math.max(0,...activeEffects(actor).map(effect=>Number(flag(effect,"manaStage"))||0));
  if (stage<2) throw new Error("This actor has no active Mana-Sickness stage that deals damage.");
  const period = 24 / 2**(stage-2);
  const target = canvas.tokens?.controlled.find(token=>token.actor===actor)?.document
    ?? actor.token ?? actor.getActiveTokens(false,true)[0];
  if (!await dialog().confirm({window:{title:"Mana-Sickness Damage"},
    content:`<p>Confirm ${period} hours have passed since the last scheduled Stage ${stage} damage event. Roll ${stage}d6 astral damage against ${escape(actor.name)}.</p>`,
    yes:{label:"Roll Astral Damage"},no:{label:"Cancel"},rejectClose:false})) return;
  const DamageRoll = CONFIG.Dice.rolls.find(type=>type.name==="DamageRoll");
  const roll = new DamageRoll(`${stage}d6x`,actor.getRollData());
  const api = game.modules.get(EFFECTS).api;
  const targets = target ? [{name:target.name,uuid:target.uuid}] : [];
  api.tagRoll(roll,["astral","mana-sickness"],{actor,token:target,targetUuids:targets.map(entry=>entry.uuid)});
  await roll.evaluate();
  return roll.toMessage({speaker:ChatMessage.getSpeaker({actor,token:target}),flavor:`Mana-Sickness Damage · ${actor.name}`,
    flags:{swade:{ap:0,targets},[EFFECTS]:{context:roll.options[EFFECTS]}}});
}

export async function manaCheck(actor = selectedActor()) {
  requireOwner(actor);
  await serial(actor.uuid,async()=>{
    const now = game.time.worldTime;
    const previous = flag(actor,"manaDay");
    const stage = Math.max(0,...activeEffects(actor).map(effect=>Number(flag(effect,"manaStage"))||0));
    const mRads = Math.max(0,Number(flag(actor,"manaRads"))||0);
    const points = Math.max(0,Number(flag(actor,"mutationPoints"))||0);
    const data = await dialog().prompt({window:{title:"Mana-Sickness Check"},
      content:`<p>${escape(actor.name)} · Stage ${stage} · ${mRads.toFixed(2)} mRads · ${points} Mutation Points.</p>
        <p>Use once per in-world day. A check absorbs 10 mRads when available. The current stage grants its daily Mutation Points.</p>
        ${previous != null && now-previous<86400 ? '<label><input type="checkbox" name="override"> Confirm another day has elapsed</label>' : ""}`,
      ok:{label:"Resolve Day",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
    if (!data || previous!=null && now-previous<86400 && !data.has("override")) return;
    if (mRads<10 && !stage) throw new Error("This actor has no Mana-Sickness and fewer than 10 mRads.");
    let nextStage = stage;
    let mp = points+stage;
    if (mRads>=10) {
      const roll = await actor.rollAttribute("vigor",{flavour:"Resist Mana-Sickness",
        additionalMods:[{label:"Mana-Sickness",value:-Math.min(4,stage+1)}],effectFlags:["astral","astral-hazard","resistance"]});
      if (!roll) return;
      if (!(await rollResult(roll)).success) {
        nextStage = Math.min(4,stage+1);
        if (!stage) mp++;
      }
    }
    if (nextStage!==stage) await replaceEffect(actor,`mana-sickness-${nextStage}`,effect=>flag(effect,"manaStage"));
    await actor.update({[`flags.${ID}.manaDay`]:now,[`flags.${ID}.manaRads`]:mRads>=10?mRads-10:mRads,
      [`flags.${ID}.mutationPoints`]:mp});
    if (mp>points) {
      const evolve = stage>=2 ? await new Roll("1d100").evaluate() : null;
      const evolved = evolve && evolve.total<=(stage-1)*10;
      const mutation = evolved ? evolve : await new Roll("1d20").evaluate();
      const target = evolved ? (stage-1)*10 : 1+mp;
      await mutation.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:evolved ?
        `Evolve a mutation (rolled at or below ${target}).` :
        `Mutation check vs ${target}. ${mutation.total<target ? "Choose or roll for a mutation." : "No new mutation."}`});
    }
    if (stage>=2) {
      const events = 2**(stage-2);
      await post(actor,`<p>Stage ${stage} schedules ${events} astral damage event(s) per full day, each dealing ${stage}d6. Use the table's normal damage resolution when each event is due.</p>`);
    }
    await post(actor,`<p>${escape(actor.name)} · Stage ${nextStage} · ${mp} Mutation Points.</p>`);
  });
}
