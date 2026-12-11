import {EFFECTS, GRID, ID, effectData, escape, rollFlag, row, slug} from "./shared.mjs";
import {accessories, accessorySlots, inferWeaponForm, weaponAccessorySource} from "./weapon-accessory-data.mjs";

export const kinds = {weapon:"Weapon",armour:"Armour",helmet:"Helmet",shield:"Shield",accessory:"Accessory"};
export const tiers = [
  ["Pocket Change",170],["Everyday",420],["Well-Made",830],["Nice",2000],["Costly",4200],
  ["Budget Stretch",8300],["Significant",16700],["Investment",40000],["Major",83300],
  ["Extravagance",150000],["Luxury",250000]
];
export const technologies = {
  simple:{label:"Simple",tier:3,points:2},
  standard:{label:"Conventional",tier:5,points:2},
  blackpowder:{label:"Blackpowder firearm",tier:6,points:2,firearm:true},
  cordite:{label:"Cordite firearm",tier:7,points:3,firearm:true},
  modern:{label:"Modern",tier:7,points:4},
  special:{label:"Specialised",tier:7,points:4},
  mana:{label:"Mana-tech",tier:8,points:4},
  super:{label:"Super (conventional base)",tier:5,points:2}
};
export const enchantments = ["None","Lesser","Greater","Superior"];
export const qualities = {crude:-2, cheap:-1, standard:0, expensive:1, masterwork:2};
export const recharges = [
  "Before the next attack","One action","Once per encounter","Expendable accumulator","Specialised equipment between encounters"
];
export const rechargeCosts = [0,1,2,2,3];
export const icons = {
  weapon:[
    ["Sword","icons/weapons/swords/greatsword-crossguard-steel.webp"],
    ["Axe","icons/weapons/axes/axe-battle-simple.webp"],
    ["Weapon","systems/swade/assets/icons/weapon.svg"]
  ],
  armour:[
    ["Plate","icons/equipment/chest/breastplate-banded-steel.webp"],
    ["Leather","icons/equipment/chest/breastplate-collared-leather-brown.webp"],
    ["Armour","systems/swade/assets/icons/armor.svg"]
  ],
  helmet:[
    ["Steel cap","icons/equipment/head/cap-steel.webp"],
    ["Leather cap","icons/equipment/head/cap-leather-brown.webp"],
    ["Helmet","systems/swade/assets/icons/armor.svg"]
  ],
  shield:[
    ["Round shield","icons/equipment/shield/shield-round-boss-wood-brown.webp"],
    ["Tower shield","icons/equipment/shield/wardoor-wooden-plank-boss-steel.webp"],
    ["Shield","systems/swade/assets/icons/shield.svg"]
  ],
  accessory:Object.values(accessories).map(({name,img})=>[name,img])
};
export const money = price => `${Number(price).toLocaleString("en-US")}ℳ`;
export const defaultDraft = () => ({
  kind:"weapon",name:"",tech:"standard",enchantment:0,tier:"",quality:"standard",folder:"",
  img:"",tags:"",activation:"equipped",description:"",notes:"",luxuryPrice:"",choices:[],handed:"",element:"",viewport:false,
  area:"small",lowerDamage:"2d4",shots:1,ammo:"",recharge:"",capacity:1,chargeMode:"chosen",nonlethal:false,
  entangleOnly:false,natural:false,protection:"",hazard:"",mystic:"",curse:"",custom:[],weaponForm:"automatic",accessory:"scope"
});

const dice = [4,6,8,10,12];
const ranges = ["point-blank-range","short-range","medium-range","long-range","extreme-range"];
const rangeInches = [1,3,4,5,6];
const raisedDice = ["low-raise-die","no-raise-die","high-raise-die","very-high-raise-die","extreme-raise-die"];
const bulkKinds = {
  weapon:{light:"L",heavy:"2"},
  armour:{weightless:"—","very-light":"1",light:"2",heavy:"4","very-heavy":"5","extremely-heavy":"6"},
  helmet:{"very-light":"L",light:"1",heavy:"3"}
};
const baseBulk = {weapon:"1",armour:"3",helmet:"2"};
const shieldSizes = ["medium-shield","large-shield"];
const shieldProfiles = {
  small:{cover:2,crouchedCover:2,bulk:["L","1","2","3"]},
  medium:{cover:2,crouchedCover:4,bulk:["—","1","2","3"]},
  large:{cover:4,crouchedCover:6,bulk:["1","2","3","4"]}
};
export const coverName = value => ["—","Light","Medium","Heavy"][value/2];
const res = {"clothing":0,"low-resilience":1,"high-resilience":3,"extreme-resilience":4};
const protection = {"low-protection":1,"medium-protection":2,"high-protection":3,"extreme-protection":4};
const ablative = {"light-ablative":1,"medium-ablative":2,"heavy-ablative":3,"very-heavy-ablative":4};
const selectValue = (values, has, fallback) => Object.entries(values).find(([key])=>has(key))?.[1] ?? fallback;
const adjustDie = (die, steps) => dice[Math.min(4,Math.max(0,dice.indexOf(die)+steps))];
const byItem = (name,rules) => effectData(name,{transfer:true,rules});

