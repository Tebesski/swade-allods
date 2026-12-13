import {parseDuration} from "../../swade-better-powers/scripts/cast-results.mjs";
import {flag, slug} from "./shared.mjs";

const owned = (actor,type,key)=>actor?.itemTypes[type]?.some(item=>[flag(item,"key"),item.system.swid,item.name]
  .some(value=>slug(value)===key));

export function installPowerEdgeRules() {
  const extended = item=>owned(item?.actor,"edge","extended-cast");
  Hooks.on("swadeBetterPowersBaseDuration",(item,timing)=>{
    if (timing.duration && extended(item)) timing.duration = {...timing.duration,value:timing.duration.value*2};
  });
  Hooks.on("swadeBetterPowersPrepareAppliedEffect",(item,_cast,effect,{timer})=>{
    if (timer || !extended(item) || flag(effect,"untilNextTurn")) return;
    const duration = parseDuration(item.system.duration);
    if (duration && duration.value===effect.duration.value && duration.units===effect.duration.units) effect.duration.value *= 2;
  });
  Hooks.on("swadeBetterTemplatesPrepareCastPlacement",(item,automation)=>{
    const duration = item?.type==="power" && parseDuration(item.system.duration);
    if (duration && extended(item) && automation.expiration?.enabled &&
        duration.value===automation.expiration.amount && duration.units===automation.expiration.unit) automation.expiration.amount *= 2;
  });
  Hooks.on("swadeBetterPowersMaintenanceLimit",(actor,_timer,limit)=>{
    if (owned(actor,"hindrance","short-lived-magic-major")) limit.seconds=60;
    else if (owned(actor,"hindrance","short-lived-magic-minor")) limit.seconds=3600;
  });
}
