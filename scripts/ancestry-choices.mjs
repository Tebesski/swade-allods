import {coreGrant, grantSkill} from "./character.mjs";
import {effectTemplate} from "./effects.mjs";
import {rollResult} from "./healing.mjs";
import {EFFECTS, ID, dialog, escape, flag, post, queue, report, requireOwner, skill, slug} from "./shared.mjs";
import {effectApplicationData} from "../../swade-better-effects/scripts/effects.mjs";

const serial = queue();
const choiceKeys = new Set(["human","hadaganian","half-orc","orc","the-arisen-zem","goblin","lizardfolk"]);
const versatility = new Set(["human","hadaganian","half-orc"]);
const skillPacks = [`${ID}.skills`,"world.better-setting-skills","swade-core-rules.swade-skills"];
const edgePacks = [`${ID}.edges`,"swade-core-rules.swade-edges","swade-fantasy-companion.swade-fc-edges"];
const coreSkills = new Set(["athletics","common-knowledge","eloquence","notice","persuasion","stealth"]);
const ranks = ["novice","seasoned","veteran","heroic","legendary"];
const day = 86400;

function ancestryKey(item) { return flag(item,"key"); }
function ownedEdge(actor,key) { return actor.itemTypes.edge.some(item=>[item.system.swid,item.name].some(name=>slug(name)===key)); }
function form(title,content,label="Save") {
  return dialog().prompt({window:{title},content,rejectClose:false,ok:{label,callback:(_event,button)=>new FormData(button.form)}});
}
function select(name,label,choices,current="") {
  return `<label>${escape(label)} <select name="${name}">${choices.map(([id,text])=>
    `<option value="${escape(id)}" ${id===current?"selected":""}>${escape(text)}</option>`).join("")}</select></label>`;
}
const checkbox = (name,label,checked)=>`<label><input type="checkbox" name="${name}" ${checked?"checked":""}> ${escape(label)}</label>`;

async function catalog(packs,type,actor) {
  const byName = new Map();
  for (const id of packs) {
    const pack = game.packs.get(id);
    if (!pack?.visible) continue;
    const index = await pack.getIndex({fields:["system.swid","system.isArcaneBackground"]});
    for (const doc of index) {
      if (doc.type!==type || doc.system?.isArcaneBackground) continue;
      const key = slug(doc.system?.swid || doc.name);
      if (!byName.has(key)) byName.set(key,[doc.uuid ?? `Compendium.${pack.collection}.Item.${doc._id}`,doc.name]);
    }
  }
  for (const item of [...game.items,...actor.itemTypes[type]]) {
    if (item.type!==type || item.system.isArcaneBackground || !item.visible) continue;
    const key = slug(item.system.swid || item.name);
    if (!byName.has(key) || item.actor===actor) byName.set(key,[item.uuid,item.name]);
  }
  return [...byName.values()].sort((a,b)=>a[1].localeCompare(b[1]));
}

function requirement(actor,{type,selector,value}) {
  const side = Number(value);
  if (type==="wildcard") return Boolean(value)===actor.isWildcard;
  if (type==="rank") return Math.max(0,ranks.indexOf(slug(actor.system.advances?.rank)))>=side;
  if (type==="attribute") return (actor.system.attributes[selector]?.die.sides ?? 0)>=side;
  if (type==="skill") return (skill(actor,selector)?.system.die.sides ?? 0)>=side;
  if (["edge","hindrance","ancestry","power"].includes(type)) return actor.itemTypes[type]?.some(item=>
    [item.system.swid,item.name].some(name=>slug(name)===slug(selector)));
  return undefined;
}

function verifyRequirements(actor,edge) {
  let group = [];
  for (const entry of edge.system.requirements ?? []) {
    group.push(requirement(actor,entry));
    if (entry.combinator==="or") continue;
    if (group.every(value=>value===false)) throw new Error(`${actor.name} does not meet the recorded requirements for ${edge.name}.`);
    group = [];
  }
  if (group.length && group.every(value=>value===false)) throw new Error(`${actor.name} does not meet the recorded requirements for ${edge.name}.`);
}

