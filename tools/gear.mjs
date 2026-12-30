import {EFFECTS, GRID, TEMPLATES, USABLES, effectData, rollFlag, row, slug} from "../scripts/shared.mjs";
import {tiers} from "../scripts/equipment-rules.mjs";
import {manaPowerAction} from "../scripts/mana-power.mjs";
import {gearConfiguration} from "../scripts/gear-configuration.mjs";
import {wornGearEffect} from "../scripts/gear-passives.mjs";
import {COMBAT, toggleData} from "../scripts/gear-toggle.mjs";
import {field, html, id, item, link, raw, sections, template as effectTemplate, uuid} from "./source.mjs";
import {augments, gearBuffs, gearEffect, gearPassives} from "./gear-rules.mjs";

const pack = "gear";
const prices = new Map(tiers);
const oldKeys = {"amulet-of-natural-armour":"amulet-of-natural-armor","bracers-of-armour":"bracers-of-armor",
  "boots-of-elfinkind":"boots-of-elvenkind","cloak-of-elfinkind":"cloak-of-elvenkind","winged-boots":"boots-winged",
  "staff-of-defence":"staff-of-defense","robe-of-scintillating-colours":"robe-of-scintillating-colors"};
const limitedUses = {"ring-of-three-wishes":[3,"Use a wish"], "dust-of-appearance":[1,"Scatter dust"],
  "dust-of-disappearance":[1,"Apply dust"], "elixir-of-fire-breath":[3,"Breathe fire"],"boots-of-speed":[3,"Activate","day"],
  "boots-winged":[3,"Activate","day"],"cloak-of-etherealness":[10,"Spend one minute","day"],
  "scarab-of-protection":[12,"Absorb Energy Drain"],"rod-of-metamagic":[1,"Reduce modifier cost","day"],
  "rod-of-metamagic-major":[3,"Reduce modifier cost","day"],"bracelet-of-friends":[4,"Use a charm"],
  "robe-of-scintillating-colors":[10,"Cast Stun","day"]};
const art = {
  tools:"icons/anvil.png", mana:"icons/svg/lightning.svg", apparel:"systems/swade/assets/icons/armor.svg",
  shield:"icons/svg/shield.svg", food:"systems/swade/assets/icons/gear.svg", tonic:"systems/swade/assets/icons/consumable.svg", magical:"icons/svg/aura.svg"
};
const devices = {
  "personal-mana-field-generator":"field",
  "personal-mana-shield-generator":"shield"
};
const shieldModels = [["Civilian",2,4,"Budget Stretch"],["Standard",3,8,"Investment"],
  ["Military",4,12,"Major"],["Heavy-Duty",4,16,"Extravagance"]];
const scripted = new Set(["hooligan-tool","bolt-cutter","safecracker-kit","handcuffs","rebreather","glide-suit",
  "rapid-onset-mana-potion","slow-acting-mana-potion","healing-salve","cargo-loader",
  "mana-tech-mine","magical-mine","dissolution-spray","signal-flares","glowsticks","breathing-mask",
  "crawler-rig","spec-ops-visor","skripachev-counter"]);
const packsOf = {"beacon":[1,"Send beacon"],"signal-flares":[6,"Light a flare","large",1800],
  glowsticks:[6,"Crack a glowstick","medium",21600],"imperial-mre":[1,"Eat ration"],esup:[1,"Consume esup"]};

const worn = (name,rules,tags=[]) => effectData(name,{rules,transfer:true,tags});
const skillMod = (name,value,tag) => row(`@Skill{${name}}[system.die.modifier]`,value,"add",rollFlag(tag));
const automationEffects = {
  "breathing-mask": name=>[worn(name,[row("system.stats.globalMods.trait",2,"add",
    {op:"all",children:[rollFlag("vigor"),rollFlag("airborne-hazard")]})])],
  "rebreather":name=>[worn(name,[row("system.stats.globalMods.trait",2,"add",
    {op:"all",children:[rollFlag("vigor"),rollFlag("airborne-hazard")]})])],
  "glide-suit":name=>[worn(name,[row("system.stats.toughness.armor",1)])],
  "crawler-rig":name=>[worn(name,[],["allods-crawler-rig"])],
  "boots-of-striding-and-springing":name=>[worn(name,[row("system.pace.ground",2),skillMod("Athletics",2,"jumping")])],
  "gloves-of-swimming-and-climbing":name=>[worn(name,[skillMod("Athletics",2,"climbing"),skillMod("Athletics",2,"swimming")])]
};

