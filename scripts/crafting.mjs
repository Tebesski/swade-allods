import {tiers} from "./equipment-rules.mjs";
import {rollResult} from "./healing.mjs";
import {ID, dialog, escape, flag, post, queue, report, requireOwner, selectedActor, skill} from "./shared.mjs";

const materials = [["Paper, cardboard",2,1],["Cloth, rubber",2,2],["Glass, porcelain",4,1],["Leather, softwood, plastic",4,2],
  ["Hardwood, aluminum, copper",6,3],["Hardened ceramics",8,1],["Cast iron",8,2],["Steel, bronze, wrought iron",8,3],
  ["Hardened steel",10,3],["Reinforced alloys",10,4],["Heavy steel plating",12,5],["Advanced composites",14,6],["Extraordinary materials",16,7]];
const workHours = [1,2,4,8,16,24,40,80,160,240,480];
const serial = queue();
const opt = (key,label,options) => `<label>${label}<select name="${key}">${options.map(([id,name])=>`<option value="${id}">${escape(name)}</option>`).join("")}</select></label>`;
const input = (key,label,value,min=0) => `<label>${label}<input name="${key}" type="number" min="${min}" step="1" value="${value}" required></label>`;
const check = (key,label) => `<label><input type="checkbox" name="${key}"> ${label}</label>`;
const form = (title,content,label="Apply")=>dialog().prompt({window:{title},content,rejectClose:false,
  ok:{label,callback:(_event,button)=>new FormData(button.form)}});
const hasEdge = (actor,key)=>actor.itemTypes.edge.some(item=>flag(item,"key")===key);

export function craftingQuote(tier, {scrapper=false,artisan=false,master=false,field=false,rush=false} = {}) {
  const hours = workHours[tier-1];
  const factor = Math.min(master?0.5:artisan?2/3:1,field && hours<8?1/3:1)*(rush?0.5:1);
  return {materialsTier:Math.max(1,tier-2-Number(scrapper)),hours:hours*factor};
}

export async function crafting(actor = selectedActor()) {
  requireOwner(actor);
  const craft = skill(actor,"Crafting");
  if (!craft) throw new Error("Add the Crafting skill from Allods Setting Skills.");
  const tools = [[0,"Appropriate"],[-2,"Improvised"],[-1,"Poor"],[1,"Superior"]];
  const facilities = [[0,"Appropriate"],[-2,"Absent or poor"],[2,"Superior"]];
  const data = await form("Allods Crafting",`<p>For a repair, enter the repair tier. Confirm required materials, crafting specialty and facilities before rolling.</p>
    ${opt("tier","Purchase tier",tiers.map(([name],i)=>[i+1,name]))}${opt("tools","Tools",tools)}${opt("facility","Facility",facilities)}
    ${input("support","Support bonus",0)}${input("other","Other modifiers",0,-99)}
    ${hasEdge(actor,"jury-rigger")?check("rush","Rush this eligible project (Jury-Rigger)"):""}
    ${hasEdge(actor,"reverse-engineer")?check("blueprint","Using the item’s blueprint"):""}
    ${opt("rolls","Workflow",[[0,"Preview only"],[3,"Standard project · three Crafting rolls"],[1,"Single roll · batch or GM ruling"]])}`,"Review Crafting");
  if (!data) return;
  const tier = Number(data.get("tier"));
  const {materialsTier,hours} = craftingQuote(tier,{artisan:hasEdge(actor,"efficient-artisan"),master:hasEdge(actor,"master-artisan"),
    field:hasEdge(actor,"field-fabricator"),scrapper:hasEdge(actor,"scrapper"),rush:data.has("rush")});
  const t = Number(data.get("tools")), f = Number(data.get("facility"));
  const benefits = (t>0 || f>0) && hasEdge(actor,"workshop-maestro") ? 2 : 0;
  const relief = hasEdge(actor,"improvisational-tinkerer") ? Math.min(2,-Math.min(0,t)-Math.min(0,f)) : 0;
  const modifiers = t+f+benefits+relief+Math.min(4,Number(data.get("support")))+Number(data.get("other"));
  const rolls = Number(data.get("rolls"));
  const outcomes = [];
  for (let i=0;i<rolls;i++) {
    const roll = await actor.rollSkill(craft.id,{flavour:`Crafting · Attempt ${i+1}/${rolls}`,additionalMods:[{label:"Workshop and support",value:modifiers}],
      effectFlags:data.has("blueprint")?["known-blueprint"]:[]});
    if (!roll) break;
    const result = await rollResult(roll);
    outcomes.push(result.critical?"Critical Failure":result.raise?"Raise":result.success?"Success":"Failure");
  }
  await post(actor,`<p><strong>Allods Crafting</strong> · ${escape(tiers[tier-1][0])}. Materials ${escape(tiers[materialsTier-1][0])}, ${tiers[materialsTier-1][1].toLocaleString("en-US")}ℳ.</p>
    <p>${Math.round(hours*100)/100} work hours. On a Raise use ${Math.round(hours*50)/100} hours.</p>${outcomes.length?`<p>${outcomes.join(" · ")}. Confirm the project outcome at the table.</p>`:""}`);
}

