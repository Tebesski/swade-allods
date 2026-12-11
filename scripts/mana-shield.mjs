import {ID, effectData, flag, post, report, row} from "./shared.mjs";
import {HOUR, amount, authority, clock, confirmGear, gearOwner, gearQueue, gearState, model, now,
  runningSeconds, watchGear, writeGear} from "./gear-state.mjs";

const BATTERY = 24*HOUR;
const effects = (actor,item) => actor.effects.filter(effect=>flag(effect,"shieldGenerator")===item.uuid);
const worn = item => Number(item.system.equipStatus)===3;
const rating = item => flag(item,"shield");
const stateFor = item => gearState(item,{remaining:BATTERY,integrity:rating(item).integrity,activeSince:null,
  burnt:false,repaired:false,refilled:false,hits:[]});
const keyFor = (message,token) => message?.uuid && `${message.uuid}:${message.inlineDamageResultId ?? ""}:${token?.uuid ?? token?.document?.uuid ?? ""}`;
const protecting = item => effects(item.actor,item).some(effect=>effect.active);
const activeShield = actor=>actor.items.find(item=>model(item)==="shield" && operating(item,stateFor(item)) && protecting(item));
const integrityMeter = (item,state) => {
  const max = rating(item).integrity;
  return {name:"Shield integrity",value:state.integrity,max,label:`${state.integrity} / ${max}`};
};

export function activeShieldMeter(item) {
  const state = stateFor(item);
  if (operating(item,state) && protecting(item)) return integrityMeter(item,state);
}

export function shieldLoss(damage,toughness,armour,ap) {
  return Math.max(0,damage-(toughness-Math.min(Math.max(0,armour),ap)));
}

function operating(item,state,time=now()) {
  return model(item)==="shield" && Number(item.system.quantity)>0 && worn(item) && state.activeSince!==null &&
    state.integrity>0 && !state.burnt && runningSeconds(state,time)>0;
}

async function clearProtection(item) {
  const ids = effects(item.actor,item).map(effect=>effect.id);
  if (ids.length) await item.actor.deleteEmbeddedDocuments("ActiveEffect",ids);
}

async function powerDown(item,state) {
  await clearProtection(item);
  await writeGear(item,{...state,remaining:runningSeconds(state,now()),activeSince:null});
}

async function powerUp(item,state) {
  const actor = gearOwner(item);
  if (!worn(item)) throw new Error("Wear this generator before turning it on.");
  if (state.burnt || !state.integrity || !state.remaining) throw new Error("Complete the required repair and refill first.");
  if (actor.items.some(other=>other.id!==item.id && model(other)==="shield" && operating(other,stateFor(other)))) {
    throw new Error("Turn off the other Personal Mana Shield Generator first.");
  }
  const existing = effects(actor,item)[0];
  const armor = rating(item).armor;
  const protection = effectData(item.name,{rules:[row("system.stats.toughness.armor",armor)],metadata:{shieldGenerator:item.uuid},
    duration:{value:state.remaining/HOUR,units:"hours"},description:"<p>Powered personal shield. Turn it off in Gear Controls to conserve mana.</p>"});
  if (existing && !existing.active) await clearProtection(item);
  const [created] = existing?.active ? [null] : await actor.createEmbeddedDocuments("ActiveEffect",[{...protection,img:item.img,origin:item.uuid}]);
  try { await writeGear(item,{...state,activeSince:now()}); }
  catch (error) { await created?.delete(); throw error; }
}

export function viewShield(item) {
  const state = stateFor(item), size = rating(item), active = operating(item,state);
  const protection = protecting(item);
  return {
    title:"Personal Mana Shield",badge:size.model,icon:"fa-shield-halved",
    status:state.burnt ? "Burned out" : active && protection ? "Online" : active ? "Protection disabled" : "Offline",
    tone:state.burnt?"danger":active && protection?"on":"off",
    summary:`+${size.armor} Armour while active. One shield per wearer.`,
    meters:[integrityMeter(item,state),
      {name:"Mana remaining",value:runningSeconds(state,now()),max:BATTERY,label:clock(runningSeconds(state,now()))}],
    controls:[
      {id:active?"off":"on",label:active?"Power off":"Power on",icon:"fa-power-off",primary:true},
      ...(active && !protection ? [{id:"on",label:"Restore protection",icon:"fa-shield-halved"}] : []),
      {id:"refill",label:state.burnt && state.refilled?"Refilled":"Refill mana",icon:"fa-droplet",disabled:active},
      {id:"repair",label:state.burnt && state.repaired?"Repaired":"Record repair",icon:"fa-screwdriver-wrench",disabled:active}
    ],
    check:active && protection ? {
      title:"Record a hit manually",hint:"Use for damage resolved outside Better Effects. Enter Toughness and Armour including this shield.",
      fields:[{key:"damage",label:"Damage"},{key:"toughness",label:"Toughness",value:item.actor.system.stats.toughness.value},
        {key:"armor",label:"Armour",value:item.actor.system.stats.toughness.armor},{key:"ap",label:"AP",value:0}],
      action:{id:"hit",label:"Record hit",icon:"fa-burst"}
    } : null,
    footer:state.burnt?"A burned-out unit needs both repair and a full refill before it can be switched on.":"Powering on costs an action. A refill costs Well-Made."
  };
}