function bulkOf(body) {
  const line = body.match(/^\*\*Bulk\s*:\*\*\s*(.*?)\s*$|^\*\*Bulk\s*:\s*([^*]+)\*\*\s*$/im);
  const value = (line?.[1] ?? line?.[2])?.replace(/\\/g,"").trim();
  return /^[-—–]$/.test(value) ? "0" : value;
}

function grenadeTemplate(shape) {
  return {automation:{enabled:true,shapes:[shape],selectTokensOnPlacement:false}};
}

function staffCharges(doc,description) {
  const uses = [...description.matchAll(/^\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|\s*$/gm)].map(([,spell,cost])=>({spell,cost:Number(cost)}));
  if (!uses.length) throw new Error(`Missing charge costs for ${doc.name}.`);
  const recharge = {max:10,value:10,rechargeType:"day",rechargeAmount:"1"};
  const chargeData = {hasCharges:true,charges:[]}, configs = {}, behaviors = {};
  for (const [index,{spell,cost}] of uses.entries()) {
    const id = `staff${String(index+1).padStart(3,"0")}`;
    const label = spell;
    chargeData.charges.push({id,name:label,sort:index,...recharge});
    configs[id] = {cost,separate:false,description:`Use the staff’s activation trait to cast ${label}.`};
    behaviors[id] = {reminder:{type:"note",note:`Cast ${label} using the staff’s listed activation trait. On a failed activation, the source charges only one use.`}};
  }
  // Spend a spell's cost after a successful activation. Failed activation uses the one-charge option.
  const id = "stafferr";
  chargeData.charges.push({id,name:"Failed activation",sort:uses.length,...recharge});
  configs[id] = {cost:1,separate:false,description:"Spend one charge for a failed activation."};
  behaviors[id] = {reminder:{type:"note",note:"On a Critical Failure, give the wielder one Fatigue as well."}};
  Object.assign(doc.system,{charges:chargeData,destroyOnEmpty:false});
  doc.flags[USABLES] = {shared:true,sharedPool:recharge,useConfig:configs,uses:behaviors};
}

