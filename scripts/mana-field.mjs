import {ID, escape, flag, post, report, skill} from "./shared.mjs";
import {HOUR, amount, clock, gearOwner, gearQueue, gearState, model, now, runningSeconds, watchGear, writeGear} from "./gear-state.mjs";

const RECHARGE = 5*HOUR;
const LIMIT = 20;
const removeQuery = `${ID}.removeField`;
const initial = {remaining:HOUR,activeSince:null,breached:false,chargingSince:null,regionUuid:null};
const stateFor = item => gearState(item,initial);
const recharged = (state,time) => state.chargingSince!==null && time-state.chargingSince>=RECHARGE;

export function fieldImpact(damage,remaining) {
  const breached = damage>LIMIT;
  return {blocked:Math.min(damage,LIMIT),overflow:Math.max(0,damage-LIMIT),breached,
    remaining:breached ? Math.floor(remaining/2) : remaining};
}

async function removeRegion({itemUuid,regionUuid},{user=game.user}={}) {
  const region = foundry.utils.fromUuidSync(regionUuid);
  if (!region) return true;
  const item = foundry.utils.fromUuidSync(itemUuid);
  if (region.documentName!=="Region" || flag(region,"fieldDevice")!==itemUuid ||
      (!user.isGM && !item?.testUserPermission(user,"OWNER"))) throw new Error("This field marker cannot be removed by this user.");
  if (!region.isOwner) throw new Error("An active GM is needed to remove this field marker.");
  await region.delete();
  return true;
}

async function dismissField(item,regionUuid) {
  if (!regionUuid) return;
  const data = {itemUuid:item.uuid,regionUuid};
  const region = foundry.utils.fromUuidSync(regionUuid);
  if (!region || region.isOwner) return removeRegion(data);
  const gm = game.users.activeGM;
  if (gm) return gm.query(removeQuery,data);
  throw new Error("An active GM is needed to remove the field marker.");
}

async function stop(item,state,changes={}) {
  await writeGear(item,{...state,remaining:runningSeconds(state,now()),activeSince:null,...changes});
  await dismissField(item,state.regionUuid);
  if (state.regionUuid) await item.setFlag(ID,"gearState.regionUuid",null);
}

const online = state => state.activeSince!==null && runningSeconds(state,now())>0;
const batteryMeter = seconds => ({name:"Battery remaining",value:seconds,max:HOUR,label:clock(seconds)});

export function activeFieldMeter(item) {
  const state = stateFor(item);
  if (Number(item.system.quantity)>0 && online(state)) return batteryMeter(runningSeconds(state,now()));
}

export function viewField(item) {
  const state = stateFor(item), active = online(state), charging = state.chargingSince!==null && !recharged(state,now());
  const remaining = recharged(state,now()) ? HOUR : runningSeconds(state,now());
  return {
    title:"Personal Mana Field",badge:"Small Burst",icon:"fa-circle-dot",
    status:active?"Field online":charging?"Recharging":state.breached?"Field collapsed":"Offline",
    tone:active?"on":state.breached?"danger":"off",
    summary:"Blocks up to 20 damage per incoming attack. A breach collapses the field and halves its remaining power.",
    meters:[charging ? {name:"Recharge time remaining",value:Math.max(0,RECHARGE-(now()-state.chargingSince)),max:RECHARGE,
      label:clock(Math.max(0,RECHARGE-(now()-state.chargingSince)))} : batteryMeter(remaining)],
    controls:[
      {id:active?"off":"on",label:active?"Power off":state.breached?"Restart · Engineering":"Power on",icon:"fa-power-off",
        primary:true,disabled:!active && (charging || !remaining)},
      {id:"place",label:state.regionUuid?"Replace field marker":"Place field marker",icon:"fa-crosshairs",disabled:!active},
      {id:"charge",label:"Begin five-hour recharge",icon:"fa-plug",disabled:active || charging || remaining===HOUR}
    ],
    check:active ? {title:"Resolve an incoming attack",hint:"Enter one attack that crosses the field. The result shows any damage that continues past it.",
      fields:[{key:"damage",label:"Incoming damage"}],action:{id:"impact",label:"Resolve attack",icon:"fa-burst"}} : null,
    footer:"Use the scene marker for the field’s footprint. The table determines how its sphere conforms to walls, ground and objects."
  };
}

