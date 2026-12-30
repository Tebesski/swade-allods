import {ID, dialog, escape, flag, report, selectedActor} from "./shared.mjs";
import {installCargoLoader} from "./cargo-loader.mjs";
import {installGearActions, useGearAction, viewGearAction} from "./gear-actions.mjs";
import {gearConfiguration} from "./gear-configuration.mjs";
import {installWornGearEffects} from "./gear-passives.mjs";
import {model,now,runningSeconds} from "./gear-state.mjs";
import {installManaHud} from "./mana-hud.mjs";
import {installManaFields, useField, viewField} from "./mana-field.mjs";
import {installManaShields, useShield, viewShield} from "./mana-shield.mjs";

const workflows = {
  shield:{view:viewShield,run:useShield},field:{view:viewField,run:useField},
  action:{view:viewGearAction,run:useGearAction}
};
const windows = new Map();
const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api;
const workflowFor = item => {
  const key = flag(item,"key");
  if (key==="combat-mana-potion") return null;
  return workflows[model(item)] ?? (gearConfiguration(key) ? workflows.action : null);
};
export const hasGearControls = item => Boolean(item?.documentName==="Item" && item.isOwner && item.actor?.isOwner && workflowFor(item));

class GearConsole extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    tag:"form",classes:["allods-gear-console"],position:{width:480},window:{resizable:true,icon:"fa-solid fa-toolbox"},
    actions:{gearCommand(_event,button){void this.run(button.dataset.command);}}
  };

  static PARTS = {console:{template:`modules/${ID}/templates/gear-console.hbs`}};

  constructor(item) {
    super({id:`allods-gear-${item.uuid.replaceAll(".","-")}`,window:{title:item.name}});
    this.item = item;
    this.workflow = workflowFor(item);
    this.busy = false;
  }

  async _prepareContext() {
    return {...this.workflow.view(this.item),item:this.item,owner:this.item.actor.name,busy:this.busy};
  }

  _onRender(context,options) {
    super._onRender(context,options);
    this.element.onsubmit = event=>event.preventDefault();
  }

  async _onClose(options) {
    windows.delete(this.item.uuid);
    await super._onClose(options);
  }

  async run(command) {
    if (this.busy) return;
    const data = new FormData(this.element);
    this.busy = true;
    this.element.setAttribute("aria-busy","true");
    for (const button of this.element.querySelectorAll("button[data-command]")) button.disabled = true;
    try { await this.workflow.run(this.item,command,data); }
    catch (error) { report(error); }
    finally {
      this.busy = false;
      if (this.rendered) {
        this.element.removeAttribute("aria-busy");
        await this.render();
      }
    }
  }
}

export async function openGearControls(itemOrActor = selectedActor()) {
  let item = typeof itemOrActor==="string" ? await fromUuid(itemOrActor) : itemOrActor;
  if (item?.documentName==="Actor") {
    const candidates = item.items.filter(entry=>hasGearControls(entry) && Number(entry.system.quantity ?? 1)>0).sort((a,b)=>a.name.localeCompare(b.name));
    if (!candidates.length) throw new Error("This actor has no supported Allods gear.");
    const selection = candidates.length===1 ? candidates[0].id : await dialog().prompt({
      window:{title:`Gear Controls · ${item.name}`},content:`<label>Gear <select name="item">${candidates.map(entry=>
        `<option value="${entry.id}">${escape(entry.name)}</option>`).join("")}</select></label>`,
      ok:{label:"Open controls",callback:(_event,button)=>button.form.elements.item.value},rejectClose:false
    });
    if (!selection) return;
    item = item.items.get(selection);
  }
  if (!hasGearControls(item)) {
    throw new Error("Open supported Allods gear on an actor you own, or select that actor’s token.");
  }
  const app = windows.get(item.uuid) ?? new GearConsole(item);
  windows.set(item.uuid,app);
  await app.render({force:true});
  app.bringToFront();
  return app;
}

export function installGear() {
  installManaFields(); installManaShields(); installGearActions();
  installCargoLoader(); installWornGearEffects();
  installManaHud(openGearControls);
  Hooks.on("preCreateItem",item=>{
    const state = flag(item,"gearState");
    if (!workflowFor(item) || !state || state.activeSince==null && !state.regionUuid) return;
    item.updateSource({[`flags.${ID}.gearState`]:{
      ...state,remaining:runningSeconds(state,now()),activeSince:null,
      ...(state.regionUuid && {regionUuid:null})
    }});
  });
  Hooks.on("getHeaderControlsApplicationV2",(app,controls)=>{
    const item = app.document;
    if (!hasGearControls(item)) return;
    controls.push({action:"allodsGearControls",icon:"fa-solid fa-toolbox",label:"Gear Controls",
      onClick:()=>void openGearControls(item).catch(report)});
  });
  Hooks.on("renderApplicationV2",(app,html)=>{
    const item = app.document;
    if (!hasGearControls(item)) return;
    if (html.querySelector(".allods-open-gear")) return;
    const button = document.createElement("button");
    button.className = "allods-open-gear";
    button.type = "button";
    button.textContent = "Open Gear Controls";
    button.addEventListener("click",()=>void openGearControls(item).catch(report));
    html.querySelector("header.window-header")?.after(button);
  });
  Hooks.on("updateItem",item=>{
    const app = windows.get(item.uuid);
    if (app && !app.busy) void app.render().catch(report);
  });
  Hooks.on("deleteItem",item=>void windows.get(item.uuid)?.close());
  Hooks.on("updateWorldTime",()=>{
    for (const app of windows.values()) if (!app.busy) void app.render();
  });
  for (const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"]) Hooks.on(event,effect=>{
    const itemUuid = flag(effect,"shieldGenerator") ?? flag(effect,"gearOrigin") ?? effect.parent?.uuid;
    const app = windows.get(itemUuid);
    if (app && !app.busy) void app.render().catch(report);
  });
}