function addGear(name,body,group,options={}) {
  const key = options.key ?? slug(name);
  const tierText = options.tier ?? field(body,"Purchase Tier");
  const tier = [...prices.keys()].find(label=>tierText.startsWith(label));
  const bulk = options.bulk ?? bulkOf(body);
  const legacy = body.match(/\bCost:\s*([\d,]+\s*gp)/i)?.[1];
  const native = {quantity:1,price:prices.get(tier) ?? 0};
  const conf = {...(bulk!==undefined ? {bulk:{value:bulk}} : {}),...options.inventory};
  const flags = {[GRID]:{item:conf}};
  const wornAutomation = wornGearEffect(key,name);
  const configurable = gearConfiguration(key);
  const device = options.device ?? (configurable ? "action" : undefined);
  const meta = { ...(tier && {purchaseTier:tier}), ...(legacy && {sourcePrice:legacy,currency:"gp"}),
    ...(options.augment && {augment:options.augment}),
    ...(gearBuffs[key] && {gearRule:{duration:gearBuffs[key].duration,drug:Boolean(options.drug)}}),
    ...(device && {device}), ...(options.shield && {shield:options.shield}),
    ...(wornAutomation && {wornGearRevision:1}) };
  const passive = gearPassives[key] ?? (options.augment ? augments[key] : undefined);
  const activation = [...(automationEffects[key]?.(name) ?? []),...(passive ? [worn(name,passive)] : [])];
  if (wornAutomation) activation.push(wornAutomation);
  if (key==="cargo-loader") activation.push(cargoLoaderOperation(name));
  if (["spec-ops-visor","cargo-loader"].includes(key)) {
    flags[COMBAT] = {gearToggle:toggleData(id(pack,`${key}/effect/0`))};
  }
  if (options.augment) for (const effect of activation) effect.disabled = true;
  const type = options.type ?? "gear";
  const {uses,template} = options;
  if (type==="gear") Object.assign(native,{equippable:true,equipStatus:1});
  if (["shield","field"].includes(options.device)) native.actions = {additional:{allodsTogglePower:manaPowerAction}};
  if (uses) {
    const [max,label,recharge] = uses;
    const rechargeType = recharge==="day"?"day":"finite";
    const useId = "gearuse1";
    Object.assign(native,{destroyOnEmpty:false,charges:{hasCharges:true,charges:[
      {id:useId,name:label,sort:0,value:max,max,rechargeType,rechargeAmount:rechargeType==="day"?String(max):""}
    ]}});
    flags[USABLES] = {shared:false,useConfig:{[useId]:{cost:1,separate:true,description:label}},
      uses:{[useId]:{notice:{type:"note",note:options.note ?? label}}}};
    if (gearBuffs[key]) flags[USABLES].uses[useId].rule = {type:"macro",macroUuid:uuid("macros","use-item-rule","Macro")};
  }
  if (gearBuffs[key]) {
    const effect = gearEffect(name,key);
    effectTemplate(name,{description:html(body),rules:gearBuffs[key].rules,tags:gearBuffs[key].tags,
      duration:effect.duration,metadata:{gearRule:key}},{key:`gear-${key}`,group:"Gear"});
    if (!uses) native.actions = {additional:{rule:{name:"Activate or end effect",type:"macro",macroActor:"self",uuid:uuid("macros","use-item-rule","Macro")}}};
  }
  if (options.tags) flags[EFFECTS] = {tags:options.tags,flagActivation:"equipped"};
  if (template) flags[TEMPLATES] = grenadeTemplate(template);
  let description = html(body) + (device || scripted.has(key)
    ? "<p>Open <strong>Gear Controls</strong> in the owned item’s sheet menu.</p>" : "")+
    (options.augment ? "<p>Keep the item in the patient’s inventory. Select the surgeon and open <strong>Augment Surgery</strong> in the item’s header menu.</p>" : "");
  if (key==="combat-mana-potion") {
    const recovery = effectTemplate("Combat Mana Potion", {duration:{value:2,units:"rounds",expiry:"roundStart"}}, {key,group:"Gear"});
    recovery.effects[0].flags[EFFECTS].lingering = {enabled:true,behaviours:[
      "Restore <strong>1d4 Power Points</strong>.",
      "Restore <strong>1d4 − 1 Power Points</strong> (minimum 1)."
    ].map((message,index)=>({id:`b${id("effects",`${key}/message/${index+1}`)}`,type:"message",
      round:index+1,timing:"start",message:{mode:"public",html:`<p>${message}</p>`}}))};
    description += `<p>Apply the ${link("effects",key,"Combat Mana Potion effect")} to post the two recovery reminders.</p>`;
  }
  const doc = item(pack,name,type,{...native,...options.system,description},{key,group,effects:activation,flags,meta});
  doc.img = art[options.icon ?? "tools"];
  return doc;
}

const pincerKeys = ["cargo-loader-left-pincer","cargo-loader-right-pincer"];

function cargoLoaderOperation(name) {
  const stats = [["attributes.strength.die.sides",12],["attributes.strength.die.modifier",6],["pace.ground",2]];
  const rules = stats.map(([key,value])=>row(`system.${key}`,value,"override"));
  rules.push(...pincerKeys.map(key=>row("sbe.addItem",{uuid:uuid(pack,key),equipStatus:1},"add")));
  return effectData(`${name} · Operating`,{rules,metadata:{cargoLoaderOperation:true}});
}

function variantGear(name,body,group,key,options) {
  const variants = [...field(body,"Purchase Tier").matchAll(/([^,]+?)\s*\((Minor|Major|Novice|Seasoned|Veteran)\)/g)];
  if (variants.length>1) {
    for (const [index,[,tier,variant]] of variants.entries()) {
      const variantKey = index===0?key:`${key}-${slug(variant)}`;
      addGear(`${name} (${variant})`,body,group,{...options,tier:tier.trim(),key:variantKey,uses:limitedUses[variantKey] ?? options.uses});
    }
    return;
  }
  return addGear(name,body,group,{...options,key});
}

