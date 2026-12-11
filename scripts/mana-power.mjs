import {ID, dialog, escape, selectedActor} from "./shared.mjs";
import {model,trackedActors} from "./gear-state.mjs";
import {useField} from "./mana-field.mjs";
import {useShield} from "./mana-shield.mjs";

export const manaPowerAction = {name:"Toggle Power",type:"macro",macroActor:"self",
  uuid:`Compendium.${ID}.gear-tools.Macro.allodsManaToggle`};
export const manaPowerMacro = {_id:"allodsManaToggle",name:"Toggle Mana Generator",type:"script",scope:"global",
  img:"icons/svg/lightning.svg",command:`const api = game.modules.get("${ID}")?.api;
if (!api) return ui.notifications.warn("Enable SWADE Allods first.");
try { await api.toggleManaPower(typeof item !== "undefined" && item || typeof actor !== "undefined" && actor || undefined); }
catch (error) { api.report(error); }`};
const isGenerator = item => ["shield","field"].includes(model(item));
const actionPath = "system.actions.additional.allodsTogglePower";

export async function toggleManaPower(source = selectedActor()) {
  let item = source;
  if (source?.documentName==="Actor" && source.isOwner) {
    const devices = source.items.filter(item=>isGenerator(item) && item.system.quantity>0);
    if (!devices.length) throw new Error("This actor has no mana generator.");
    const id = devices.length===1 ? devices[0].id : await dialog().prompt({
      window:{title:"Toggle Mana Generator"},
      content:`<label>Generator <select name="device">${devices.map(device=>
        `<option value="${device.id}">${escape(device.name)}</option>`).join("")}</select></label>`,
      ok:{label:"Toggle Power",callback:(_event,button)=>button.form.elements.device.value},rejectClose:false
    });
    if (!id) return;
    item = source.items.get(id);
  }
  if (!isGenerator(item)) throw new Error("Run Toggle Power from a mana generator, or select its owner’s token.");
  return (model(item)==="shield"?useShield:useField)(item,"toggle");
}

export function installManaPower(report) {
  Hooks.on("preCreateItem",item=>{
    if (isGenerator(item) && !item.system.actions?.additional?.allodsTogglePower) {
      item.updateSource({[actionPath]:manaPowerAction});
    }
  });
  const update = async()=>{
    const pack = game.packs.get(`${ID}.gear-tools`);
    if (game.user.isActiveGM && pack && !await pack.getDocument(manaPowerMacro._id)) {
      const wasLocked = pack.locked;
      if (wasLocked) await pack.configure({locked:false});
      try {
        if (!await pack.getDocument(manaPowerMacro._id)) {
          await Macro.create(manaPowerMacro,{pack:pack.collection,keepId:true});
        }
      } finally {
        if (wasLocked) await pack.configure({locked:true});
      }
    }
    for (const actor of trackedActors()) {
      const items = actor.items.filter(item=>isGenerator(item) && !item.system.actions?.additional?.allodsTogglePower);
      if (items.length) await actor.updateEmbeddedDocuments("Item",items.map(item=>({_id:item.id,[actionPath]:manaPowerAction}))).catch(report);
    }
  };
  Hooks.once("ready",()=>void update().catch(report));
}