export async function useField(item,action,data) {
  const actor = gearOwner(item);
  return gearQueue(actor.uuid,async()=>{
    let state = stateFor(item);
    if (recharged(state,now())) state = {...state,remaining:HOUR,chargingSince:null};
    const active = online(state);
    if (action==="toggle") action = active ? "off" : "on";
    if (action==="on") {
      if (active) return;
      if (state.chargingSince!==null || !runningSeconds(state,now())) throw new Error("Recharge the generator first.");
      if (state.breached) {
        const engineering = skill(actor,"Engineering") ?? skill(actor,"Engineering Lore");
        const roll = await actor.rollSkill(engineering?.id,{title:"Restart Mana Field · Engineering",flavour:"Restart Personal Mana Field"});
        if (!roll || roll.isCritfail || roll.total<4) return;
      }
      if (state.regionUuid) await dismissField(item,state.regionUuid);
      await writeGear(item,{...state,activeSince:now(),breached:false,regionUuid:null});
      await item.show();
    }
    if (action==="off") await stop(item,state);
    if (action==="charge") {
      if (active || state.chargingSince!==null) throw new Error("Power off the generator before charging.");
      await stop(item,state,{chargingSince:now()});
    }
    if (action==="place") {
      if (!active) throw new Error("Power the field on before placing its marker.");
      if (!canvas.ready) throw new Error("Open a scene before placing a field.");
      const existing = state.regionUuid;
      const region = await canvas.regions.placeRegion({
        name:item.name,color:"#339ebc",levels:[canvas.level.id],visibility:CONST.REGION_VISIBILITY.ALWAYS,
        highlightMode:"shapes",shapes:[{type:"circle",x:0,y:0,radius:canvas.grid.size/canvas.grid.distance}],
        flags:{swade:{preset:"sbt",origin:item.uuid},[ID]:{fieldDevice:item.uuid}}
      },{allowRotation:false});
      if (!region?.uuid) return;
      try {
        if (existing) await dismissField(item,existing);
        await writeGear(item,{...state,regionUuid:region.uuid});
      } catch (error) { await dismissField(item,region.uuid); throw error; }
    }
    if (action==="impact") {
      if (!active) throw new Error("This field is offline.");
      const result = fieldImpact(amount(data.get("damage"),"Incoming damage"),runningSeconds(state,now()));
      if (result.breached) await stop(item,state,{breached:true,remaining:result.remaining});
      await post(actor,`<p><strong>${escape(item.name)}</strong> blocked ${result.blocked}. <strong>${result.overflow}</strong> damage got through.${result.breached?" The field collapsed and lost half its remaining power.":""}</p>`);
    }
  });
}

export function installManaFields() {
  CONFIG.queries[removeQuery] = removeRegion;
  watchGear(async item=>{
    if (model(item)!=="field") return;
    await gearQueue(item.actor.uuid,async()=>{
      const state = stateFor(item);
      if (recharged(state,now())) await writeGear(item,{...state,remaining:HOUR,chargingSince:null});
      else if (state.activeSince!==null && !online(state)) await stop(item,state);
      else if (state.activeSince===null && state.regionUuid) {
        await dismissField(item,state.regionUuid);
        await item.setFlag(ID,"gearState.regionUuid",null);
      }
    });
  });
  Hooks.on("deleteItem",(item,_options,userId)=>{
    if (userId===game.user.id && model(item)==="field") void dismissField(item,stateFor(item).regionUuid).catch(report);
  });
}
