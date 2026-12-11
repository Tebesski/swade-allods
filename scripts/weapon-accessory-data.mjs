import {EFFECTS, GRID, ID} from "./shared.mjs";

export const accessories = {
  scope:{
    name:"Scope",img:"icons/tools/navigation/spyglass-telescope-brass.webp",
    description:"Mount on a long firearm. While using Aim, add another +2 to Shooting at Medium, Long, or Extreme Range. Add +2 to Notice when using the scope to see at a distance."
  },
  gimble:{
    name:"Weapon Gimble",img:"icons/weapons/guns/rifle-sniper-tripod.webp",
    description:"Mount on a two-handed ranged weapon. Negate up to 3 Bulk of the weapon itself and ignore recoil and Minimum Strength penalties when using it. Bows and crossbows are incompatible."
  }
};

export const weaponForms = {
  automatic:"Detect from name and ammunition", "long-firearm":"Long firearm", firearm:"Other firearm",
  bow:"Bow", crossbow:"Crossbow", other:"Other ranged weapon"
};
export const mountId = key => `allods-${key}`;
export const accessoryType = item => item?.flags?.[ID]?.weaponAccessory;

export function weaponAccessorySource(key, {name, img, folder=null, description="", notes="", tags=[], activation="equipped"} = {}) {
  const accessory = accessories[key];
  return {
    name:name || accessory.name,type:"gear",img:img || accessory.img,folder,
    system:{swid:key==="scope"?"scope":"weapon-gimble",source:"Allods",quantity:1,price:2000,equippable:true,equipStatus:1,
      description:`<p>${accessory.description}</p>${description}`,notes},
    flags:{
      [ID]:{key:key==="scope"?"scope":"weapon-gimble",weaponAccessory:key,purchaseTier:"Nice"},
      [GRID]:{item:{customType:mountId(key),slot:mountId(key),bulk:{value:"L"}}},
      [EFFECTS]:{tags:[...new Set([mountId(key),...tags])],flagActivation:activation}
    }
  };
}

export function inferWeaponForm({name="",ammo="",category="",firearm=false,twoHanded=false} = {}) {
  const text = [name,category].join(" ").toLowerCase().replace(/[-_]/g," ");
  if (/\bcrossbows?\b/.test(text)) return "crossbow";
  if (/\b(?:shortbows?|longbows?|bows?)\b/.test(text)) return "bow";
  if (/\b(?:carbines?|rifles?|shotguns?|scatterguns?|muskets?|cannons?)\b/.test(text)) return "long-firearm";
  if (/\b(?:pistols?|revolvers?|holdouts?|handguns?)\b/.test(text)) return "firearm";
  if (firearm) return twoHanded ? "long-firearm" : "firearm";
  if (/\b(?:quarrels?|bolts?)\b/i.test(ammo)) return "crossbow";
  if (/\barrows?\b/i.test(ammo)) return "bow";
  return "other";
}

export function fitsWeaponAccessory(key, {form,ranged,twoHanded}) {
  if (!ranged) return false;
  if (key==="scope") return form==="long-firearm";
  return key==="gimble" && twoHanded && form!=="bow" && form!=="crossbow";
}

export function accessorySlots(profile, previous=[]) {
  const slots = previous.filter(slot=>slot.id!==mountId("scope") && slot.id!==mountId("gimble"));
  for (const [key,{name}] of Object.entries(accessories)) {
    if (fitsWeaponAccessory(key,profile)) slots.push({
      id:mountId(key), label:name, icon:key==="scope"?"crosshairs":"link",types:[mountId(key)]
    });
  }
  return slots;
}