export function availableAbilities(catalog, kind) {
  return catalog[kind].filter(ability=>ability.id!=="crude" && !Object.hasOwn(qualities,ability.id));
}

const show = (label,ids) => ({label,view:"abilities",ids});
const edit = (label,field,view="abilities") => ({label,view,field});
const showAmmo = show("Show Ammo",["ammo"]);
const showRange = show("Show range abilities",ranges);
const editManufacture = edit("Set manufacture","tech","design");
const editEnchantment = edit("Set enchantment","enchantment","design");
const editHanded = edit("Choose a Two-Handed benefit","handed");
const editArea = edit("Choose a template","area");
const reviewChosen = {label:"Review chosen abilities",view:"abilities",chosen:true};

export function deriveEquipment(draft,catalog) {
  const {kind,tech,handed} = draft;
  if (kind==="accessory") return {accessory:accessories[draft.accessory],issues:[],errors:[],tier:4,price:2000,bulk:"L",tags:[]};
  const weapon = kind==="weapon";
  const helmet = kind==="helmet";
  const shield = kind==="shield";
  const list = availableAbilities(catalog,kind);
  const selected = list.flatMap(ability=>{
    const pick = draft.choices.find(choice=>choice.id===ability.id);
    return pick ? [{...ability,...pick,points:ability.points*(ability.id==="area-effect" && draft.area!=="cone" ?
      ["small","medium","large"].indexOf(draft.area)+1 : 1)}] : [];
  });
  const has = key => selected.some(ability=>ability.id===key);
  const issues = new Map();
  const atLeast = (when,test,message,...actions) => {
    if (when && !test) issues.set(message,{message,actions:actions.filter(Boolean)});
  };
  const need = (id,test,message,...actions) => atLeast(has(id),test,message,...actions);
  const exclusive = (ids,label) => atLeast(ids.filter(has).length>1,false,`Choose one ${label}.`,show(`Review ${label} choices`,ids));
  const enchantment = Number(draft.enchantment);
  const magic = enchantment>0;
  const advanced = magic || tech==="mana";
  const manufacture = technologies[tech];
  const cordite = tech==="cordite";
  const rangeIndex = ranges.findIndex(has);
  const ranged = rangeIndex>=0;
  const missile = has("ammo");
  const firearm = has("gun") || Boolean(manufacture.firearm);
  const area = has("area-effect");
  const cone = area && draft.area==="cone";
  const spread = has("two-handed") && handed==="spread";
  const shieldSize = has("large-shield") ? "large" : has("medium-shield") ? "medium" : "small";
  const shieldProfile = shieldProfiles[shieldSize];
  const viewport = shieldSize!=="small" && draft.viewport;
  const isTwo = has("two-handed") && handed!=="bastard";
  const weaponForm = draft.weaponForm==="automatic" ? inferWeaponForm({
    name:draft.name,ammo:draft.ammo,firearm,twoHanded:isTwo
  }) : draft.weaponForm;
  const weaponProfile = {form:weaponForm,ranged,twoHanded:isTwo};
  const armour = selectValue(res,has,2);
  const extraArmor = has("heavily-reinforced") ? 2 : Number(has("reinforced"));
  const soak = selectValue(ablative,has,0);
  const armorVs = selectValue(protection,has,0);
  const custom = draft.custom.map(ability=>({...ability,name:ability.name.trim(),points:Number(ability.points)}));
  const pointsOf = ability => Number.isInteger(ability.points) ? ability.points : 0;
  const selectedMagic = [...selected,...custom].filter(ability=>ability.magic && ability.points>0);
  const magicSpend = selectedMagic.reduce((sum,ability)=>sum+pointsOf(ability),0);
  const charged = selected.filter(ability=>ability.charged && ability.points>0);
  const recharge = draft.recharge==="" ? -1 : Number(draft.recharge);
  const charge = rechargeCosts[recharge] ?? 0;
  const quality = qualities[draft.quality];
  const budget = manufacture.points+enchantment+quality;
  const spent = [...selected,...custom].reduce((sum,ability)=>sum+pointsOf(ability),0)-charge;
  const remaining = budget-spent;
  const baseTier = draft.tier==="" ? manufacture.tier : Number(draft.tier);
  const effectiveTier = baseTier+enchantment;
  const qualityTier = effectiveTier+quality;
  const unused = Math.max(0,Math.min(remaining,quality+2,qualityTier-1));
  const tier = Math.min(11,Math.max(1,qualityTier-unused));
  const luxuryPrice = Number(draft.luxuryPrice);
  const validLuxury = Number.isSafeInteger(luxuryPrice) && luxuryPrice>=tiers[10][1];
  const price = tier===11 && validLuxury ? luxuryPrice : tiers[tier-1][1];

  const editTier = edit("Set base purchase tier override","tier","design");
  const drawbacks = list.filter(ability=>ability.points<0 && !has(ability.id)).map(ability=>ability.id);
  atLeast(effectiveTier>11,false,"This enchantment would raise the base tier above Luxury.",editTier,editEnchantment);
  atLeast(qualityTier<1 || qualityTier>11,false,"Choose a base tier that allows the full quality adjustment.",editTier,edit("Set quality","quality","design"));
  atLeast(tier===11 && draft.luxuryPrice!=="",validLuxury,"Enter a whole Luxury price of 250,000ℳ or more.",edit("Set Luxury price","luxuryPrice","design"));
  atLeast(remaining<0,false,`Free up ${-remaining} ability point${remaining===-1?"":"s"}.`,
    drawbacks.length>0 && show("Show available drawbacks",drawbacks),reviewChosen);
  atLeast(magic,magicSpend>=enchantment,`Mark at least ${enchantment} point${enchantment===1?"":"s"} of positive abilities as magical.`,reviewChosen);
  atLeast(custom.some(entry=>!entry.name || !Number.isInteger(entry.points)),false,"Name each custom ability and give it an integer point value.",reviewChosen);
  atLeast(manufacture.firearm,weapon && missile,`${manufacture.label} manufacture requires a weapon with Ammo.`,weapon && showAmmo,editManufacture);
  atLeast(charged.length>0,recharge>=0,"Choose how the linked abilities recharge.",edit("Set recharge","recharge"));
  atLeast(recharge>=0,charged.length>0,"Link at least one positive ability to the charge.",reviewChosen);
  atLeast(charge>0,charged.reduce((sum,ability)=>sum+ability.points,0)>=charge,"The recharge discount exceeds the value of the linked abilities.",
    charged.length>0 && edit("Set recharge","recharge"),reviewChosen);
  atLeast(recharge>=0,Number.isInteger(Number(draft.capacity)) && Number(draft.capacity)>0,"Enter a positive charge capacity.",
    charged.length>0 && edit("Set charge capacity","capacity"));
  for (const key of ["indestructible","mystic-edge","returning","minor-hindrance","major-hindrance","weightless"]) {
    need(key,magic,`${list.find(ability=>ability.id===key)?.name} requires an enchantment.`,editEnchantment);
  }
  need("mystic-edge",draft.mystic.trim(),"Name the Edge granted by Mystic Edge.",edit("Name the Edge","mystic"));
  atLeast(has("minor-hindrance") || has("major-hindrance"),draft.curse.trim(),"Name the curse’s Hindrance.",edit("Name the Hindrance","curse"));
  exclusive(["minor-hindrance","major-hindrance"],"curse severity");
  exclusive(shield?["light","heavy","very-heavy"]:Object.keys(bulkKinds[kind]),"Bulk ability");
  if (weapon || shield) {
    exclusive(raisedDice,"raise-damage ability");
    exclusive(["strong-defence","weak-defence"],"defence value");
    exclusive(["penetrating","high-penetration","low-penetration"],"general AP value");
    exclusive(["tough","very-tough","fragile","very-fragile","indestructible"],"durability ability");
    exclusive(["balanced","demanding"],"Strength adjustment");
    need("elemental",catalog.elemental.some(entry=>entry.id===draft.element),"Choose an elemental benefit.",edit("Choose an elemental benefit","element"));
    atLeast(has("elemental") && draft.element && draft.element!=="flaming",magic,"This elemental effect requires an enchantment.",
      editEnchantment,edit("Choose an elemental benefit","element"));
  }
  if (weapon) {
    exclusive(ranges,"range ability");
    exclusive(["high-damage","very-high-damage","low-damage"],"melee damage ability");
    exclusive(["high-powered","very-high-powered","very-low-powered","low-powered"],"ranged damage ability");
    exclusive(["concealable","unwieldy","always-ready"],"readiness ability");
    exclusive(["carried","unwieldy"],"Carried or Unwieldy ability");
    exclusive(["unstable","backlash","dangerous"],"mishap ability");
    exclusive(["double-barrel","automatic"],"rate-of-fire ability");
    for (const key of ["ammo","area-effect","non-melee","inaccurate","returning"]) {
      need(key,ranged,`${list.find(ability=>ability.id===key).name} requires a range ability.`,showRange);
    }
    for (const key of ["accuracy","point-blank-range","gun","winch","slow-reload","one-handed-shot"]) {
      need(key,missile,`${list.find(ability=>ability.id===key).name} requires Ammo.`,showAmmo);
    }
    for (const key of ["automatic","double-barrel","multishot","snapfire"]) {
      need(key,firearm && missile,`${list.find(ability=>ability.id===key).name} requires a gunpowder or cordite missile weapon.`,
        !missile && showAmmo,!firearm && show("Show Gun",["gun"]),!firearm && editManufacture);
    }
    for (const key of ["high-powered","very-high-powered","low-powered","very-low-powered"]) {
      need(key,(missile || area) && !spread,`${list.find(ability=>ability.id===key).name} requires missile or area damage without Spread.`,
        !missile && !area && show("Show Ammo and Area-Effect",["ammo","area-effect"]),spread && editHanded);
    }
    need("non-melee",!has("weak-defence") && !has("strong-offence") && !has("reach"),"A Non-Melee weapon cannot use Weak Defence, Strong Offence or Reach.",
      show("Review conflicting abilities",["non-melee","weak-defence","strong-offence","reach"].filter(has)));
    need("dangerous",!ranged,"Dangerous is melee only.",show("Review range and Dangerous",[...ranges,"dangerous"].filter(has)));
    need("mounted",!ranged,"Mounted is melee only.",show("Review range and Mounted",[...ranges,"mounted"].filter(has)));
    need("low-damage",!missile,"Low Damage is unavailable for a missile weapon.",show("Review Ammo and Low Damage",["ammo","low-damage"]));
    need("always-ready",draft.natural,"Always Ready requires a natural weapon.",edit("Review Natural weapon","natural"));
    need("avoidable",area && !cone,"Avoidable requires a burst template.",area ? editArea : show("Show Area-Effect",["area-effect"]));
    need("grenade",has("avoidable"),"Grenade requires Avoidable.",show("Show Avoidable",["avoidable"]));
    need("unstable",cordite,"Unstable requires cordite manufacture.",edit("Choose cordite manufacture","tech","design"));
    need("entangling",!has("no-raise-die"),"Entangling needs a raise die.",show("Review raise-die choices",raisedDice));
    need("winch",!raisedDice.some(has),"Winch replaces other raise-die choices.",show("Review conflicting abilities",["winch",...raisedDice.filter(has)]));
    need("stun-charge",advanced && charged.some(ability=>ability.id==="stun-charge"),"Stun Charge must be linked to a charge on enchanted or mana-tech equipment.",
      !advanced && editEnchantment,!advanced && editManufacture,
      !charged.some(ability=>ability.id==="stun-charge") && edit("Link Stun Charge","ability-stun-charge-charged"));
    need("one-handed-shot",isTwo,"One-Handed Shot requires a two-handed missile weapon.",
      has("two-handed") ? editHanded : show("Show Two-Handed",["two-handed"]));
    need("two-handed",catalog.handed.some(entry=>entry.id===handed),"Choose the benefit of Two-Handed.",editHanded);
    atLeast(has("two-handed") && handed==="burst",has("automatic"),"Two-Handed Burst requires Automatic.",show("Show Automatic",["automatic"]),editHanded);
    atLeast(has("two-handed") && handed==="power",firearm && !spread,"Two-Handed Power requires a firearm without Spread.",
      !firearm && show("Show Gun",["gun"]),!firearm && editManufacture,editHanded);
    atLeast(has("two-handed") && handed==="range",missile,"Two-Handed Range requires Ammo.",showAmmo,editHanded);
    atLeast(has("two-handed") && handed==="very-heavy",!has("light") && !has("heavy"),"Two-Handed Very Heavy replaces other Bulk abilities.",
      show("Review Bulk abilities",["light","heavy"]),editHanded);
    atLeast(spread,has("multishot"),"Spread requires Multishot.",show("Show Multishot",["multishot"]),editHanded);
    atLeast(cone,missile && has("multishot") && !has("automatic") && !has("double-barrel") && !spread,"A cone needs Ammo, Multishot, and RoF 1 without Spread.",
      !missile && showAmmo,!has("multishot") && show("Show Multishot",["multishot"]),
      (has("automatic") || has("double-barrel")) && show("Review rate of fire",["automatic","double-barrel"]),spread && editHanded,editArea);
    atLeast(draft.entangleOnly,has("entangling"),"Entangle-only requires Entangling.",show("Show Entangling",["entangling"]));
    atLeast(missile,Number.isInteger(Number(draft.shots)) && Number(draft.shots)>0,"Enter a positive ammunition capacity.",edit("Set ammunition capacity","shots"));
  } else if (shield) {
    exclusive(shieldSizes,"shield size");
    need("deploy-shield",has("large-shield"),"Deploy Shield requires Large Shield.",
      show("Show Large Shield",["large-shield"]));
    need("no-cover",shieldSize==="small" && !has("weak-defence"),"No Cover requires a Small Shield with a Parry bonus.",
      show("Review conflicting shield abilities",["no-cover",...shieldSizes,"weak-defence"].filter(has)));
    need("brace-and-guard",!has("no-cover"),"Brace and Guard requires Cover.",
      show("Review Brace and Guard and No Cover",["brace-and-guard","no-cover"]));
    need("shutter-reflex",viewport,"Shutter Reflex requires a viewport on a Medium or Large Shield.",
      shieldSize==="small" ? show("Show shield sizes with viewports",shieldSizes) : edit("Add a viewport","viewport"));
  } else {
    exclusive(Object.keys(res),"base Armour value");
    exclusive(Object.keys(protection),"Protection value");
    exclusive(Object.keys(ablative),"ablative value");
    exclusive(["reinforced","heavily-reinforced"],"reinforcement value");
    exclusive(["comfortable","uncomfortable"],"comfort ability");
    exclusive(["fast-don","slow-don"],"donning ability");
    exclusive(["awkward","very-awkward"],"Pace penalty");
    for (const key of ["extreme-resilience","heavy-armour","sealed","full-environmental","low-protection","medium-protection","high-protection","extreme-protection"]) {
      const allowed = helmet && key==="medium-protection" ? tech==="modern" || tech==="mana" : advanced;
      need(key,allowed,`${list.find(ability=>ability.id===key)?.name} requires ${helmet && key==="medium-protection"?"modern or mana-tech manufacture":"enchantment or mana-tech manufacture"}.`,
        editManufacture,!(helmet && key==="medium-protection") && editEnchantment);
    }
    need("mask",tech==="super","Mask requires a Super design.",editManufacture);
    need("rigid",!has("clothing") && !has("soft"),"Rigid cannot be combined with Clothing or Soft.",
      show("Review conflicting abilities",["rigid","clothing","soft"].filter(has)));
    need("impenetrable",armorVs>0,"Impenetrable requires Protection.",show("Show Protection abilities",Object.keys(protection)));
    need("full-absorption",soak>0,"Full Absorption requires an ablative ability.",show("Show ablative abilities",Object.keys(ablative)));
    need("open",!has("visor"),"Choose Open or Visor.",show("Review Open and Visor",["open","visor"]));
    atLeast(soak>armour,false,"Ablative absorption cannot exceed base Armour.",
      show("Review ablative abilities",Object.keys(ablative)),show("Review base Armour abilities",Object.keys(res)));
    atLeast(armorVs>0,draft.protection.trim(),"Specify the damage type for Protection.",edit("Set Protection damage type","protection"));
    need("environmental",draft.hazard.trim(),"Specify the hazard for Environmental.",edit("Set environmental hazard","hazard"));
  }

  const bulk = shield ? shieldProfile.bulk[selectValue({light:0,heavy:2,"very-heavy":3},has,1)]
    : draft.natural && weapon ? "—" : isTwo && handed==="very-heavy" ? "3" : selectValue(bulkKinds[kind],has,baseBulk[kind]);
  const standardStr = bulk==="—" ? 0 : dice[Math.min(4,Math.max(0,Number(bulk==="L"?1:bulk)-1))];
  const str = standardStr ? adjustDie(standardStr,Number(has("demanding"))-Number(has("balanced"))) : has("demanding") ? 4 : 0;
  const structure = selectValue({indestructible:"Indestructible","very-tough":15,tough:12,fragile:8,"very-fragile":5},has,10);
  const parry = Number(shield)+Number(has("strong-defence"))-Number(has("weak-defence"));
  const shieldStats = shield ? {
    size:shieldSize,viewport,cover:has("no-cover")?0:shieldProfile.cover,crouchedCover:has("no-cover")?0:shieldProfile.crouchedCover,
    armour:has("no-cover")?null:selectValue({"very-fragile":2,fragile:3,tough:5,"very-tough":6},has,4),
    wounds:has("tough") || has("very-tough") ? 3 : null
  } : null;
  const reach = Number(has("reach"))+Number(has("two-handed") && handed==="polearm");
  const ap = selectValue({"high-penetration":2,penetrating:1,"low-penetration":-1},has,0);
  const rof = has("automatic") ? 3 : has("double-barrel") ? 2 : 1;
  const raiseDie = adjustDie(6,selectValue({"low-raise-die":-1,"high-raise-die":1,"very-high-raise-die":2,"extreme-raise-die":3},has,0));
  const raiseDice = Number(!has("no-raise-die") && !has("entangling"));
  const meleeDamage = adjustDie(shield?4:6,selectValue({"very-high-damage":2,"high-damage":1,"low-damage":-1},has,0)
    + (isTwo && handed==="damage" ? 2 : 0));
  const rangedDamage = selectValue({"very-high-powered":"2d8","high-powered":"2d6+1","low-powered":"2d4+1","very-low-powered":draft.lowerDamage},has,"2d6");
  const poweredDamage = isTwo && handed==="power" ? rangedDamage.replace(/d(4|6|8|10|12)/g,(_,die)=>`d${adjustDie(Number(die),1)}`) : rangedDamage;
  const baseRange = ranged ? rangeInches[rangeIndex]*(missile ? 2+Number(has("accuracy"))+Number(isTwo && handed==="range") : 1) : 0;
  const range = baseRange ? [baseRange,baseRange*2,baseRange*4].join("/") : "";
  const damage = draft.entangleOnly ? "" : missile || area ? poweredDamage : `@str+d${meleeDamage}`;
  const locations = {head:helmet || has("mask"),torso:!helmet,arms:has("sleeves"),legs:has("leggings")};
  const tags = [
    magic && "magical", tech==="mana" && "mana-tech", cordite && "cordite", firearm && "firearm",
    has("two-handed") && (handed==="bastard" ? "versatile" : "two-handed"), draft.natural && "natural-weapon",
    has("rigid") || helmet && !has("clothing") && !has("flexible") ? "rigid-armour" : "",
    has("sealed") && "sealed-armour", has("heavy-armour") && "heavy-armour", has("heavy-weapon") && "heavy-weapon",
    has("elemental") && ({flaming:"fire",cold:"cold",corrosive:"acid",electrifying:"electric"})[draft.element],
    has("snapfire") && "snapfire", spread && "spread", has("scoped") && "scoped"
  ].filter(Boolean);
  return {selected,custom,charged,errors:[...issues.keys()],issues:[...issues.values()],spent,budget,remaining,tier,baseTier,effectiveTier,unused,price,bulk,str,structure,parry,
    reach,ap,rof,raiseDie,raiseDice,meleeDamage,damage,range,locations,armour,extraArmor,armorVs,soak,recharge,charge,
    tags,shield:shieldStats,missile,firearm,ranged,area,cone,spread,isTwo,has,quality,weaponProfile};
}

