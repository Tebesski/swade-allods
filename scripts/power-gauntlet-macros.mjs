import {AMPLIFICATION_COST, BATTERY, BATTERY_CAPACITY, BATTERY_CHARGE, CHARGER, COMBAT, GAUNTLET, PACK_CODE, poweredGauntlet} from "./power-gauntlet-data.mjs";
import {dialog, effectData, escape, flag, ID, post, queue, selectedActor} from "./shared.mjs";

const path = `flags.${COMBAT}.equipment`;
const read = item => item.flags?.[COMBAT]?.equipment ?? {};
const quantity = item => Number(item?.system.quantity ?? 0);
const isBattery = item => flag(item,"device")===BATTERY && quantity(item)===1;
const isGauntlet = item => flag(item,"device")===GAUNTLET;
const charges = cell => cell?.system.charges?.charges;
const value = cell => Math.min(BATTERY_CAPACITY,Number(charges(cell)?.find(entry=>entry.id===BATTERY_CHARGE)?.value ?? 0));
const combat = () => game.modules.get(COMBAT)?.api;
const serial = queue();
const amplifier = gauntlet => gauntlet.actor.effects.find(effect=>flag(effect,"gauntletAmplification")===gauntlet.uuid);

export function amplification(gauntlet) {
  const effect = amplifier(gauntlet);
  return effect?.active && effect.duration.remaining>0 ? effect : null;
}

export function batteryBalances(cells,charge) {
  let spent = Math.max(0,cells.reduce((total,cell)=>total+(cell?.value ?? 0),0)-charge);
  return cells.map(cell=>{
    if (!cell) return null;
    const used = Math.min(cell.value,spent);
    spent -= used;
    return {...cell,value:cell.value-used};
  });
}

function bays(item) {
  const pack = read(item).pack;
  if (pack?.profile.code===PACK_CODE) return batteryBalances(pack.cells,pack.charge);
  const previous = flag(item,"gauntletBatteries") ?? [];
  return [0,1].map(index=>{
    const cell = item.actor.items.get(previous[index]);
    return isBattery(cell) ? {id:cell.id,value:value(cell)} : null;
  });
}

function savePack(item,cells) {
  const count = cells.filter(Boolean).length;
  const pack = count ? {id:foundry.utils.randomID(),cells,burned:false,charge:cells.reduce((sum,cell)=>sum+(cell?.value ?? 0),0),
    profile:{kind:"pack",code:PACK_CODE,name:"Mana Batteries",capacity:count*BATTERY_CAPACITY,duration:0,
      expendable:true,attack:0,damage:"",ap:0,heavy:false,flags:[]}} : null;
  return item.update({[path]:{...read(item),...poweredGauntlet(),pack},[`flags.${ID}.-=gauntletBatteries`]:null},{allodsBatteryService:true});
}

function chargeUpdate(cell,current) {
  return {_id:cell.id,"system.charges.charges":charges(cell).map(entry=>
    entry.id===BATTERY_CHARGE ? {...entry,value:current} : {...entry})};
}

async function chooseActorItem(subject) {
  if (isGauntlet(subject) && subject.actor?.isOwner) return subject;
  const actor = subject?.documentName==="Actor" ? subject : selectedActor();
  const items = actor?.isOwner ? actor.items.filter(isGauntlet) : [];
  if (!items.length) throw new Error("Select an owned actor with a Power Gauntlet.");
  if (items.length===1) return items[0];
  const id = await dialog().prompt({window:{title:"Choose Power Gauntlet"},rejectClose:false,
    content:`<label>Gauntlet <select name="id">${items.map(item=>`<option value="${item.id}">${escape(item.name)}</option>`).join("")}</select></label>`,
    ok:{callback:(_event,button)=>button.form.elements.id.value}});
  return id && actor.items.get(id);
}

function installedByOther(gauntlet,cellId) {
  return gauntlet.actor.items.some(item=>isGauntlet(item) && item!==gauntlet && bays(item).some(cell=>cell?.id===cellId));
}

const option = (id,name)=>`<option value="${escape(id)}">${escape(name)}</option>`;

