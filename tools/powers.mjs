import {EFFECTS, POWERS, TEMPLATES, all, any, effectData, has, linked, rollFlag, row, slug} from "../scripts/shared.mjs";
import {field, html, item, link, packs, raw, requirements, sections, template, uuid} from "./source.mjs";
import {commonModifiers, protectionModifiers, weaponModifiers, weaponPowers, weaponTemplate} from "../scripts/power-options.mjs";

const healingMacros = {healing:"magical-healing", "accelerated-recovery":"accelerated-recovery"};
const variableCosts = {
  healing: {"intensive-care":[1,2,3,4], "rapid-triage":[1,2,3,4,5,6,7], "steady-hands":[1,2,3]},
  "accelerated-recovery": {"intensive-care":[1,2,3], expedite:[1,2,3]},
  telecom: {penetrating:[1,2,3,4,5]},
  ward: {sturdy:[2,4,6,8]},
  "mind-parry": {riposte:[1,2,3]},
  "the-evil-eye": {"multiple-targets":[2,4,6,8,10,12]},
  mend: {"expedite-repair":[1,2,3]}
};

const areaShapes = {
  sanctuary: {"area-effect": {2:"medium", 3:"large"}},
  repel: {"area-effect": {1:"medium", 2:"large"}},
  anger: {"area-effect": {2:"medium", 3:"large"}},
  attract: {"area-effect": {2:"medium", 3:"large"}, cone:{2:"cone"}},
  impede: {"area-effect": {small:"small", large:"large"}},
  shelter: {size:{2:"large"}},
  suggest: {"area-effect": {3:"medium",4:"large"}},
  tremor: {"area-effect": {small:"small", large:"large"}, cone:{0:"cone"}},
  "force-field": {"area-effect": {2:"medium",4:"large"}}
};
const baseArea = {"repelling-ground":"medium", "weakening-ground":"medium", impede:"medium", shelter:"small", tremor:"medium"};
const templateFields = {small:"small", medium:"medium", large:"large", cone:"cone"};
const durationOverrides = {"aura-sight":{"empathetic-eyes":{6:[10,"minutes"]}}, calm:{relaxed:{1:[5,"minutes"],2:[1,"hours"]}}};

function modifiers(key, body) {
  if (key === "force-field") return [
    {id:"area-effect", name:"Area Effect", description:html(body.match(/^\* +\*\*Area Effect.*$/im)?.[0] ?? ""), options:[
      ["2","Medium Blast Template",2], ["4","Large Blast Template",4]
    ].map(([id,label,cost]) => ({id,label,cost,changes:[] })),},
    {id:"free-hands",name:"Free Hands",description:"<p>Spend 1 PP to keep your hands free while sustaining an area Force Field.</p>",
      options:[{id:"1",label:"Free Hands",cost:1,changes:[]}]},
    ...modifiers("force-field-other", body.replace(/^\* +\*\*Area Effect.*$/im, ""))
  ];
  const parsed = Array.from(body.matchAll(/^\* +\*\*([^\n]+?)\s*\(([^()\n]+)\):?\*\*\s*([^\n]*)/gm))
    .filter(([, , cost]) => /^[+−–\d-]|^See text/i.test(cost))
    .map(([, label, cost, description]) => {
      const id = slug(label);
      const fixed = /^([+−–-]?\d+)(?:\s*\/\s*[+−–-]?\d+)*$/.test(cost);
      const values = variableCosts[key]?.[id] ?? (fixed ? cost.match(/[+−–-]?\d+/g).map(x => Number(x.replace(/[−–]/g, "-"))) : []);
      const shapes = areaShapes[key]?.[id];
      const options = shapes?.small
        ? [{id:"small",label:"Small Blast Template",cost:1}, {id:"large",label:"Large Blast Template",cost:1}]
        : values.map(value => {
          const shape = shapes?.[value];
          const optionLabel = shape ? (shape === "cone" ? "Cone" : `${shape[0].toUpperCase()}${shape.slice(1)} Blast Template`)
            : key==="the-evil-eye" && id==="multiple-targets" ? `${value/2} additional ${value===2?"target":"targets"}`
            : key==="mind-parry" && id==="riposte" ? ({1:"Reduced cost · resolve risk",2:"2d6",3:"4d6"})[value]
            : values.length > 1 ? `${value} PP` : label;
          return {id:String(value), label:optionLabel, cost:value};
        });
      return {id, name:label, description:html(description), options:options.map(option => {
        const duration = durationOverrides[key]?.[id]?.[option.id];
        const changes = duration ? [{id:`${id}-${option.id}-duration`,type:"adjustDuration",enabled:true,
          label:"Override Duration",system:{scope:"power",operation:"override",amount:duration[0],unit:duration[1]}}] : [];
        return {...option,changes};
      })};
    }).filter(modifier => modifier.options.length);
  if (key==="conjure-item") parsed.push({id:"scale",name:"Weight or Ethereal",options:[
    ...Array.from({length:11},(_,i)=>({id:String(i+2),label:`${i+2} lb`,cost:2*(i+1)})),
    ...Array.from({length:12},(_,i)=>({id:`ethereal-${i+1}`,label:`Ethereal · ${i+1} lb`,cost:3*(i+1)-2}))
  ]});
  if (key==="postcognition") parsed.push({id:"scale",name:"Hours ago",options:Array.from({length:23},(_,i)=>({
    id:String(i+2),label:`${i+2} hours`,cost:i+1
  }))});
  if (key==="relief") parsed.find(entry=>entry.id==="additional-recipients").options = Array.from({length:10},(_,i)=>({
    id:String(i+1),label:`${i+1} additional ${i===0?"recipient":"recipients"}`,cost:i+1,changes:[]
  }));
  return parsed;
}

