import {parseTargetRange, rangeValues} from "../../swade-better-setting/scripts/targeting-range.mjs";
import {moduleScriptBase} from "../../swade-better-effects/scripts/module-imports.mjs";
import {GRID, ID, dialog, escape, flag, report, slug} from "./shared.mjs";
import {accessories, accessorySlots, accessoryType, fitsWeaponAccessory, inferWeaponForm, mountId, weaponForms} from "./weapon-accessory-data.mjs";

const nativePenalties = ["Recoil","SWADE.Recoil","SWADETOOLS.Recoil","SWADE.MinStr","SWADE.MinimumStrength",
  "Minimum Strength","SWADETOOLS.UnderMinStr","Under MinStr","Under Minimum Strength"];

function weaponProfile(weapon) {
  const metadata = flag(weapon,"equipment");
  const tags = weapon?.flags?.["swade-better-effects"]?.tags ?? [];
  const notes = weapon?.system?.notes ?? "";
  const ranged = weapon?.type==="weapon" && (weapon.system.isRanged ?? Number(weapon.system.rangeType)!==0) &&
    Boolean(String(weapon.system.range ?? "").trim());
  const twoHanded = metadata?.twoHanded ?? (tags.includes("two-handed") || (!!metadata?.handed && metadata.handed!=="bastard") ||
    /\btwo[ -]handed\b/i.test(notes));
  const form = metadata?.weaponForm ?? inferWeaponForm({
    name:weapon?.name,ammo:weapon?.system?.ammo,category:weapon?.system?.category,firearm:tags.includes("firearm"),twoHanded
  });
  return {form,ranged,twoHanded};
}

const readied = item => Boolean(item?.system?.isReadied);
const placement = item => item?.flags?.[GRID]?.placement;
function inMount(accessory,key,weapon,position=placement(accessory)) {
  return accessoryType(accessory)===key && position?.kind==="slot" && position.slot===`${weapon.id}:${mountId(key)}`;
}

function mounted(weapon,key) {
  return readied(weapon) && fitsWeaponAccessory(key,weaponProfile(weapon)) &&
    weapon.flags[GRID]?.item?.slots?.some(slot=>slot.id===mountId(key)) &&
    weapon.actor?.items.some(item=>inMount(item,key,weapon) && Number(item.system.quantity)>0);
}

function scoped(weapon) {
  const fitted = flag(weapon,"equipment")?.scoped || weapon?.flags?.["swade-better-effects"]?.tags?.includes("scoped");
  return fitted ? readied(weapon) && weaponProfile(weapon).ranged : mounted(weapon,"scope");
}

export function scopeRange(distance,range) {
  return Number.isFinite(distance) && range?.length>=3 && distance>range[0] && distance<=(range[3] ?? range[2]*4);
}

function scopeAdjustment(context,target,result) {
  if (context.rollType!=="trait" || !context.roll.includes("ranged") || !context.itemUuid || !target || !canvas.ready) return;
  const actor = context.actorUuid && foundry.utils.fromUuidSync(context.actorUuid);
  const weapon = foundry.utils.fromUuidSync(context.itemUuid);
  if (!(actor?.statuses.has("aiming") || context.roll.includes("aiming")) || !scoped(weapon)) return;
  const skill = actor?.items.get(context.skill?.id);
  if (slug(skill?.system.swid ?? context.skill?.name)!=="shooting") return;
  const source = context.tokenUuid && foundry.utils.fromUuidSync(context.tokenUuid)?.object;
  const targetToken = target.document ? target : target.object;
  if (!source?.center || !targetToken?.center || source.document.parent!==targetToken.document.parent) return;
  const distance = canvas.grid.measurePath([source.center,targetToken.center]).distance;
  const range = parseTargetRange(weapon.system.range,rangeValues(actor));
  if (!scopeRange(distance,range)) return;
  result.value += 2;
  result.applied.push({label:"Scope",value:2});
}

function penaltyLabels() {
  return new Set(nativePenalties.flatMap(label=>[label,game.i18n.localize(label)]).map(slug));
}

function nativeModifiers(actor,skill,_roll,modifiers,options = {}) {
  const trait = slug(skill?.system.swid ?? skill?.name);
  const weapon = typeof options.item==="string" ? actor.items.get(options.item) : options.item;
  if (mounted(weapon,"gimble") && trait!=="fighting") {
    const penalties = penaltyLabels();
    for (let i=modifiers.length-1;i>=0;i--) {
      if (Number(modifiers[i].value)<0 && penalties.has(slug(modifiers[i].label))) modifiers.splice(i,1);
    }
  }
  if (trait!=="notice") return;
  const distant = (options.effectFlags ?? []).includes("distant-notice");
  if (options.suppressChat && !distant) return;
  const canUseScope = actor.items.some(item=>scoped(item) ||
    accessoryType(item)==="scope" && Number(item.system.quantity)>0 && Number(item.system.equipStatus)>0);
  if (canUseScope) modifiers.push({label:"Scope · Distant Notice",value:2,ignore:!distant});
}