function magicalGear(name,body,group,key) {
  const daily = /(?:once per day|once a day|once each day)/i.test(body);
  const uses = limitedUses[key] ?? (daily ? [1,"Activate","day"] : null);
  const scopeTags = ["boots-of-elvenkind","cloak-of-elvenkind","eyes-of-the-eagle","ring-of-evasion"].includes(key) ? [`allods-${key}`] : [];
  const shape = {"elixir-of-fire-breath":"cone","dust-of-appearance":"medium"}[key];
  const inventory = key==="hand-of-glory" ? {slots:[{id:"ring",label:"Magic ring",types:["allods-magic-ring"]}]}
    : group==="Rings" ? {customType:"allods-magic-ring"}:undefined;
  const weapon = key==="rod-of-the-python" ? {type:"weapon",system:{damage:"@str+d6+1",actions:{trait:"Fighting"}}} : {};
  const doc = variantGear(name,body,group,key,{icon:"magical",inventory,tags:scopeTags,...weapon,
    ...(uses && {uses,type:"consumable",note:html(body)}),template:shape});
  if (doc && group==="Staves") {
    doc.type = "consumable";
    delete doc.system.equippable;
    delete doc.system.equipStatus;
    staffCharges(doc,body);
  }
  if (key==="rod-of-wonder") {
    doc.type = "consumable";
    const pool = {value:1,max:1,rechargeType:"finite",rechargeAmount:""};
    doc.system.charges = {hasCharges:true,charges:[{id:"wonder01",name:"Roll Wondrous Effect",sort:0,...pool}]};
    doc.flags[USABLES] = {uses:{wonder01:{roll:{type:"roll",formula:"1d20",flags:["rod-of-wonder"]},
      note:{type:"note",note:html(body)}}},useConfig:{wonder01:{cost:0,separate:true}}};
  }
  if (key==="ring-of-the-ram") setupRam(doc,body);
}

function setupRam(doc,body) {
  doc.type = "consumable";
  const pool = {value:25,max:25,rechargeType:"finite",rechargeAmount:""};
  doc.system.charges = {hasCharges:true,charges:[]};
  doc.flags[USABLES] = {shared:true,sharedPool:pool,uses:{},useConfig:{}};
  for (const count of [1,2,3]) {
    const id = `ringram${count}`;
    doc.system.charges.charges.push({id,name:`Use ${count} ${count===1?"charge":"charges"}`,sort:count,...pool});
    doc.flags[USABLES].useConfig[id] = {cost:count,separate:false};
    doc.flags[USABLES].uses[id] = {damage:{type:"roll",damage:true,formula:`${count}d6x`,flags:["arcane","ring-of-the-ram"]},
      note:{type:"note",note:html(body)}};
  }
}