function areaConfiguration(key, options) {
  const shape = baseArea[key] ?? (areaShapes[key] ? "medium" : undefined);
  const overrides = options.flatMap(modifier => {
    const shapes = areaShapes[key]?.[modifier.id];
    if (key==="tremor" && modifier.id==="strong") return [{id:modifier.id,name:modifier.name,options:modifier.options.map(option=>({
      ...option,changes:[{target:"tremor-agility",field:"system.modifier",operation:"set",value:-2}]
    }))}];
    return shapes ? [{id:modifier.id, name:modifier.name, options:modifier.options
      .filter(option=>shapes[option.id]).map(option=>({id:option.id, label:option.label, cost:option.cost,
        changes:[{target:"template",field:"shape",operation:"set",value:shapes[option.id]}]}))}] : [];
  });
  if (!shape && !overrides.length) return undefined;
  const expiration = key === "tremor" || key === "anger" || key === "attract" || key === "suggest"
    ? {enabled:false, removeOnPlacement:true}
    : {enabled:true, amount:key === "shelter" ? 24 : 5, unit:key === "shelter" ? "hours" : "rounds"};
  if (key.endsWith("-ground")) Object.assign(expiration, {amount:1, unit:"minutes"});
  if (key === "force-field") expiration.enabled = false;
  const terrain = {id:"difficult-ground",type:"difficultTerrain",enabled:true,system:{multiplier:2,actions:[]}};
  const tremor = [{id:"tremor-status",type:"addEffect",enabled:true,triggers:["onPlace"],system:{
    effectUuid:uuid("effects","tremor-vulnerable"),duration:{enabled:true,amount:1,unit:"rounds"},removeOnExit:false
  }},{id:"tremor-agility",label:"Tremor · Agility",type:"rollTrait",enabled:true,triggers:["onPlace"],system:{
    trait:"agility",modifier:0,tn:4,flags:"tremor-resistance, resistance",prompt:true,rollMode:"publicroll"
  }}];
  const behaviors = key === "impede" ? [terrain] : key==="tremor" ? tremor : [];
  return {enabled:true, shapes:shape ? [shape] : [], modifiers:overrides, expiration, behaviors, attachable:key==="force-field" || key==="repel"};
}

