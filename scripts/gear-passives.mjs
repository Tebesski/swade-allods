import {EFFECTS, ID, effectData, flag, report, rollFlag, row} from "./shared.mjs";
import {trackedActors} from "./gear-state.mjs";
import {COMBAT, toggleData} from "./gear-toggle.mjs";

const sense = range => row(`token.flags.${EFFECTS}.senseRule`,{enabled:true,visionMode:"darkvision",range},"override");

const passives = {
  "goggles-of-night":{rules:[sense(10)]},
  "spec-ops-visor":{rules:[sense(null),row("@Skill{Notice}[system.die.modifier]",2,"add",rollFlag("visor-scan"))],tags:["allods-visor"]},
  "periapt-of-health":{rules:[row("sbe.immunity",0,"override",rollFlag("disease"))]},
  "slippers-of-spider-climbing":{rules:[row("@Skill{Athletics}[system.die.modifier]",4,"add",rollFlag("spider-climbing"))],
    tags:["allods-wall-walker"]}
};

export function wornGearEffect(key,name) {
  if (!Object.hasOwn(passives,key)) return;
  return effectData(name,{...passives[key],transfer:key!=="spec-ops-visor",metadata:{wornGearRule:key}});
}

async function refreshOwnedPassives() {
  for (const actor of trackedActors()) for (const item of actor.items) {
    const key = flag(item,"key");
    const source = wornGearEffect(key,item.name);
    if (!source || flag(item,"wornGearRevision")) continue;
    const effects = item.effects.contents;
    const prior = effects.find(effect=>flag(effect,"wornGearRule")===key && !effect.flags[COMBAT]?.gearToggleEffect);
    // Convert an older visor's scan effect into the source for its Toggle.
    const visor = key==="spec-ops-visor" && effects.find(effect=>effect.flags[EFFECTS]?.tags?.includes("allods-visor"));
    let applied = prior;
    if (!applied && visor) {
      const senseChange = source.system.changes[0];
      const changes = visor._source.system.changes;
      await visor.update({transfer:false,[`flags.${ID}.wornGearRule`]:key,
        ...(!changes.some(change=>change.key===senseChange.key) && {"system.changes":[...changes,senseChange]})});
      applied = visor;
    } else if (!applied) {
      [applied] = await item.createEmbeddedDocuments("ActiveEffect",[{...source,img:item.img}]);
    }
    const changes = {[`flags.${ID}.wornGearRevision`]:1};
    if (key==="spec-ops-visor" && !item.flags[COMBAT]?.gearToggle) changes[`flags.${COMBAT}.gearToggle`] = toggleData(applied.id);
    await item.update(changes);
  }
}

export function installWornGearEffects() {
  Hooks.once("ready",()=>{
    const prototype = CONFIG.ActiveEffect.documentClass.prototype;
    const original = Object.getOwnPropertyDescriptor(prototype,"isSuppressed");
    Object.defineProperty(prototype,"isSuppressed",{...original,get() {
      const item = this.parent;
      if (item?.documentName==="Item" && item.actor) {
        const loader = flag(this,"cargoLoaderOperation");
        if (loader || flag(this,"wornGearRule") || flag(this,"gearSelection")) {
          const state = Number(item.system.equipStatus);
          if (Number(item.system.quantity ?? 1)<1 || (loader ? state!==3 : state<2)) return true;
        }
      }
      return original.get.call(this);
    }});
    void refreshOwnedPassives().catch(report);
  });
}