async function hit(item,state,loss,key) {
  if (!loss || !operating(item,state) || !effects(item.actor,item).some(effect=>effect.active)) return 0;
  if (key && state.hits.includes(key)) return 0;
  const integrity = Math.max(0,state.integrity-loss);
  const next = {...state,integrity,hits:key ? [...state.hits,key].slice(-40) : state.hits};
  if (integrity===0) {
    await powerDown(item,{...next,burnt:true,repaired:false,refilled:false});
  } else await writeGear(item,next);
  return state.integrity-integrity;
}

export async function useShield(item,action,data) {
  const actor = gearOwner(item);
  if (["repair","refill"].includes(action) && !await confirmGear(item.name,
    action==="repair"?"Confirm the generator was repaired at the table.":"Confirm the Well-Made mana refill was completed at the table.",
    action==="repair"?"Record repair":"Refill mana")) return;
  return gearQueue(actor.uuid,async()=>{
    const state = stateFor(item), active = operating(item,state);
    if (action==="toggle") action = active && protecting(item) ? "off" : "on";
    if (action==="on") {
      if (active && effects(actor,item).some(effect=>effect.active)) return;
      const remaining = runningSeconds(state,now());
      await powerUp(item,{...state,remaining});
    }
    if (action==="off") await powerDown(item,state);
    if (action==="repair" || action==="refill") {
      if (active) throw new Error("Power off the generator first.");
      const next = {...state,activeSince:null,remaining:runningSeconds(state,now()),[action==="repair"?"repaired":"refilled"]:true};
      if (action==="repair") next.integrity = rating(item).integrity;
      else next.remaining = BATTERY;
      next.burnt = state.burnt && !(next.repaired && next.refilled);
      await writeGear(item,next);
    }
    if (action==="hit") {
      const loss = shieldLoss(amount(data.get("damage"),"Damage"),amount(data.get("toughness"),"Toughness"),
        amount(data.get("armor"),"Armour"),amount(data.get("ap"),"AP"));
      const used = await hit(item,state,loss);
      await post(actor,`<p>Personal mana shield lost <strong>${used}</strong> integrity.${used>=state.integrity && used>0?" The shield burns out after this hit.":""}</p>`);
    }
  });
}

export function installManaShields() {
  const expire = item => gearQueue(item.actor.uuid,async()=>{
    if (model(item)!=="shield") return;
    const state = stateFor(item);
    if (state.activeSince===null) return;
    if (!operating(item,state)) return powerDown(item,state);
    for (const effect of effects(item.actor,item)) {
      if (!["seconds","rounds"].includes(effect.duration.units)) continue;
      await effect.update({
        "duration.units":"hours",
        "duration.value":runningSeconds(state,now())/HOUR,
        start:CONFIG.ActiveEffect.documentClass.getEffectStart()
      });
    }
  });
  watchGear(expire);
  Hooks.on("updateItem",(item,changes)=>{
    if (model(item)==="shield" && item.actor && authority(item.actor) && changes.system &&
        ("equipStatus" in changes.system || "quantity" in changes.system)) void expire(item).catch(report);
  });
  Hooks.on("deleteItem",(item,_options,userId)=>{
    if (userId===game.user.id && item.actor && model(item)==="shield") void clearProtection(item).catch(report);
  });
  Hooks.on("swadeBetterEffectsRequiresDamageResolver",(actor,_token,options)=>{
    if (activeShield(actor)) options.required = true;
  });
  Hooks.on("swadeActorPrepareDerivedData",actor=>{
    if (actor.system.details?.autoCalcToughness!==false) return;
    const shield = activeShield(actor);
    if (!shield) return;
    const defense = actor.system.stats.toughness, armor = rating(shield).armor;
    defense.armor += armor;
    defense.value += armor;
  });
  Hooks.on("swadeBetterEffectsAdjustDefense",(actor,_token,protection)=>{
    const shield = protection.location && activeShield(actor);
    if (shield) {
      protection.armor += rating(shield).armor;
      protection.toughness += rating(shield).armor;
    }
  });
  Hooks.on("swadeBetterEffectsCommitDamage",submission=>{
    const {actor,token,message,values,waitFor} = submission;
    const shield = activeShield(actor);
    if (shield && !values.immune) waitFor(gearQueue(actor.uuid,()=>hit(shield,stateFor(shield),
      Math.max(0,values.damage-values.effectiveToughness),keyFor(message,token))));
  });
}