const effectOptions = {
  relief: ["relief-numb", "relief-numb-raise"],
  blessing: ["blessing", "blessing-raise"],
  paralysis: ["paralysis", "paralysis-raise"],
  "mind-shake": ["mind-shake", "mind-shake-raise"],
  "heightened-senses":["heightened-senses","slow-mo","microscopic-vision"],
  rejuvenation:["rejuvenation"],
  "confuse-the-mind":["confuse-distracted","confuse-vulnerable","confuse-raise"],
  "weakening-ground": ["weakening-ground", "weakening-ground-raise"],
  tremor: ["tremor-vulnerable", "tremor-fall", "tremor-fall-raise"]
};
const resistance = {
  "mind-probe":"Smarts", "confuse-the-mind":"Smarts",
  "mind-shake":"Spirit", "mind-riding":"Spirit", "mind-swap":"Spirit", paralysis:"Vigor",
  "planar-binding":"Spirit", "repelling-ground":"Spirit",
  suggest:"Smarts", calm:"Spirit", attract:"Spirit", "the-evil-eye":"Spirit",
  "drain-life":"Vigor", "drink-life":"Vigor"
};

const outcomes = {
  blessing:["blessing","blessing-raise"],"mind-shake":["mind-shake","mind-shake-raise"],
  "heightened-senses":["heightened-senses"],rejuvenation:["rejuvenation"], paralysis:["paralysis","paralysis-raise"],
  attract:["attract","attract-raise"], "mind-parry":["mind-parry","mind-parry-raise"],
  "drain-life":["drain-life","drain-life-raise"],"drink-life":["drain-life","drain-life-raise"],
  "weakening-ground":["weakening-ground","weakening-ground-raise"],
  "the-evil-eye":["evil-eye","evil-eye-raise"], nightmares:["nightmares","nightmares-raise"],
  ward:["ward"], leap:["leap"], sanctuary:["sanctuary","sanctuary-raise"], repel:["repel","repel-raise"],
  "mind-riding":["mind-riding"], "mental-link":["mental-link"], retribution:["retribution"],
  "most-blessed":["most-blessed"], fortune:["fortune","fortune-raise"], "mirror-image":["mirror-image"],
  "wilderness-stride":["wilderness-stride"], "astral-projection":["astral-projection"],
  "sense-beings":["sense-beings"], "force-field":["force-field"], tremor:["tremor-vulnerable"], shelter:["shelter"]
};