export function buildGear() {
  for (const [index,key] of pincerKeys.entries()) {
    const side = index===0 ? "Left" : "Right";
    item(pack,`Cargo Loader · ${side} Pincer`,"weapon",{damage:"@str+d6",rangeType:0,weight:0,equipStatus:1,
      category:"Natural Weapons",actions:{trait:"Fighting",traitMod:"-2"},
      description:"<p>Granted while the cargo loader operates. Counts as an improvised weapon and applies −2 to Fighting. The GM determines damage to the pincer itself.</p>"
    },{key,group:"Granted Attacks",flags:{[GRID]:{naturalWeapon:true,item:{bulk:{value:"0"}}}},meta:{cargoPincer:true}});
  }
  const source = raw("Gear & Money");
  let major, group;
  for (const section of sections(source)) {
    const {style,body} = section;
    const name = section.name.replace(/^\*\*|\*\*$/g,"");
    if (style==="#") { major = name; group = name; }
    if (!["Augments","Specialised equipment","Magical items","Food","Accessories","Weaponry","Mana-tech","Alchemical creations"].includes(major)) continue;
    if (style==="=") group = ["Alchemical creations","Magical items","Augments"].includes(major) ? name : `${major} · ${name}`;
    if (major==="Weaponry" && name==="Grenades") {
      for (const label of ["Riot gas","Riot foam","Smoke","Stun"]) {
        const part = body.match(new RegExp(`\\*\\*${label}:\\*\\* (.*)`))?.[1];
        if (!part) throw new Error(`Missing grenade rules for ${label}.`);
        addGear(`${label} grenade`,`**Range** 5/10/20\n\n${part}`,group,{type:"consumable",bulk:"L",tier:"Nice",device:"action",
          template:"medium",uses:[1,"Throw grenade"],icon:"tonic"});
      }
      continue;
    }
    if (!["-","###"].includes(style) || ["Scope","Weapon gimble"].includes(name)) continue;
    const augment = major==="Augments" ? name.match(/^(.*?) \([−-]([1-4])\)$/) : null;
    const normalized = slug(augment?.[1] ?? name)+(name.endsWith("+")?"-improved":"");
    const key = oldKeys[normalized] ?? normalized;
    if (augment) {
      const charged = field(body,"Charge price");
      const weapon = ["chest-spikes","climbing-hooks"].includes(key);
      const uses = charged ? [1,"Spend charge"] : null;
      addGear(augment[1],body,group,{key,augment:{cost:Number(augment[2]),chargePrice:charged},bulk:"0",uses,
        type:weapon?"weapon":uses?"consumable":"gear",...(weapon && {system:{damage:"@str+d4",actions:{trait:"Fighting"}}})});
      continue;
    }
    if (major==="Augments") continue;
    if (major==="Magical items" && !scripted.has(key) && !["earbug","langbug"].includes(key)) {
      if (field(body,"Purchase Tier")) magicalGear(name,body,group,key);
      continue;
    }
    if (major==="Food") group = "Food";
    if (major==="Accessories") group = "Wearable storage";
    if (major==="Alchemical creations" && / drugs$/i.test(group)) {
      const count = Number(field(body,"Purchase Tier").match(/\b(\d+) (?:doses|gulps)\b/i)?.[1] ?? 1);
      addGear(name,body,group,{key,type:"consumable",uses:[count,"Resolve dose at onset"],drug:true,note:html(body),icon:"tonic"});
      continue;
    }
    const ammo = ["Ammunition","Weaponry · Ammunition"].includes(group);
    const mana = key.includes("mana-potion") || ["mana-injection","mana-tabs-pills","mana-jet"].includes(key);
    if (!ammo && !mana && !bulkOf(body) && !field(body,"Purchase Tier")) continue;
    const supplies = packsOf[key];
    const use = supplies && {type:"consumable",uses:supplies,template:supplies[2],
      note:supplies[2] ? `${name} illuminates the area. Place its template and adjust lighting to fit the scene.` : undefined};
    const weapon = key==="hooligan-tool" ? {type:"weapon",system:{damage:"@str+d4",ap:1,actions:{trait:"Fighting"}}} : {};
    const slots = key==="utility-belt" ? Array.from({length:6},(_,i)=>({id:`pouch-${i+1}`,label:`Pouch ${i+1}`,types:["*"]}))
      : ["tactical-harness","security-harness","concealed-sheath"].includes(key) ? [{id:"weapon",label:"Holstered weapon",types:["weapon"]}] : null;
    if (key==="personal-mana-shield-generator") {
      for (const [model,armor,integrity,tier] of shieldModels) addGear(
        model==="Standard" ? "Personal Mana Shield Generator" : `Personal Mana Shield Generator (${model})`,
        `**${model} model** · +${armor} Armour · ${integrity} Integrity\n\n${body.replace(/\*\*Purchase Tier:\*\* Investment/,`**Purchase Tier:** ${tier}`)}`,
        group,{key:model==="Standard"?key:`${key}-${slug(model)}`,tier,icon:"shield",device:"shield",
          shield:{model,armor,integrity},inventory:{slot:"belt"}});
      continue;
    }
    addGear(devices[key]==="field" ? "Personal Mana Field Generator" : name,body,group,{key,
      ...use,...weapon,
      ...(key==="healing-salve" && {type:"consumable",uses:[10,"Apply salve"],note:"Add +2 to Healing for treating fresh wounds or stabilizing a patient."}),
      ...(mana && {type:"consumable",uses:[1,key.includes("potion")?"Drink potion":"Use dose"],note:html(body)}),
      device:devices[key] ?? (scripted.has(key) ? "action" : undefined),
      icon:major==="Food"?"food":major==="Alchemical creations"?"tonic":group.endsWith("Apparel")?"apparel":group.endsWith("Mana-Tech")?"mana":"tools",
      ...(slots && {inventory:{slot:"belt",slots}}),
      ...(key==="personal-mana-field-generator" && {template:"small"}),
      ...(key==="magical-mine" && {template:"large"}),
      ...(ammo && {type:"consumable",uses:[1,"Spend round"],note:html(body),bulk:"0",tags:[`allods-ammo-${key}`]})
    });
  }
}
