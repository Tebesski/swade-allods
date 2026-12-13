import {powerData} from "../../swade-better-powers/scripts/constants.mjs";
import {spellcastingEntries} from "../../swade-better-powers/scripts/powers-data.mjs";
import {applyEntry} from "../../swade-better-powers/scripts/power-picker.mjs";
import {queueActor} from "../../swade-better-powers/scripts/spellcasting.mjs";
import {ID, dialog, escape, flag, report, requireOwner, slug} from "./shared.mjs";

const ranks = ["novice","seasoned","veteran","heroic","legendary"];
const rankIndex = value=>Math.max(0,ranks.indexOf(slug(value)));
const actorRank = actor=>rankIndex(actor.system.advances?.rank);
const grant = edge=>flag(edge.actor,"powerPointsGrants")?.[edge.id];
const options = entries=>entries.map(([id,name])=>`<option value="${escape(id)}">${escape(name)}</option>`).join("");
const select = (name,label,entries)=>`<label>${label} <select name="${name}">${options(entries)}</select></label>`;
const choose = (title,content,label)=>dialog().prompt({window:{title},content,rejectClose:false,
  ok:{label,callback:(_event,button)=>new FormData(button.form)}});

function castingEntries(actor) {
  requireOwner(actor);
  const entries = spellcastingEntries(actor);
  if (!entries.length) throw new Error("Create the character’s spellcasting entry first.");
  return entries;
}

export async function grantPowerPoints(edge) {
  const actor = edge.actor, entries = castingEntries(actor);
  if (grant(edge)) throw new Error("This copy of Power Points already granted its benefit.");
  const form = await choose("Power Points · Allods",`${select("entry","Spellcasting entry",entries.map(entry=>[entry.id,entry.name]))}
    <p>The selected entry gains +6 PP before Legendary, or +2 PP at Legendary. A No PP entry gains 1 point of casting penalty relief.</p>`,"Grant Benefit");
  if (!form) return;
  await queueActor(actor,async()=>{
    if (!actor.items.has(edge.id) || grant(edge)) return;
    const entry = spellcastingEntries(actor).find(candidate=>candidate.id===form.get("entry"));
    if (!entry) throw new Error("The chosen spellcasting entry no longer exists.");
    const rank = actorRank(actor);
    const prior = Object.values(flag(actor,"powerPointsGrants") ?? {}).filter(value=>value.rank===rank);
    if (rank<4 && prior.length) throw new Error("Power Points can only be selected once at this Rank.");
    const pool = actor._source.system.powerPoints[entry.arcane];
    const amount = rank===4?2:6;
    if (!entry.noPowerPoints && !pool) throw new Error("Create a Power Point pool for this spellcasting entry.");
    const updates = !entry.noPowerPoints ? {
      [`system.powerPoints.${entry.arcane}.max`]:pool.max+amount,[`system.powerPoints.${entry.arcane}.value`]:pool.value+amount
    } : {};
    await actor.update({...updates,[`flags.${ID}.powerPointsGrants.${edge.id}`]:
      {entry:entry.id,rank,relief:entry.noPowerPoints?1:0,points:entry.noPowerPoints?0:amount}});
  });
}

async function powerSources(actor) {
  const rank = actorRank(actor);
  const powers = new Map();
  const docs = game.items.filter(item=>item.type==="power" && item.visible);
  for (const id of [`${ID}.powers`,"swade-fantasy-companion.swade-fc-powers","swade-core-rules.swade-powers"]) {
    const pack = game.packs.get(id);
    if (!pack?.visible) continue;
    const index = await pack.getIndex({fields:["system.swid","system.rank"]});
    for (const item of index) {
      const key = slug(item.system?.swid || item.name);
      if (rankIndex(item.system?.rank)<=rank && !powers.has(key)) powers.set(key,[pack.getUuid(item._id),item.name]);
    }
  }
  for (const item of docs) if (rankIndex(item.system.rank)<=rank) powers.set(slug(item.system.swid || item.name),[item.uuid,item.name]);
  return [...powers.values()].sort((a,b)=>a[1].localeCompare(b[1]));
}

