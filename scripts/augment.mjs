import {rollResult} from "./healing.mjs";
import {ID, dialog, escape, flag, post, queue, report, requireOwner, selectedActor, skill} from "./shared.mjs";

const serial = queue();
const mutation = item=>flag(item,"augment");
const installed = item=>flag(item,"augmentInstalled")===true;

function checkCapacity(patient,config,key) {
  const spent = patient.items.reduce((total,item)=>total+(installed(item)?Number(mutation(item)?.cost ?? 0):0),0);
  const limit = Number(patient.system.attributes.vigor.die.sides);
  if (spent+config.cost>limit) throw new Error(`Installing this augment would exceed ${patient.name}’s Augment Limit of ${limit}.`);
  if ((flag(patient,"rejectedAugments") ?? []).includes(key)) throw new Error("The patient has already rejected this type of implant.");
}

async function grantAugment(edge) {
  const actor = edge.actor;
  requireOwner(actor);
  if (flag(edge,"grantedAugment")) throw new Error("This copy of Mana-tech Augmentation already granted its implant.");
  const pack = game.packs.get(`${ID}.gear`);
  const entries = (await pack.getIndex({fields:[`flags.${ID}.augment`]})).filter(entry=>mutation(entry)?.cost<=1)
    .sort((a,b)=>a.name.localeCompare(b.name));
  const form = await dialog().prompt({window:{title:"Choose Mana-tech Augment"},rejectClose:false,
    content:`<label>Augment <select name="augment">${entries.map(entry=>`<option value="${entry._id}">${escape(entry.name)}</option>`).join("")}</select></label>
      <label><input type="checkbox" name="approved" required> The character meets this augment’s requirements</label>`,
    ok:{label:"Grant Installed Augment",callback:(_event,button)=>new FormData(button.form)}});
  if (!form?.has("approved")) return;
  await serial(actor.uuid,async()=>{
    if (flag(edge,"grantedAugment") || !actor.items.has(edge.id)) return;
    const id = form.get("augment");
    if (!entries.some(entry=>entry._id===id)) throw new Error("Choose an eligible augment.");
    const document = await pack.getDocument(id);
    checkCapacity(actor,mutation(document),flag(document,"key"));
    const source = document.toObject();
    source.folder = null;
    source.flags[ID].augmentInstalled = true;
    source.flags[ID].augmentGrant = edge.id;
    if (document.system.equippable || document.type==="weapon") source.system.equipStatus = 3;
    for (const effect of source.effects) effect.disabled = false;
    const [granted] = await actor.createEmbeddedDocuments("Item",[source]);
    if (granted) await edge.setFlag(ID,"grantedAugment",granted.id);
  });
}

async function surgery(item) {
  const patient = item.actor;
  requireOwner(patient);
  const surgeon = selectedActor();
  requireOwner(surgeon);
  if (surgeon.uuid===patient.uuid) throw new Error("Select a separate surgeon and open the augment in the patient’s inventory.");
  const medicine = skill(surgeon,"Healing");
  if (!medicine) throw new Error("The surgeon needs Healing or Medicine.");
  const removing = installed(item);
  const config = mutation(item);
  const data = await dialog().prompt({window:{title:removing?"Remove Augment":"Install Augment"},rejectClose:false,
    content:`<p>Surgeon ${escape(surgeon.name)} · patient ${escape(patient.name)} · ${escape(item.name)} (−${config.cost}).</p>
      <label>Lab modifier <input name="lab" type="number" value="0" step="1"></label>
      <label><input type="checkbox" name="facility" required> Confirm appropriate facility and specialisation</label>`,
    ok:{label:"Roll Surgery",callback:(_event,button)=>new FormData(button.form)}});
  if (!data?.has("facility")) return;
  return serial(patient.uuid,async()=>{
    if (removing!==installed(item)) return;
    if (!removing) checkCapacity(patient,config,flag(item,"key"));
    const roll = await surgeon.rollSkill(medicine.id,{flavour:`${removing?"Remove":"Install"} ${item.name} · ${patient.name}`,
      additionalMods:[{label:"Augment and lab",value:Number(data.get("lab"))-config.cost}],effectFlags:["augment-surgery","medical"]});
    if (!roll) return;
    const result = await rollResult(roll);
    const traitOne = Number(roll.terms[0]?.dice?.[0]?.total)===1;
    if (removing && !result.success) {
      await patient.update({"system.wounds.value":Math.min(patient.system.wounds.max,patient.system.wounds.value+1)});
      return post(patient,"<p>The augment remains installed. The patient takes one Wound.</p>");
    }
    if (!removing && (traitOne || !result.success)) {
      if (traitOne) return post(patient,"<p>The augment was not installed. Choose the permanent Injury caused by the surgery.</p>");
      await patient.setFlag(ID,"rejectedAugments",[...new Set([...(flag(patient,"rejectedAugments") ?? []),flag(item,"key")])]);
      return post(patient,"<p>The body permanently rejects this augment.</p>");
    }
    await item.setFlag(ID,"augmentInstalled",!removing);
    if (item.effects.size) await item.updateEmbeddedDocuments("ActiveEffect",item.effects.map(effect=>({_id:effect.id,disabled:removing})));
    if (item.system.equippable || item.type==="weapon") await item.update({"system.equipStatus":removing?1:3});
    await post(patient,`<p>${escape(item.name)} ${removing?"removed":"installed"}.</p>`);
  });
}

export function installAugments() {
  Hooks.on("getHeaderControlsApplicationV2",(app,controls)=>{
    const item = app.document;
    if (item?.actor?.isOwner && flag(item,"key")==="mana-tech-augmentation") {
      controls.push({action:"allodsGrantAugment",icon:"fa-solid fa-screwdriver-wrench",label:"Choose Installed Augment",onClick:()=>void grantAugment(item).catch(report)});
    }
    if (!mutation(item) || !item.actor?.isOwner) return;
    controls.push({action:"allodsSurgery",icon:"fa-solid fa-screwdriver-wrench",label:"Augment Surgery",onClick:()=>void surgery(item).catch(report)});
  });
}