export function buildPowers() {
  const text = raw("Powers");
  let group = "";
  let count = 0;
  for (const section of sections(text)) {
    if (section.style === "#") group = section.name;
    if (section.style !== "-" || !["Reworked Powers","New Powers"].includes(group)) continue;
    if (!field(section.body, "PP")) continue;
    const {name,body} = section;
    const key = slug(name);
    const options = modifiers(key,body);
    const macro = healingMacros[key];
    const area = areaConfiguration(key,options);
    const effectLinks = [...new Set([...(effectOptions[key] ?? []),...(outcomes[key] ?? [])])];
    const stats = {
      description: html(body) + (macro ? `<p>Use ${link("macros",macro,name,"Macro")} to configure, roll and review treatment.</p>` : "") +
        (effectLinks.length ? `<p>Apply the appropriate effect after resolving the power. ${effectLinks.map(effect => link("effects",effect,effect.replaceAll("-"," "))).join(" · ")}</p>` : "") +
        (area && !baseArea[key] ? "<p>Use the template controls when casting with an area modifier.</p>" : "") +
        (resistance[key] ? `<p>Use <strong>Review Resistance</strong> on the cast card. Apply effects after resolving resistance and eligible targets.</p>` : "") +
        (key==="relief" ? `<p>Use ${link("macros","relief","Relief","Macro")} after casting.</p>` : "")+
        (key==="mirror-image" ? `<p>After applying the effect from the cast card, use ${link("macros","resolve-mirror-image","Resolve Mirror Image","Macro")} for each resolved attack.</p>` : "")+
        (key==="tremor" ? "<p>Place the template to apply Vulnerable and prompt Agility against TN 4. Apply Prone on a failed check, plus Shaken if the casting roll raised. If you bought Quake, use <strong>Roll Quake</strong> on the cast card for damage to structures.</p>" : "")+
        (key==="weakening-ground" ? "<p>After confirming the creature type, roll Spirit against TN 4 when it enters. Apply the corresponding effect on failure and remove it on exit.</p>" : "")+
        (key==="mind-riding" ? "<p>Apply the cast effect to the subject once consent or opposition is resolved. Use <strong>Resolve Subject Injury</strong> from the owned power with the subject targeted.</p>" : "")+
        (key==="force-field" ? "<p>Apply the cast effect to the caster. Use <strong>Sustain or End Field</strong> on the owned power to spend confirmed PP or disperse the field.</p>" : ""),
      rank: field(body,"Rank") || "Novice", pp: Number.parseInt(field(body,"PP")) || 0,
      range: field(body,"Range"), duration: field(body,"Duration"),
      ...(key === "mind-swap" ? {actions:{traitMod:"-4"}} : {}),
      ...(area ? {templates:{[templateFields[area.shapes[0]]]:true}} : {})
    };
    if (macro) stats.actions = {additional:{treatment:{name:"Treat Patient",type:"macro",macroActor:"self",uuid:uuid("macros",macro,"Macro")}}};
    if (key==="mind-riding") stats.actions = {additional:{allodsInjury:{name:"Resolve Subject Injury",type:"macro",macroActor:"self",
      uuid:uuid("macros","mind-riding-injury","Macro")}}};
    if (key==="force-field") stats.actions = {additional:{allodsSustain:{name:"Sustain or End Field",type:"macro",macroActor:"self",
      uuid:uuid("macros","manage-force-field","Macro")}}};
    const automatic = outcomes[key];
    const powerEffects = automatic ? {base:[uuid("effects",automatic[0])],
      ...(automatic[1] ? {raised:[uuid("effects",automatic[1])],modes:{raised:"replace"}} : {})} : undefined;
    if (key==="heightened-senses") powerEffects.modifiers = {
      "slow-mo":{"2":[uuid("effects","slow-mo")]}, "microscopic-vision":{"4":[uuid("effects","microscopic-vision")]}
    };
    const mental = /^(?:mind-|telecom|confuse-the-mind|ward|mental-link|psychometry|suggest|nightmares|calm$|anger$)/.test(key);
    const flags = {
      [EFFECTS]:{tags:[`allods-${key}`, ...(macro ? ["beneficial","healing"] : []), ...(mental ? ["mental"] : [])]},
      [POWERS]:{powerModifiers:options,...(powerEffects ? {applyEffects:powerEffects} : {})},
      ...(area ? {[TEMPLATES]:{automation:area}} : {})
    };
    const localNames = new Set(options.map(option=>slug(option.name)));
    const profile = {name,type:"power",system:{...stats,swid:key},flags:{...flags,"swade-allods":{resistance:resistance[key]}}};
    options.push(...commonModifiers(profile).filter(option=>!localNames.has(slug(option.name))));
    item("powers",name,"power",stats,{group,flags,meta:{baseCostText:field(body,"PP"),automation:{cast:true,template:Boolean(area),effects:effectLinks},
      ...(resistance[key] ? {resistance:resistance[key]} : {})}});
    count++;
  }
  if (!count) throw new Error("No powers parsed.");
  for (const [key,spell] of Object.entries(weaponPowers)) {
    const {name,rank,pp,range,description,shapes=[]} = spell;
    const system = {description:html(`${description}\n\nBase damage is 2d6, or 3d6 with a raise. Select eligible upgrades in Better Powers.`),
      rank,pp,range,duration:"Instant",damage:"2d6",templates:Object.fromEntries(shapes.map(shape=>[shape,true]))};
    const area = weaponTemplate(key);
    const flags = {[EFFECTS]:{tags:[`allods-${key}`,"arcane"]},...(area && {[TEMPLATES]:{automation:area}})};
    const profile = {name,type:"power",system:{...system,swid:key},flags};
    flags[POWERS] = {powerModifiers:[...weaponModifiers(key),...commonModifiers(profile)]};
    item("powers",name,"power",system,{group:"Setting Versions of Core Powers",flags,
      meta:{baseCostText:String(pp),automation:{cast:true,template:Boolean(area),effects:[]}}});
  }
  const protection = {description:"<p>Protect a recipient against hostile powers for five rounds. Subtract 2 from hostile casting checks and damage, or 4 on a raise. Choose additional recipients or Greater Arcane Protection through Better Powers.</p>",
    rank:"Novice",pp:1,range:"Smarts",duration:"5"};
  item("powers","Arcane Protection","power",protection,{group:"Setting Versions of Core Powers",
    flags:{[POWERS]:{powerModifiers:[...protectionModifiers("arcane-protection"),...commonModifiers({name:"Arcane Protection",system:protection})]}},
    meta:{baseCostText:"1",automation:{cast:true,template:false,effects:[]}}});

  const schools = sections(text).filter(section=>section.style==="-" &&
    section.index>text.indexOf("# Arcane Schools") && section.index<text.indexOf("# Blood Magic"));
  for (const school of schools) {
    item("backgrounds",school.name,"ability",{description:html(school.body)},{group:"Arcane Schools",
      meta:{school:true}});
  }
  for (const section of sections(text)) {
    const index = section.index;
    if (index <= text.indexOf("# Arcane Backgrounds") || index >= text.indexOf("# Battle Magic") ||
      section.style !== "-" || !field(section.body,"Arcane Skill")) continue;
    let body = section.body;
    if (section.name === "Applied Wizardry") body = text.slice(text.indexOf("\n", text.indexOf("\n", index)+1), text.indexOf("\nIntuitive Shaping", index));
    const skillText = field(section.body,"Arcane Skill");
    const traits = [...skillText.matchAll(/([\w -]+?)\s+\(([^)]+)\)/g)].map(([,name,attr]) => ({
      name:name.replace(/^\s*or\s+/i, "").trim(), attribute:slug(attr).replace("vigour","vigor")
    }));
    for (const trait of traits) {
      if (trait.name === "Intuitive Shaping") trait.name += ` (${trait.attribute === "vigor" ? "Vigour" : "Spirit"})`;
    }
    const noPP = ["Droai","Servant of Light","Warlock"].includes(section.name);
    const startingPP = field(section.body,"Starting Power Points");
    const choices = section.name === "Applied Wizardry" ? ["Arcane School","Unified Magical Theory"] : [];
    const innate = ["Intuitive Biokinesis","Intuitive Psionics","Intuitive Shaping","Droai","Sanguimancy"].includes(section.name);
    const grants = {
      "Intuitive Biokinesis":["Soul Drain"], "Academic Biokinesis":["Soul Drain"],
      "Intuitive Psionics":["Mentalist"], "Academic Psionics":["Mentalist"],
      "Servant of Light":["Vow"], Warlock:["Vow"], "Mana-Techie":["Artificer"]
    }[section.name] ?? [];
    const schoolLinks = section.name==="Applied Wizardry" ? `<p>Available schools: ${schools.map(school=>
      link("backgrounds",slug(school.name),school.name)).join(" · ")}.</p>` : "";
    const bodyHtml = html(body)+schoolLinks;
    const stats = {description:bodyHtml, requirements:requirements(field(body,"Requirements")),
      category:"Arcane Background", isArcaneBackground:true};
    const effects = section.name === "ESPer" ? [effectData("Heightened Awareness",{transfer:true,
      rules:[row("@Skill{Notice}[system.die.modifier]",1)]})] : [];
    item("backgrounds",section.name,"edge",stats,{group:"Arcane Backgrounds",effects,meta:{background:{
      traits, points: /^\d+$/.test(startingPP) ? Number(startingPP) : 0, noPP, innate, choices, grants,
      startingPowers:Number(field(section.body,"Starting Powers")) || 0
    }}});
    for (const trait of traits) {
      const key = slug(trait.name);
      if (skillKeys.has(key)) continue;
      skillKeys.add(key);
      item("skills",trait.name,"skill",{description:`<p>Allods Arcane Skill linked to ${trait.attribute}.</p>`,
        attribute:trait.attribute, die:{sides:4,modifier:0}},{key});
    }
  }
}
const skillKeys = new Set();