async function grantVersatility(ancestry,selected,options) {
  if (flag(ancestry,"versatility")) return;
  const actor = ancestry.actor;
  const edgeId = selected.get("edge");
  const skillIds = selected.getAll("skill").filter(Boolean);
  const amount = ancestryKey(ancestry)==="hadaganian"?1:2;
  if (!edgeId && !skillIds.length) return;
  if ((edgeId && skillIds.length) || (!edgeId && (skillIds.length!==amount || new Set(skillIds).size!==amount))) {
    throw new Error(`Choose one Edge or ${amount} different ${amount===1?"skill":"skills"}.`);
  }
  if (edgeId) {
    const edge = options.edges.some(([uuid])=>uuid===edgeId) && await fromUuid(edgeId);
    if (!edge || edge.type!=="edge") throw new Error("Choose an available Edge.");
    if (ownedEdge(actor,slug(edge.system.swid || edge.name))) throw new Error("Choose an Edge this character does not already own.");
    verifyRequirements(actor,edge);
    if (!selected.has("requirements")) throw new Error("Confirm the chosen Edge meets any remaining written requirements.");
    const source = edge.toObject();
    source.folder = null;
    foundry.utils.setProperty(source,`flags.${ID}.ancestryGrant`,ancestry.id);
    await actor.createEmbeddedDocuments("Item",[source]);
    await ancestry.setFlag(ID,"versatility",{edge:edge.name});
    return;
  }
  const choices = await Promise.all(skillIds.map(uuid=>options.skills.some(([id])=>id===uuid) && fromUuid(uuid)));
  if (choices.some(item=>item?.type!=="skill")) throw new Error("Choose available skills.");
  for (const item of choices) {
    const isCore = item.system.isCoreSkill || coreSkills.has(slug(item.system.swid || item.name));
    await grantSkill(actor,item.name,item.system.attribute,isCore?6:4,false,item.toObject());
  }
  await ancestry.setFlag(ID,"versatility",{skills:choices.map(item=>item.name)});
}

async function setTusks(ancestry,enabled) {
  const actor = ancestry.actor;
  const existing = actor.itemTypes.weapon.find(item=>item.system.swid==="orc-tusks");
  if (enabled && !existing) {
    const source = await fromUuid("Compendium.swade-allods.equipment.Item.40c07c647e65ceff");
    if (!source) throw new Error("The Orc Tusks item is missing from Allods Equipment.");
    const data = source.toObject();
    data.folder = null;
    foundry.utils.setProperty(data,`flags.${ID}.ancestryGrant`,ancestry.id);
    await actor.createEmbeddedDocuments("Item",[data]);
  } else if (!enabled && flag(existing,"ancestryGrant")===ancestry.id) await existing.delete();
  await ancestry.setFlag(ID,"maleOrc",enabled);
}

async function setGoblinTerritory(ancestry,territory) {
  if (!territory) return;
  const actor = ancestry.actor;
  const major = territory==="league";
  const grant = actor.itemTypes.hindrance.find(item=>flag(item,"ancestryGrant")===ancestry.id && item.system.swid==="outsider");
  if (grant) await grant.update({"system.major":major,"system.severity":major?"major":"minor"});
  else await coreGrant(actor,`Outsider (${major?"Major":"Minor"})`,ancestry);
  await ancestry.setFlag(ID,"goblinTerritory",territory);
}

async function setChilled(ancestry,chilled) {
  const actor = ancestry.actor;
  const item = await effectTemplate("cold-blooded-chilled");
  const current = actor.effects.find(effect=>effect.flags[EFFECTS]?.templateUuid===item.uuid || flag(effect,"coldBlooded")===ancestry.id);
  if (current) await current.update({disabled:!chilled});
  else if (chilled) {
    const source = effectApplicationData(item.effects.contents[0],item.uuid);
    foundry.utils.setProperty(source,`flags.${ID}.coldBlooded`,ancestry.id);
    await actor.createEmbeddedDocuments("ActiveEffect",[source]);
  }
}

async function grantArisenFeature(ancestry,choice) {
  if (!choice || flag(ancestry,"arisenFeature")) return;
  const actor = ancestry.actor;
  let source;
  if (choice==="no-vital-organs") {
    const library = await fromUuid("Compendium.swade-core-rules.swade-racial-abilities.Item.NOVIsFXsFJvZsIwc");
    source = library?.toObject() ?? {name:"No Vital Organs",type:"ability",img:"icons/svg/heart.svg",
      system:{swid:"no-vital-organs",description:"<p>Called Shots cause no additional damage to this character.</p>"}};
  } else if (choice==="mana-tech-augmentation") {
    const pack = game.packs.get(`${ID}.edges`);
    const index = await pack.getIndex({fields:[`flags.${ID}.key`]});
    const edge = index.find(entry=>flag(entry,"key")===choice);
    if (edge) source = (await pack.getDocument(edge._id)).toObject();
  }
  if (!source) throw new Error("The chosen Arisen feature is unavailable.");
  if (!actor.items.some(item=>slug(item.system.swid || item.name)===choice)) {
    source.folder = null;
    foundry.utils.setProperty(source,`flags.${ID}.ancestryGrant`,ancestry.id);
    await actor.createEmbeddedDocuments("Item",[source]);
  }
  await ancestry.setFlag(ID,"arisenFeature",choice);
}