function adjustMountedBulk(calculation) {
  const {item,attached,state} = calculation;
  if (fitsWeaponAccessory("gimble",weaponProfile(item)) &&
      attached.some(child=>Number(child.system.quantity)>0 && inMount(child,"gimble",item,state.placements.get(child.id)))) {
    calculation.value = Math.max(0,calculation.value-3);
  }
}

async function configureWeaponMounts(weapon) {
  const profile = weaponProfile(weapon);
  const options = Object.entries(weaponForms).filter(([id])=>id!=="automatic")
    .map(([id,label])=>`<option value="${id}" ${id===profile.form?"selected":""}>${escape(label)}</option>`).join("");
  const config = await dialog().prompt({window:{title:`Weapon mounts · ${weapon.name}`},
    content:`<p>Choose the weapon’s form. Compatible mounts appear in Grid Inventory.</p>
      <label>Weapon form <select name="form">${options}</select></label>
      <label><input type="checkbox" name="twoHanded" ${profile.twoHanded?"checked":""}> Designed to be wielded with two hands</label>`,
    ok:{label:"Save mounts",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
  if (!config || !weapon.isOwner) return;
  const next = {...profile,form:config.get("form"),twoHanded:config.has("twoHanded")};
  for (const [key,accessory] of Object.entries(accessories)) {
    if (!fitsWeaponAccessory(key,next) && weapon.actor?.items.some(item=>inMount(item,key,weapon))) {
      throw new Error(`Remove the mounted ${accessory.name} before changing the weapon’s form.`);
    }
  }
  await weapon.update({
    [`flags.${ID}.equipment.weaponForm`]:next.form,[`flags.${ID}.equipment.twoHanded`]:next.twoHanded,
    [`flags.${GRID}.item.slots`]:accessorySlots(next,weapon.flags[GRID]?.item?.slots)
  });
}

async function installToolsGimble() {
  if (!game.modules.get("swade-tools")?.active) return;
  const base = await moduleScriptBase("swade-tools");
  const {default:CharRoll} = await import(new URL("scripts/class/CharRoll.js",base).href);
  const addModifier = CharRoll.prototype.addModifier;
  CharRoll.prototype.addModifier = function(value,label,...args) {
    if (Number(value)<0 && mounted(this.item,"gimble") && penaltyLabels().has(slug(label))) return;
    return addModifier.call(this,value,label,...args);
  };
  const addFlavor = CharRoll.prototype.addFlavor;
  CharRoll.prototype.addFlavor = function(flavor,...args) {
    if (mounted(this.item,"gimble") && flavor===`<div>${game.i18n.localize("SWADETOOLS.UnderMinStr")}</div>`) return;
    return addFlavor.call(this,flavor,...args);
  };
  const changeStr = CharRoll.prototype.changeStr;
  CharRoll.prototype.changeStr = function(...args) {
    const weapon = this.item;
    if (!mounted(weapon,"gimble")) return changeStr.apply(this,args);
    this.item = new Proxy(weapon,{get(target,key,receiver) {
      return key==="system" ? new Proxy(target.system,{get(data,property) {
        return property==="minStr" ? "" : Reflect.get(data,property);
      }}) : Reflect.get(target,key,receiver);
    }});
    try { return changeStr.apply(this,args); }
    finally { this.item = weapon; }
  };
}

export function installWeaponAccessories() {
  Hooks.on("swadeGridInventoryAdjustMountedBulk",adjustMountedBulk);
  Hooks.on("swadeBetterEffectsTraitAdjustment",scopeAdjustment);
  Hooks.on("swadePreRollSkill",nativeModifiers);
  Hooks.on("getHeaderControlsApplicationV2",(app,controls)=>{
    const weapon = app.document;
    if (!weapon?.isOwner || !app.isEditable || !weaponProfile(weapon).ranged) return;
    controls.push({action:"allodsWeaponMounts",icon:"fa-solid fa-link",label:"Weapon mounts",
      onClick:()=>void configureWeaponMounts(weapon).catch(report)});
  });
  void installToolsGimble().catch(report);
}