export function buildEquipmentSource(draft, plan, catalog) {
  const customTags = draft.tags.split(/[,\n]/).map(tag=>slug(tag).slice(0,80)).filter(Boolean);
  if (plan.accessory) return weaponAccessorySource(draft.accessory,{
    name:draft.name.trim(),img:draft.img,folder:draft.folder || null,
    description:draft.description.trim() ? `<p>${escape(draft.description.trim()).replace(/\n/g,"<br>")}</p>` : "",
    notes:draft.notes.trim(),tags:customTags,activation:draft.activation
  });
  const {has,shield,missile,ranged,cone,spread,firearm,damage,bulk,str,charged} = plan;
  const weapon = draft.kind==="weapon";
  const type = shield ? "shield" : weapon ? "weapon" : "armor";
  const base = charged.length ? deriveEquipment({...draft,recharge:"",choices:draft.choices.filter(ability=>!ability.charged)},catalog) : plan;
  const tags = [...new Set([...plan.tags,...customTags])];
  const notes = [];
  if (draft.notes.trim()) notes.push(draft.notes.trim());
  if (plan.reach) notes.push(`Reach ${plan.reach}″`);
  if (plan.extraArmor) notes.push(`+${plan.extraArmor} Armour against attacks without a raise`);
  if (plan.armorVs) notes.push(`+${plan.armorVs} Armour vs. ${draft.protection.trim()}`);
  if (plan.soak) notes.push(`Ablative absorption ${plan.soak}`);
  if (has("soft")) notes.push("Double Bulk when wet");
  if (has("mystic-edge")) notes.push(`Mystic Edge: ${draft.mystic.trim()}`);
  if (draft.curse.trim() && (has("minor-hindrance") || has("major-hindrance"))) notes.push(`Curse: ${draft.curse.trim()}`);
  if (has("environmental")) notes.push(`Environmental protection: ${draft.hazard.trim()}`);
  if (charged.length) {
    notes.push(`Charge ${draft.capacity} · ${recharges[plan.recharge]} · ${draft.chargeMode==="automatic"?"automatic on hit":"chosen on hit"} · ${charged.map(a=>a.name).join(", ")}`);
    if (plan.raiseDie!==base.raiseDie) notes.push(`Use d${plan.raiseDie} bonus damage for a raised charged strike`);
  }
  if (draft.nonlethal) notes.push("Nonlethal only");
  if (draft.entangleOnly) notes.push(`Touch attack, no damage. Use d${plan.raiseDie} for the opposed escape roll.`);
  if (shield) {
    notes.push(`${shield.size[0].toUpperCase()+shield.size.slice(1)} Shield · One hand · Toughness ${plan.structure==="Indestructible"?"Infinite":plan.structure}`);
    if (shield.cover) notes.push(`${coverName(shield.cover)} Cover · ${coverName(shield.crouchedCover)} when crouched or prone · Shield Armour ${shield.armour}`);
    else notes.push("No Cover");
    if (shield.size!=="small") notes.push(shield.size==="large"?"Carried":"Unwieldy");
    if (shield.viewport) notes.push("Viewport");
    if (shield.wounds) notes.push(`${shield.wounds} shield Wound levels`);
  }
  const abilities = [...plan.selected,...plan.custom].map(ability=>
    `<li><strong>${escape(ability.name)} (${ability.points>0?"+":""}${ability.points})</strong> ${escape(ability.text ?? "")}</li>`);
  if (has("two-handed")) abilities.push(`<li><strong>Two-Handed benefit</strong> ${escape(catalog.handed.find(entry=>entry.id===draft.handed)?.text)}</li>`);
  if (has("elemental")) abilities.push(`<li><strong>Elemental benefit</strong> ${escape(catalog.elemental.find(entry=>entry.id===draft.element)?.text)}</li>`);
  const system = {
    swid:slug(draft.name),source:"Allods",quantity:1,price:plan.price,
    minStr:str ? `d${str}` : "",notes:notes.join(" · "),equipStatus:1,
    description:`${draft.description.trim() ? `<p>${escape(draft.description.trim()).replace(/\n/g,"<br>")}</p>`:""}
      <p><strong>${escape(tiers[plan.tier-1][0])}</strong> · ${money(plan.price)} · Bulk ${bulk} · ${plan.spent}/${plan.budget} ability points</p>
      ${abilities.length ? `<ul>${abilities.join("")}</ul>` : ""}
      ${notes.length ? `<ul>${notes.map(note=>`<li>${escape(note)}</li>`).join("")}</ul>` : ""}`
  };
  const flags = {
    [ID]:{equipment:{
      kind:draft.kind,tech:draft.tech,baseTier:plan.baseTier,tier:plan.tier,quality:draft.quality,
      enchantment:Number(draft.enchantment),abilityPoints:{spent:plan.spent,max:plan.budget},
      abilities:plan.selected.map(({id,magic,charged})=>({id,magic:Boolean(magic),charged:Boolean(charged)})),
      custom:plan.custom,objectToughness:weapon || shield?plan.structure:null,reach:plan.reach,
      ...(weapon?{weaponForm:plan.weaponProfile.form,twoHanded:plan.weaponProfile.twoHanded,scoped:has("scoped")} : {}),
      handed:has("two-handed")?draft.handed:null,shield:shield?.size ?? null,reinforcement:plan.extraArmor,
      ...(shield ? {shieldArmour:shield.armour,crouchedCover:shield.crouchedCover,shieldWounds:shield.wounds,viewport:shield.viewport} : {}),
      ablative:plan.soak?{max:plan.soak,value:plan.soak,full:has("full-absorption")}:null,
      protection:plan.armorVs?{amount:plan.armorVs,type:draft.protection.trim(),impenetrable:has("impenetrable")}:null,
      charge:charged.length?{capacity:Number(draft.capacity),recharge:plan.recharge,mode:draft.chargeMode,
        powered:{damage,ap:plan.ap,range:plan.range,reach:plan.reach,rof:plan.rof,raiseDie:plan.raiseDie}}:null
    }},
    [GRID]:{item:{bulk:{value:bulk},...(weapon?{slots:accessorySlots(plan.weaponProfile)}:{})},
      ...(weapon && draft.natural ? {naturalWeapon:true} : {})},
    [EFFECTS]:{tags,flagActivation:draft.activation}
  };
  const effects = [];
  const add = (name,...rules) => effects.push(byItem(name,rules));
  if (shield) {
    Object.assign(system,{
      parry:plan.parry,cover:shield.cover,bonusDamageDie:plan.raiseDie,bonusDamageDice:plan.raiseDice,
      actions:{trait:"Fighting",additional:{bash:{name:"Shield Bash Damage",type:"damage",override:damage,ap:plan.ap}}}
    });
  } else if (weapon) {
    const {ap,rof,raiseDice,raiseDie} = base;
    const trait = missile?"Shooting":ranged && has("non-melee")?"Athletics":"Fighting";
    const additional = {};
    const addAction = (id,name,type,extra) => {additional[id] = {name,type,...extra};};
    if (charged.length && damage) addAction("charged","Charged Damage","damage",
      {override:damage,ap:plan.ap,isHeavyWeapon:has("heavy-weapon")});
    if (ranged && trait==="Fighting") addAction("throw","Throw","trait",{override:"Athletics"});
    if (missile && !has("non-melee")) {
      addAction("strike","Melee Attack","trait",{override:"Fighting",modifier:has("strong-offence")?"1":""});
      addAction("meleeDamage","Melee Damage","damage",{override:`@str+d${plan.meleeDamage}`});
    }
    if (has("one-handed-shot")) addAction("oneHand","One-Handed Shot","trait",{override:"Shooting",modifier:"-2"});
    if (has("two-handed") && draft.handed==="bastard") addAction("twoHand","Two-Handed Damage","damage",{override:`@str+d${adjustDie(plan.meleeDamage,1)}`});
    if (spread) {
      const die = damage.match(/d\d+/)?.[0] ?? "d6";
      addAction("short","Short Range Damage","damage",{override:`3${die}`});
      addAction("long","Long Range Damage","damage",{override:`1${die}`});
    }
    if (firearm && !spread && !cone && (has("multishot") || has("two-handed") && draft.handed==="burst")) {
      const burst = has("multishot") && draft.handed==="burst";
      addAction("burst",burst?"Three Round Burst":"Double Tap","trait",{override:"Shooting",modifier:burst?"2":"1",resourcesUsed:burst?3:2,dice:1});
      addAction("burstDamage","Burst Damage","damage",{override:damage,modifier:burst?"2":"1"});
    }
    const modifier = Number(trait==="Fighting" && has("strong-offence")) + 2*Number(spread || cone)
      + 2*Number(draft.entangleOnly) - Number(has("exotic"));
    system.actions = {trait,traitMod:modifier?String(modifier):"",additional};
    system.bonusDamageDie = raiseDie;
    system.bonusDamageDice = raiseDice;
    system.parry = base.parry-Number(has("exotic"));
    Object.assign(system,{
      damage:base.damage, range:base.range, rangeType:base.ranged?(has("non-melee")?1:2):0, rof,
      shots:missile?Number(draft.shots):0,currentShots:missile?Number(draft.shots):0,ammo:missile?draft.ammo.trim():"",
      reloadType:missile?(has("slow-reload") || Number(draft.shots)===1?"single":"magazine"):"none",
      ap,isHeavyWeapon:base.has("heavy-weapon"),
      ...(base.area ? {templates:{[cone?"cone":draft.area]:true}} : {})
    });
  } else {
    Object.assign(system,{armor:plan.armour,isHeavyArmor:has("heavy-armour"),locations:plan.locations});
    if (has("rigid")) add("Rigid Armour: Hardy",row("flags.swade.hardy",true,"override"));
    if (has("bulky")) add("Bulky",row("system.stats.parry.value",-1));
    if (has("awkward")) add("Awkward",row("system.pace.ground",-1));
    if (has("very-awkward")) add("Very Awkward",row("system.pace.ground",0.5,"multiply"));
    if (has("obvious")) add("Obvious",row("@Skill{Stealth}[system.die.modifier]",-2));
    if (has("muffled")) add("Muffled",row("@Skill{Notice}[system.die.modifier]",-2,"add",rollFlag("hearing")));
    if (draft.kind==="helmet" && !has("open")) add("Face Protection",row("@Skill{Notice}[system.die.modifier]",-2,"add",rollFlag("sight")));
  }
  if (has("cumbersome")) add("Cumbersome",row("system.pace.ground",-1));
  return {name:draft.name.trim(),type,img:draft.img || icons[draft.kind][0][1],folder:draft.folder || null,system,flags,effects};
}