async function learnNewPowers(edge) {
  const actor = edge.actor, entries = castingEntries(actor);
  const used = ()=>flag(edge,"learnedPowers") || actor.itemTypes.power.some(power=>flag(power,"learnedFrom")===edge.id);
  if (used()) throw new Error("This copy of New Powers already granted its spells.");
  const sources = await powerSources(actor);
  const selections = [["","Choose a power"],...sources];
  const form = await choose("Learn Three Powers",`${select("entry","Spellcasting entry",entries.map(entry=>[entry.id,entry.name]))}
    ${[1,2,3].map(number=>select("power",`Power ${number}`,selections)).join("")}
    <label><input type="checkbox" name="approved" required> All three powers are available to this Arcane Background</label>`,"Learn Powers");
  if (!form?.has("approved")) return;
  const uuids = form.getAll("power");
  if (new Set(uuids).size!==3 || uuids.some(uuid=>!sources.some(([id])=>id===uuid))) throw new Error("Choose three different available powers.");
  const powers = await Promise.all(uuids.map(uuid=>fromUuid(uuid)));
  await queueActor(actor,async()=>{
    if (!actor.items.has(edge.id) || used()) return;
    const entry = spellcastingEntries(actor).find(candidate=>candidate.id===form.get("entry"));
    if (!entry) throw new Error("The chosen spellcasting entry no longer exists.");
    const known = new Set(actor.itemTypes.power.filter(item=>item.system.arcane===entry.arcane).map(item=>slug(item.system.swid || item.name)));
    if (powers.some(power=>power?.type!=="power" || rankIndex(power.system.rank)>actorRank(actor) || known.has(slug(power.system.swid || power.name)))) {
      throw new Error("Choose three powers of the character’s Rank or lower that this entry does not already know.");
    }
    const created = await actor.createEmbeddedDocuments("Item",powers.map(power=>{
      const data = applyEntry(powerData(power),entry);
      foundry.utils.setProperty(data,`flags.${ID}.learnedFrom`,edge.id);
      return data;
    }));
    if (created.length) await edge.setFlag(ID,"learnedPowers",created.map(power=>power.id));
  });
}

async function recoverWithBenny(edge) {
  const actor = edge.actor, entries = castingEntries(actor).filter(entry=>!entry.noPowerPoints);
  if (!entries.length) throw new Error("This character uses No Power Points.");
  const form = await choose("Mana Conduit",`${select("entry","Pool to replenish",entries.map(entry=>[entry.id,entry.name]))}
    <p>Spend one Benny to regain up to 7 Power Points.</p>`,"Spend Benny");
  if (!form) return;
  await queueActor(actor,async()=>{
    const entry = spellcastingEntries(actor).find(candidate=>candidate.id===form.get("entry"));
    const pool = entry && actor.system.powerPoints[entry.arcane];
    if (!pool || entry.noPowerPoints || !actor.items.has(edge.id)) return;
    if (pool.value>=pool.max) throw new Error("That Power Point pool is already full.");
    if (!await actor.spendBenny()) return;
    try {
      const current = actor.system.powerPoints[entry.arcane];
      await actor.update({[`system.powerPoints.${entry.arcane}.value`]:Math.min(current.max,current.value+7)});
    } catch (error) {
      await actor.getBenny();
      throw error;
    }
  });
}

export function installPowerAdvancement() {
  Hooks.on("swadeBetterPowersCastingPenaltyRelief",(power,reduction)=>{
    const actor = power.actor;
    if (!actor) return;
    const entry = spellcastingEntries(actor).find(candidate=>candidate.arcane===power.system.arcane);
    reduction.value += actor.itemTypes.edge.map(grant).reduce((sum,benefit)=>sum+(benefit?.entry===entry?.id?benefit?.relief ?? 0:0),0);
  });
  const controls = {"power-points":["Grant Power Points",grantPowerPoints],"new-powers":["Learn Three Powers",learnNewPowers],
    "mana-conduit":["Recover PP with Benny",recoverWithBenny]};
  Hooks.on("getHeaderControlsApplicationV2",(app,entries)=>{
    const item = app.document, control = controls[flag(item,"key")];
    if (!control || item.type!=="edge" || !item.actor?.isOwner) return;
    entries.push({action:"allodsPowerAdvancement",label:control[0],icon:"fa-solid fa-wand-sparkles",onClick:()=>void control[1](item).catch(report)});
  });
}