async function batteryService(gauntlet) {
  const actor = gauntlet.actor, current = bays(gauntlet);
  const batteryNames = current.map(cell=>cell ? `${actor.items.get(cell.id)?.name ?? "Missing battery"} · ${cell.value}/10` : "Empty");
  const choices = actor.items.filter(cell=>isBattery(cell) && !installedByOther(gauntlet,cell.id));
  const action = await dialog().wait({window:{title:"Power Gauntlet · Mana Batteries"},rejectClose:false,
    content:`<div class="form-group"><label>Bay</label><select name="bay">${batteryNames.map((name,index)=>option(index,`Bay ${index+1} · ${name}`)).join("")}</select></div>
      <div class="form-group"><label>Battery to install or recharge</label><select name="battery">${option("","Use the selected bay’s battery or empty the bay")}${choices.map(cell=>option(cell.id,`${cell.name} · ${current.find(entry=>entry?.id===cell.id)?.value ?? value(cell)}/10`)).join("")}</select></div>`,
    buttons:[...[ ["change","Change bay · 1 action"], ["recharge","Redeem 1 charger credit"] ].map(([mode,label])=>({action:mode,label,
      callback:(_event,button)=>({mode,index:Number(button.form.elements.bay.value),id:button.form.elements.battery.value})})),
      {action:"cancel",label:"Cancel",callback:()=>null}]});
  if (!action) return;
  return combat().poweredEquipment.withInventory(actor,async()=>{
    const slots = bays(gauntlet), {mode,index,id} = action;
    if (id && (!isBattery(actor.items.get(id)) || installedByOther(gauntlet,id))) throw new Error("That battery is unavailable.");
    if (mode==="recharge") {
      const credit = actor.items.find(item=>flag(item,"key")===CHARGER && quantity(item)>0);
      const cell = actor.items.get(id || slots[index]?.id);
      const installed = slots.find(entry=>entry?.id===cell?.id);
      const before = installed?.value ?? value(cell);
      if (!credit || !isBattery(cell) || before>=BATTERY_CAPACITY) throw new Error("Choose a battery with room and carry a prepaid charger credit.");
      if (installed) { installed.value++; await savePack(gauntlet,slots); }
      await actor.updateEmbeddedDocuments("Item",[chargeUpdate(cell,before+1),{_id:credit.id,"system.quantity":quantity(credit)-1}]);
      return;
    }
    const old = slots[index], cell = actor.items.get(id);
    if ((old?.id ?? "")===id) { await savePack(gauntlet,slots); return; }
    if (slots.some(entry=>id && entry?.id===id)) throw new Error("Remove that battery from its other bay first.");
    const returned = old && actor.items.get(old.id);
    if (returned) await actor.updateEmbeddedDocuments("Item",[chargeUpdate(returned,old.value)]);
    slots[index] = cell ? {id:cell.id,value:value(cell)} : null;
    await savePack(gauntlet,slots);
    combat().poweredEquipment.combatActionTaken(actor,{item:gauntlet,action:"Change Mana Battery"});
    await post(actor,`<p><strong>Power Gauntlet</strong> · ${cell ? "Installs a battery in" : "Empties"} Bay ${index+1} (one action).</p>`);
  });
}

async function amplify(gauntlet) {
  return serial(gauntlet.uuid,async()=>{
    if (amplification(gauntlet)) { await amplifier(gauntlet).delete(); return; }
    const {powerState,spendPower} = await import(`/modules/${COMBAT}/scripts/equipment.mjs`);
    const expected = powerState(gauntlet,"amplify");
    if (!expected.allowed || expected.cost!==AMPLIFICATION_COST) throw new Error("Amplification needs three charges in the Better Combat pool. Install batteries through the battery macro.");
    await spendPower(gauntlet,"amplify",{expected});
    const actor = gauntlet.actor, old = amplifier(gauntlet);
    const combat = game.combat?.started && game.combat.getCombatantsByActor(actor).length ? game.combat : null;
    const effect = effectData(`${gauntlet.name} · Amplification`,{duration:{value:5,units:"rounds"},
      description:"<p>The gauntlet’s base damage is d6+4 for five rounds.</p>",metadata:{gauntletAmplification:gauntlet.uuid}});
    effect.img = gauntlet.img;
    effect.origin = gauntlet.uuid;
    effect.start = CONFIG.ActiveEffect.documentClass.getEffectStart(combat);
    if (old) await old.update(effect);
    else await actor.createEmbeddedDocuments("ActiveEffect",[effect]);
    await post(actor,"<p><strong>Power Gauntlet · Amplification</strong> · Free action, 3 charges, 5 rounds.</p>");
  });
}

export async function runGauntletMacro(mode,subject) {
  if (!combat()) throw new Error("Enable SWADE Better Combat first.");
  const item = await chooseActorItem(subject);
  if (item) return mode==="amplify" ? amplify(item) : batteryService(item);
}

export function guardGauntletPack(item,changes,options) {
  if (!isGauntlet(item) || options.allodsBatteryService || read(item).pack?.profile.code!==PACK_CODE) return;
  const update = foundry.utils.expandObject(changes);
  const equipment = foundry.utils.getProperty(update,path);
  if (!equipment || !Object.hasOwn(equipment,"pack") || equipment.pack) return;
  ui.notifications.warn("Use the Power Gauntlet · Mana Batteries macro to unload individual batteries.");
  return false;
}