export function buildSettingSkills() {
  const existing = new Set((packs.skills ?? []).map(doc=>doc.system?.swid));
  for (const {name,style,body} of sections(raw("Skills"))) {
    const match = style==="###" && name.match(/^(.*?) \(([^)]+)\)$/);
    if (!match) continue;
    const [,label,attr] = match;
    const attribute = slug(attr).replace("vigour","vigor");
    const key = slug(label);
    if (existing.has(key) || label==="Intuitive Shaping") continue;
    item("skills",label,"skill",{description:html(body),attribute,die:{sides:4,modifier:0}},{key});
    existing.add(key);
  }
}

export function buildPowerEffects() {
  const powerEffect = (name, key, rules = [], {duration = {value:3,units:"rounds"}, ...extra} = {}) =>
    template(name,{rules,duration,metadata:{family:key},...extra},{key,group:"Powers"});
  const traits = (which, value) => row("system.stats.globalMods.trait",value,"add",which);
  for (const [name,key,amount] of [["Blessing","blessing",2],["Blessing (Raise)","blessing-raise",4]]) {
    powerEffect(name,key,[traits(linked("spirit"),amount)]);
  }
  for (const [name,key,amount] of [["Mind Shake","mind-shake",-2],["Mind Shake (Raise)","mind-shake-raise",-4]]) {
    powerEffect(name,key,[traits({op:"any",children:[linked("spirit"),linked("smarts")]},amount)],{duration:null});
  }
  for (const [name,key,amount] of [["Weakening Ground","weakening-ground",-2],["Weakening Ground (Raise)","weakening-ground-raise",-4]]) {
    powerEffect(name,key,[row("system.stats.globalMods.trait",amount)],{duration:{value:1,units:"minutes"},
      description:"<p>Apply after failed resistance to a matching creature. Remove when they leave the area.</p>"});
  }
  for (const [name,key,amount] of [["Relief: Numb","relief-numb",1],["Relief: Numb (Raise)","relief-numb-raise",2]]) {
    powerEffect(name,key,[row("system.woundsOrFatigue.ignored",amount,"upgrade")],{duration:{value:1,units:"hours"}});
  }
  powerEffect("Paralysis","paralysis",[row("system.pace.ground",0,"override")]);
  powerEffect("Paralysis (Raise)","paralysis-raise",[row("system.pace.ground",0,"override")],{
    description:"<p>The target can take no actions for the duration. Bypass the restriction for any rolls still allowed by the GM.</p>",
    rules:[row("system.pace.ground",0,"override"),row("sbe.restrict",{traits:[],linkedAttributes:[],rollFlags:["attack","power","test","support"]})]});
  powerEffect("Heightened Senses","heightened-senses",[row("@Skill{Notice}[system.die.modifier]",2)],
    {duration:{value:1,units:"minutes"},description:"<p>Ignore illumination penalties when searching for the target type designated on activation.</p>"});
  powerEffect("Heightened Senses: Slow-Mo","slow-mo",[
    row("sbe.targetRoll.targetAttackMelee",-2),row("sbe.targetRoll.targetAttackRanged",-2)
  ],{duration:{value:1,units:"rounds",expiry:"turnEnd"},description:"<p>Treat the recipient as Aiming while Slow-Mo is active.</p>"});
  powerEffect("Heightened Senses: Microscopic Vision","microscopic-vision",[
    row("system.stats.globalMods.trait",4,"add",rollFlag("microscopic-vision"))
  ],{duration:{value:1,units:"minutes"},description:"<p>Tag a roll microscopic-vision when the GM determines that seeing at a molecular level helps.</p>"});
  powerEffect("Rejuvenation","rejuvenation",[],{duration:{value:1,units:"hours"},
    description:"<p>Make the natural healing roll when the hour elapses. This can heal wounds outside the Golden Hour.</p>"});
  for (const [key,statuses] of [["confuse-distracted",["distracted"]],["confuse-vulnerable",["vulnerable"]],
    ["confuse-raise",["distracted","vulnerable"]]]) {
    powerEffect(`Confuse the Mind: ${statuses.join(" and ")}`,key,[],{statuses});
  }
  powerEffect("Tremor: Vulnerable","tremor-vulnerable",[],{statuses:["vulnerable"],duration:{value:1,units:"rounds",expiry:"turnEnd"}});
  powerEffect("Tremor: Prone","tremor-fall",[],{statuses:["prone"],duration:null});
  powerEffect("Tremor: Prone and Shaken","tremor-fall-raise",[],{statuses:["prone","shaken"],duration:null});
  powerEffect("Mind Riding: Shock","mind-riding-shock",[],{duration:{value:1,units:"rounds"},
    description:"<p>Until this timer ends, the rider cannot roll to recover from Shaken. Use the duration rolled when contact broke.</p>"});
  powerEffect("Attract","attract",[],{statuses:["vulnerable"],duration:{value:1,units:"rounds"}});
  powerEffect("Attract (Raise)","attract-raise",[],{statuses:["vulnerable","shaken"],duration:{value:1,units:"rounds"}});
  for (const [suffix,n] of [["",2],["-raise",4]]) {
    const label = suffix ? " (Raise)" : "";
    const mental = any(has("opposed","mental"),rollFlag("mental-resistance"));
    powerEffect(`Mind Parry${label}`,`mind-parry${suffix}`,[traits(mental,n),
      row("system.stats.toughness.armor",n,"add",rollFlag("mental"))],{duration:{value:1,units:"rounds"},
      description:"<p>Remove after resolving the incoming spell. Use the larger bonus if Arcane Resistance also applies.</p>"});
    powerEffect(`Drain Life${label}`,`drain-life${suffix}`,[
      row("system.attributes.strength.die.sides",-n,"add"),row("system.attributes.vigor.die.sides",-n,"add")],{duration:null,
      description:"<p>Verify the d4 minimum and adjudicate Elderly or death before applying.</p>"});
    powerEffect(`The Evil Eye${label}`,`evil-eye${suffix}`,[traits(rollFlag("evil-eye-benny"),-n)],{duration:null});
    powerEffect(`Nightmares${label}`,`nightmares${suffix}`,suffix?[traits(rollFlag("nightmares-resistance"),-2)]:[],{duration:null});
    for (const name of ["Sanctuary","Repel"]) {
      const key = slug(name);
      powerEffect(`${name}${label}`,`${key}${suffix}`,[],{duration:{value:5,units:"rounds"},
        description:`<p>Request Spirit ${suffix ? "at −2" : "with no penalty"} when the relevant hostile action or movement is declared.</p>`});
    }
  }
  powerEffect("Leap","leap",[row("system.stats.globalMods.damage",2,"add",rollFlag("leaping-wild-attack"))],{duration:{value:5,units:"rounds"}});
  powerEffect("Shelter","shelter",[traits(all(rollFlag("vigor"),rollFlag("sheltered-hazard")),2)],{duration:{value:24,units:"hours"}});
  for (const [key,label,value,units] of [
    ["ward","Ward",24,"hours"],["mind-riding","Mind Riding",3,"rounds"],["mental-link","Mental Link",1,"minutes"],
    ["retribution","Retribution",1,"rounds"],["most-blessed","Most Blessed",3,"rounds"],["fortune","Fortune",null],
    ["fortune-raise","Fortune (Raise)",null],["mirror-image","Mirror Image",1,"minutes"],
    ["wilderness-stride","Wilderness Stride",1,"hours"],["astral-projection","Astral Projection",null],
    ["sense-beings","Sense Beings",1,"hours"],["force-field","Force Field",null]
  ]) powerEffect(label,key,[],{duration:value && {value,units},tags:[`allods-${key}`]});
}
