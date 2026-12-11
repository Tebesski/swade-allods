import {ID, flag, report} from "./shared.mjs";
import {authority, gearOwner, gearQueue, trackedActors} from "./gear-state.mjs";
import {COMBAT, isSwitchedOn, switchGear, switchedEffect, toggleData, usesNativeToggle} from "./gear-toggle.mjs";

const isLoader = item => flag(item,"key")==="cargo-loader";
const operation = item => item?.effects.find(effect=>flag(effect,"cargoLoaderOperation"));
const loaderEffects = item => item.actor.effects.filter(effect=>flag(effect,"gearOrigin")===item.uuid);
export const loaderEffect = item => switchedEffect(item) ?? loaderEffects(item)[0];
const worn = item => Number(item.system.equipStatus)===3 && Number(item.system.quantity ?? 1)>0;

async function operationSource(item) {
  const owned = operation(item);
  if (owned) return owned;
  const pack = game.packs.get(`${ID}.gear`);
  const index = await pack.getIndex({fields:[`flags.${ID}.key`]});
  const entry = index.find(document=>isLoader(document));
  const source = entry && operation(await pack.getDocument(entry._id));
  if (!source) throw new Error("The Cargo Loader operation is missing from the Allods Gear compendium.");
  return source;
}

async function stopLoader(item) {
  const effects = loaderEffects(item);
  if (effects.length) await item.actor.deleteEmbeddedDocuments("ActiveEffect",effects.map(effect=>effect.id));
}

export async function toggleLoader(item) {
  const actor = gearOwner(item);
  return gearQueue(actor.uuid,async()=>{
    if (loaderEffects(item).some(effect=>effect.active)) return stopLoader(item);
    if (usesNativeToggle(item) && isSwitchedOn(item)) {
      const active = switchedEffect(item);
      if (worn(item) && active?.disabled) return active.update({disabled:false});
      return switchGear(item);
    }
    if (!actor.items.has(item.id) || !worn(item)) throw new Error("Equip the cargo loader first.");
    if (usesNativeToggle(item)) return switchGear(item);
    const [effect] = loaderEffects(item);
    const source = (await operationSource(item)).toObject();
    if (!actor.items.has(item.id) || !worn(item)) return;
    const {_id,_stats,flags,...operationData} = source;
    if (effect) return effect.update({disabled:false,"system.changes":source.system.changes});
    return actor.createEmbeddedDocuments("ActiveEffect",[{...operationData,origin:item.uuid,
      flags:{...flags,[ID]:{...flags[ID],gearOrigin:item.uuid}}}]);
  });
}

async function upgradeActiveLoaders() {
  for (const actor of trackedActors()) for (const item of actor.items.filter(isLoader)) {
    if (!item.flags[COMBAT]?.gearToggle) {
      let source = operation(item);
      if (!source) {
        const {_id,_stats,...data} = (await operationSource(item)).toObject();
        [source] = await item.createEmbeddedDocuments("ActiveEffect",[data]);
      }
      await item.setFlag(COMBAT,"gearToggle",toggleData(source.id));
    }
    if (!worn(item)) { await stopLoader(item); continue; }
    for (const effect of loaderEffects(item)) {
      const changes = effect._source.system.changes;
      if (changes.some(change=>change.key==="sbe.addItem")) continue;
      const grants = (await operationSource(item))._source.system.changes.filter(change=>change.key==="sbe.addItem");
      await effect.update({"system.changes":[...changes,...grants]});
    }
  }
}

export function installCargoLoader() {
  Hooks.once("ready",()=>void upgradeActiveLoaders().catch(report));
  Hooks.on("updateItem",item=>{
    if (!isLoader(item) || !item.actor || !authority(item.actor)) return;
    if (loaderEffects(item).length && (!worn(item) || isSwitchedOn(item))) {
      void gearQueue(item.actor.uuid,()=>stopLoader(item)).catch(report);
    }
    if (!worn(item) && isSwitchedOn(item) && usesNativeToggle(item)) {
      void gearQueue(item.actor.uuid,()=>!worn(item) && isSwitchedOn(item)?switchGear(item):undefined).catch(report);
    }
  });
  Hooks.on("deleteItem",(item,_options,userId)=>{
    if (!isLoader(item) || !item.actor || userId!==game.user.id) return;
    void gearQueue(item.actor.uuid,()=>stopLoader(item)).catch(report);
  });
}