export function integrityCondition(max, lost) {
  if (lost>=max) return {label:"Broken",penalty:null};
  const [damaged,compromised] = {2:[Infinity,1],3:[1,2]}[max] ?? [Math.ceil(max/2),Math.ceil(2*max/3)];
  if (lost>=compromised) return {label:"Compromised",penalty:2};
  if (lost>=damaged) return {label:"Damaged",penalty:1};
  return {label:"Functional",penalty:0};
}

async function objectIntegrity(item) {
  const previous = flag(item,"integrity");
  const setup = !previous || await dialog().confirm({window:{title:item.name},content:`<p>Hardness ${previous.hardness} · Integrity ${previous.value}/${previous.max}.</p>`,
    yes:{label:"Set up material"},no:{label:"Damage or restore"},rejectClose:false});
  if (setup===null) return;
  if (setup) {
    const data = await form("Object Material",`${opt("material","Material",materials.map(([name],i)=>[i,name]))}
      ${opt("quality","Quality",[[-2,"Crude"],[-1,"Cheap"],[0,"Standard"],[1,"Expensive"],[2,"Masterwork"]])}
      ${input("hardness","Custom Hardness · 0 uses material",0)}${input("integrity","Custom base Integrity · 0 uses material",0)}`,"Set Integrity");
    if (!data) return;
    const [,baseHardness,baseIntegrity] = materials[Number(data.get("material"))];
    const max = Math.max(1,(Number(data.get("integrity"))||baseIntegrity)+Number(data.get("quality")));
    return saveIntegrity(item,{hardness:Number(data.get("hardness"))||baseHardness,max,value:max});
  }
  const data = await form("Object Damage or Restoration",`<p>Enter the total from a damage roll without Aces or a raise damage die. A damage raise is four above Hardness.</p>
    ${opt("action","Action",[["damage","Apply damage"],["restore","Restore Integrity"]])}${input("amount","Damage total or restored Integrity",0)}`);
  if (!data) return;
  return changeIntegrity(item,Number(data.get("amount")),{restore:data.get("action")==="restore"});
}

export async function changeIntegrity(item,amount,{restore=false,hardnessMultiplier=1}={}) {
  await serial(item.uuid,async()=>{
    const state = flag(item,"integrity");
    if (!state) return;
    const hardness = state.hardness*hardnessMultiplier;
    const delta = restore?amount:amount<hardness?0:amount>=hardness+4?-2:-1;
    await saveIntegrity(item,{...state,value:Math.max(0,Math.min(state.max,state.value+delta))});
  });
}

async function saveIntegrity(item,state) {
  const condition = integrityCondition(state.max,state.max-state.value);
  const before = flag(item,"integrity")?.applied ?? 0;
  const applied = condition.penalty ?? 0;
  const field = {armor:"armor",shield:"parry"}[item.type];
  const update = {[`flags.${ID}.integrity`]:{...state,condition:condition.label,penalty:condition.penalty,applied:0}};
  if (field) {
    const base = Number(item.system[field])+before;
    const value = Math.max(0,base-(condition.penalty ?? base));
    update[`system.${field}`] = value;
    update[`flags.${ID}.integrity`].applied = base-value;
  }
  await item.update(update);
  ui.notifications.info(`${item.name} · ${condition.label} · ${state.value}/${state.max} Integrity`);
}

export function installObjectIntegrity() {
  Hooks.on("getHeaderControlsApplicationV2",(app,controls)=>{
    const item = app.document;
    if (!item?.isOwner || item.documentName!=="Item" || !["weapon","armor","shield","gear"].includes(item.type) || item.pack) return;
    controls.push({action:"allodsIntegrity",label:"Object Integrity",icon:"fa-solid fa-hammer",onClick:()=>void objectIntegrity(item).catch(report)});
  });
  Hooks.on("swadePreRollSkill",(_actor,_skill,_roll,mods,options)=>{
    const item = options?.item;
    const state = flag(item,"integrity");
    if (!state || item.type!=="weapon") return;
    if (!state.value) { ui.notifications.warn(`${item.name} is Broken.`); return false; }
    if (state.penalty) mods.push({label:`${item.name} · ${state.condition}`,value:-state.penalty});
  });
}