export async function configureAncestry(ancestry) {
  const actor = ancestry.actor;
  requireOwner(actor);
  const key = ancestryKey(ancestry);
  if (!choiceKeys.has(key)) return;
  const chosen = flag(ancestry,"versatility");
  const parts = [];
  const options = {};
  if (versatility.has(key) && !chosen) {
    const [edges,skills] = await Promise.all([catalog(edgePacks,"edge",actor),catalog(skillPacks,"skill",actor)]);
    Object.assign(options,{edges,skills});
    const blank = ["","Choose if applicable"];
    parts.push(`<fieldset><legend>Versatility</legend>
      ${select("edge","Free Edge",[blank,...edges])}${checkbox("requirements","Chosen Edge meets its written requirements",false)}
      ${select("skill","First skill",[blank,...skills])}${key==="hadaganian"?"":select("skill","Second skill",[blank,...skills])}</fieldset>`);
  } else if (chosen) parts.push(`<p>Versatility already granted ${escape(chosen.edge ?? chosen.skills.join(", "))}.</p>`);
  if (key==="orc") parts.push(checkbox("male-orc","Male Orc · Grant Tusks and use the greater food and water requirement",flag(ancestry,"maleOrc")));
  if (key==="half-orc") parts.push(checkbox("hadaganian","Hadaganian heritage · Enable Salt Blood",flag(ancestry,"hadaganianHeritage")));
  if (key==="goblin") parts.push(select("territory","Home territory",[["","Choose a territory"],["empire","Empire · Minor Outsider"],["league","League · Major Outsider"]],flag(ancestry,"goblinTerritory")));
  if (key==="lizardfolk") parts.push(checkbox("chilled","Chilled · More than ten minutes below 18 °C",actor.effects.some(effect=>effect.active &&
    (flag(effect,"coldBlooded")===ancestry.id || /Cold-Blooded.*Chilled/.test(effect.name)))));
  if (key==="the-arisen-zem") {
    const limbs = flag(ancestry,"prostheticLimbs") ?? [];
    parts.push(`<fieldset><legend>Steel prostheses</legend>${["left arm","right arm","left leg","right leg"].map(limb=>
      checkbox(limb,limb,limbs.includes(limb))).join("")}<p>Mark damage to one of the chosen limbs with the <code>prosthetic-limb-hit</code> roll flag.</p></fieldset>`);
    if (!flag(ancestry,"arisenFeature")) parts.push(select("arisen-feature","Optional Arisen feature",[["","Choose later"],
      ["no-vital-organs","No Vital Organs"],["mana-tech-augmentation","Mana-tech Implant (Mana-tech Augmentation)"]]));
  }
  const selected = await form(`${ancestry.name} · Ancestry Setup`,parts.join(""));
  if (!selected) return;
  await serial(actor.uuid,async()=>{
    if (!actor.items.has(ancestry.id)) return;
    if (options.edges) await grantVersatility(ancestry,selected,options);
    if (key==="orc") await setTusks(ancestry,selected.has("male-orc"));
    if (key==="half-orc") await ancestry.setFlag(ID,"hadaganianHeritage",selected.has("hadaganian"));
    if (key==="goblin") await setGoblinTerritory(ancestry,selected.get("territory"));
    if (key==="lizardfolk") await setChilled(ancestry,selected.has("chilled"));
    if (key==="the-arisen-zem") {
      await grantArisenFeature(ancestry,selected.get("arisen-feature"));
      await ancestry.setFlag(ID,"prostheticLimbs",["left arm","right arm","left leg","right leg"].filter(limb=>selected.has(limb)));
    }
  });
}

export function adaptationBonus(state,now) {
  if (!state) return 0;
  const days = Math.floor(Math.max(0,now-state.since)/day);
  return Math.min(6,Math.max(0,state.level+(state.active?days:-days)));
}

