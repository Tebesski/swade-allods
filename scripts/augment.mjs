import {rollResult} from "./healing.mjs";
import {ID, dialog, escape, flag, post, queue, report, requireOwner, selectedActor, skill} from "./shared.mjs";

const serial = queue();
const mutation = item=>flag(item,"augment");
const installed = item=>flag(item,"augmentInstalled")===true;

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
    if (!removing) {
      const spent = patient.items.reduce((total,item)=>total+(installed(item)?Number(mutation(item)?.cost ?? 0):0),0);
      const limit = Number(patient.system.attributes.vigor.die.sides);
      if (spent+config.cost>limit) throw new Error(`The surgery would exceed this patient’s Augment Limit of ${limit}.`);
      if ((flag(patient,"rejectedAugments") ?? []).includes(flag(item,"key"))) throw new Error("The patient has already rejected this type of implant.");
    }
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
    if (!mutation(item) || !item.actor?.isOwner) return;
    controls.push({action:"allodsSurgery",icon:"fa-solid fa-screwdriver-wrench",label:"Augment Surgery",onClick:()=>void surgery(item).catch(report)});
  });
}