async function updateAdaptation(ancestry) {
  const prior = flag(ancestry,"climate") ?? {};
  const bonus = adaptationBonus(flag(ancestry,"climate"),game.time.worldTime);
  const selected = await form("Goblin · Awesome Adaptability",`<p>Current bonus +${bonus}. Tag Vigor checks against this environment <code>ancestry-climate</code>.</p>
    <label>Climate or region <input name="region" value="${escape(prior.region ?? "")}"></label>
    ${checkbox("active","Currently in this environment",prior.active)}
    <label>Completed days already recorded <input name="level" type="number" min="0" max="6" step="1" value="${bonus}"></label>`,"Record Climate");
  if (!selected) return;
  const region = selected.get("region").trim(), active = selected.has("active");
  if (!region && active) throw new Error("Name the qualifying region.");
  const level = Math.min(6,Math.max(0,Math.trunc(Number(selected.get("level")))||0));
  if (region===prior.region && active===prior.active && level===bonus) return;
  await ancestry.setFlag(ID,"climate",{region,active,level,since:game.time.worldTime});
}

function saltBlood(ancestry) {
  return Boolean(ancestry && !ownedEdge(ancestry.actor,"free-of-influence") && (ancestryKey(ancestry)==="hadaganian" ||
    ancestryKey(ancestry)==="half-orc" && flag(ancestry,"hadaganianHeritage")));
}

async function testSaltBlood(ancestry) {
  if (!saltBlood(ancestry)) return;
  const actor = ancestry.actor;
  const roll = await actor.rollAttribute("spirit",{flavour:"Salt Blood of Hadagan",additionalMods:[{label:"Betraying the Empire",value:-4}]});
  if (!roll) return;
  const result = await rollResult(roll);
  const penalty = result.critical?"blocked":result.raise?0:result.success?-1:-2;
  await ancestry.setFlag(ID,"saltBloodBetrayal",penalty);
  await post(actor,`<p>Salt Blood of Hadagan · ${penalty==="blocked"?"The betrayal is blocked on a critical failure":
    penalty?`${penalty} on rolls contributing to this betrayal. Tag them <code>hadaganian-betrayal</code>`:"The betrayal may proceed without penalty"}.</p>`);
}

export function installAncestryChoices() {
  Hooks.on("getHeaderControlsApplicationV2",(app,controls)=>{
    const item = app.document;
    if (item?.type!=="ancestry" || !item.actor?.isOwner || !flag(item,"ancestry")) return;
    const push = (action,label,handler)=>controls.push({action,icon:"fa-solid fa-user-gear",label,onClick:()=>void handler(item).catch(report)});
    if (choiceKeys.has(ancestryKey(item))) push("allodsAncestrySetup","Ancestry Setup",configureAncestry);
    if (ancestryKey(item)==="goblin") push("allodsGoblinClimate","Record Climate Exposure",updateAdaptation);
    if (saltBlood(item)) {
      push("allodsSaltBlood","Roll Salt Blood Betrayal Check",testSaltBlood);
      if (flag(item,"saltBloodBetrayal")) push("allodsEndBetrayal","End Salt Blood Betrayal",ancestry=>ancestry.unsetFlag(ID,"saltBloodBetrayal"));
    }
  });
  Hooks.on("swadePreRollAttribute",(actor,attribute,_roll,modifiers,options={})=>{
    const ancestry = actor.ancestry;
    if (ancestryKey(ancestry)!=="goblin" || attribute!=="vigor" || !options.effectFlags?.includes("ancestry-climate")) return;
    const value = adaptationBonus(flag(ancestry,"climate"),game.time.worldTime);
    if (value) modifiers.push({label:"Awesome Adaptability",value});
  });
  Hooks.on("swadeBetterEffectsDamageRules",(context,actor,_token,item,rules)=>{
    if (!item && flag(actor?.ancestry,"prostheticLimbs")?.length && context.roll.includes("prosthetic-limb-hit")) {
      rules.push({selector:"incoming-damage",type:"add",value:-1,label:"Arisen Steel Prosthesis"});
    }
  });
  const betrayal = (actor,_trait,_roll,modifiers,options={})=>{
    const ancestry = actor.ancestry;
    if (!saltBlood(ancestry) || !options.effectFlags?.includes("hadaganian-betrayal")) return;
    const penalty = flag(ancestry,"saltBloodBetrayal");
    if (penalty==="blocked") {
      ui.notifications.warn("Salt Blood of Hadagan prevents this betrayal.");
      return false;
    }
    if (penalty) modifiers.push({label:"Salt Blood of Hadagan",value:penalty});
  };
  Hooks.on("swadePreRollAttribute",betrayal);
  Hooks.on("swadePreRollSkill",betrayal);
}
