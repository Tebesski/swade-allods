import {EFFECTS, GRID, all, any, effectData, has, linked, not, rollFlag, row, slug} from "../scripts/shared.mjs";
import {faithsFavoured} from "../scripts/faiths-favoured.mjs";
import {field, html, item, link, raw, requirements, sections, template, uuid} from "./source.mjs";

const trait = (value, predicate) => row("system.stats.globalMods.trait", value, "add", predicate);
const skill = (name, value, predicate, property = "die.modifier", type) =>
  row(`@Skill{${name}}[system.${property}]`, value, type, predicate);
const attr = (name, value, property = "die.sides", type) => row(`system.attributes.${name}.${property}`, value, type);
const versus = tag => any(has("opposed", tag), has("roll", tag));
const vigorAgainst = (value, ...tags) => trait(value, all(rollFlag("vigor"), any(...tags.map(versus))));
const transferable = (name, rules, tags = [], disabled = false) => effectData(name,{transfer:true,rules,tags,disabled});

const edgeEffects = {
  "astral-tolerant": [
    row("system.stats.globalMods.targetDamage",-2,"add",rollFlag("astral")),
    trait(2,all(versus("astral"), any(rollFlag("resistance"),rollFlag("astral-hazard"))))
  ],
  "uncanny-reflexes":[trait(2,rollFlag("evasion"))],
  "tower-of-will":[trait(4,versus("mental"))],
  empath:[skill("Notice",2,rollFlag("face-to-face-emotions")),skill("Eloquence",2,rollFlag("face-to-face-emotions"))],
  survivalist:[skill("Notice",2,rollFlag("derelict")),skill("Survival",2,rollFlag("derelict")),vigorAgainst(2,"poison","disease")],
  "drug-fiend":[vigorAgainst(2,"comedown","overdose")],
  "flower-child":[vigorAgainst(2,"addiction")],
  "natural-sense":[skill("Survival","spirit",undefined,"attribute","override")],
  "hedge-doctor":[skill("Healing","spirit",undefined,"attribute","override"),skill("Medicine","spirit",undefined,"attribute","override")],
  "trap-sense":[trait(2,any(rollFlag("trap-evasion"),rollFlag("disarm-trap")))],
  engineer:[skill("Engineering",2)],
  artillerist:[skill("Artillery",2),trait(2,rollFlag("artillery-range-adjustment"))],
  "artillerist-improved":[skill("Artillery",2),trait(2,rollFlag("artillery-range-adjustment"))],
  "bounty-hunter":[...['Eloquence','Intimidation','Survival'].map(name=>skill(name,2,rollFlag("bounty-tracking"))),skill("Athletics",2,rollFlag("apprehend-bounty"))],
  "trademark-vehicle":[trait(2,rollFlag("trademark-vehicle"))],
  "trademark-vessel":[trait(2,rollFlag("trademark-vessel"))],
  "close-contact-specialist":[trait(2,rollFlag("psionic-touch"))],
  "ranged-contact-specialist":[trait(2,rollFlag("psionic-ranged-focused"))],
  "blood-flow-control":[trait(1,rollFlag("blood-magic-soak"))],
  "favored-enemy":[trait(2,rollFlag("favored-enemy-lore"))],
  "law-enforcement":[skill("Eloquence",2,rollFlag("law-enforcement-reputation")),
    skill("Intimidation",2,rollFlag("law-enforcement-reputation")),skill("Common Knowledge",2,rollFlag("law-enforcement-lore"))],
  opportunistic:[trait(2,rollFlag("joker")),row("system.stats.globalMods.damage",2,"add",rollFlag("joker"))],
  savagery:[row("system.stats.globalMods.damage",2,"add",rollFlag("wild-attack"))],
  "workshop-maestro":[skill("Crafting",2,rollFlag("superior-workshop"))],
  "reverse-engineer":[skill("Crafting",1,rollFlag("known-blueprint"))],
  "blessings-o-the-astral":[row("system.stats.globalMods.targetDamage",-2,"add",rollFlag("astral")),
    trait(2,all(versus("astral"),any(rollFlag("resistance"),rollFlag("astral-hazard"))))],
  "radiation-broadcast":[row("system.stats.globalMods.targetDamage",-2,"add",rollFlag("astral")),
    trait(2,all(versus("astral"),any(rollFlag("resistance"),rollFlag("astral-hazard"))))],
  detective:[
    skill("Notice",2,rollFlag("investigation")),skill("Eloquence",2,rollFlag("investigation")),
    skill("Intimidation",2,rollFlag("interrogation"))
  ],
};

// Core and Companion entries keep their setting text while relying on the source books for automation.
const publishedEdges = new Set(["improvisational-fighter","rapid-recovery","battle-mage",
  "light-protects","templar-barrier","animalist","archmage","conjurer","illusionist","deadly-illusion","master-of-illusion",
  "master-summoner","ferocious-summoning","familiar","favored-enemy","favored-terrain","magical-heirloom","sneak-attack"]);
const publishedHindrances = new Set(["doomed","grim","armour-interference"]);
const edgeControls = {"potent-fetish":"Configure Potent Fetish","radiation-blast":"Radiation Blast",
  "radiation-healing":"Radiation Healing","radiation-broadcast":"Place Radiation Broadcast","rage":"Toggle Rage",
  "gallows-humour":"Roll Fear with Eloquence","nature-bond":"Configure Nature Bond","mana-tech-augmentation":"Choose Installed Augment",
  "power-points":"Grant Power Points","new-powers":"Learn Three Powers","mana-conduit":"Recover PP with Benny"};
const runtimeEdges = new Set(["faith-s-favoured","potent-fetish","take-the-hit","fast-and-silent","tooth-and-nail",
  "close-fighting","close-quarters-combat","radiation-healing","radiation-blast","radiation-broadcast","street-fighter","rage",
  "gallows-humour","nature-bond","scamper","two-weapons-fighter","good-memory-improved","remember-your-duty","courage","free-of-influence",
  "extended-cast","power-points","new-powers","mana-conduit","mana-tech-augmentation"]);

const flagsHelp = rules => {
  const list = new Set();
  const visit = predicate => {
    if (predicate?.op==="flag" && predicate.source==="roll") list.add(predicate.flag);
    for (const child of predicate?.children ?? []) visit(child);
  };
  rules.forEach(rule=>visit(rule.predicate));
  return list.size?`<p>Better Effects roll flags: ${[...list].map(tag=>`<code>${tag}</code>`).join(", ")}.</p>`:"";
};

export function buildEdges() {
  let group = "Edges";
  for (const {name,style,body} of sections(raw("Edges"))) {
    if (style === "#" && name.endsWith(" Edges")) group = name;
    if (style !== "-" || name === "Approved rulebooks") continue;
    const key = slug(name).replace(/$/, name.endsWith("+") ? "-improved" : "");
    const published = publishedEdges.has(key);
    const rules = published ? [] : edgeEffects[key] ?? [];
    const tags = ["astral-tolerant","penumbral-vision","deep-kobold","street-fighter","two-weapons-fighter"].includes(key) ? [`allods-${key}`] : [];
    const effects = rules.length || tags.length ? [effectData(name,{transfer:true,rules,tags,
      ...(key==="deep-kobold" && {statuses:["blind"]})})] : [];
    const extra = key === "rage" ? `<p>Apply ${link("effects","rage","Rage")} when the character enters Rage.</p>` : "";
    const control = edgeControls[key];
    const controlText = control ? `<p>On an owned Edge sheet, open <strong>${control}</strong> from the header menu.</p>` : "";
    const edge = item("edges",name,"edge",{description:html(body)+extra+controlText+flagsHelp(rules), category:group.replace(/ Edges$/,""),
      requirements:requirements(field(body,"Requirements"))},{key,group,effects,
      flags:key==="radiation-broadcast"?{"swade-better-templates":{automation:{enabled:true,shapes:["large"],attachable:true}}}:{},meta:{automation:{published,
        ...(runtimeEdges.has(key) && {runtime:true}), ...(rules.length && {effect:true}), ...(control && {control})}}});
    if (key===faithsFavoured.key) edge.img = faithsFavoured.img;
  }
}

function hindranceRules(name, major) {
  const magnitude = major ? 4 : 2;
  return {
    "addictive-personality":[trait(-2,versus("addiction"))],
    bigot:[skill("Eloquence",-magnitude,rollFlag("bigotry-target")),
      skill("Notice",-magnitude/2,all(rollFlag("bigotry-target"),rollFlag("psychological-evaluation")))],
    rebellious:[skill("Eloquence",-2,rollFlag("authority-figure"))],
    technophobia:[trait(-4,rollFlag("modern-technology"))],
    branded:[skill("Eloquence",-2)],
    allergy:[trait(-magnitude,rollFlag("allergen-exposure"))],
    jingoistic:[skill("Eloquence",-magnitude,rollFlag("other-culture"))],
    xenophobic:[skill("Eloquence",-magnitude,rollFlag("other-ancestry"))],
    sheep:[skill("Eloquence",-2),skill("Intimidation",-2)],
    "low-class":[skill("Eloquence",-2,rollFlag("outside-own-class"))],
    amorous:[trait(-2,rollFlag("resist-attractive-test"))],
    "arcane-sensitivity":[trait(-magnitude,has("opposed","power"))],
    doomed:[trait(-2,rollFlag("soak"))],
    fearful:[trait(-magnitude,rollFlag("fear"))],
    "not-so-chosen-one":[...["agility","smarts","spirit","strength","vigor"].map(name=>attr(name,4,"wild-die.sides","override")),
      row("@Skill{any}[system.wild-die.sides]",4,"override")],
    "astral-intolerant":[row("system.stats.globalMods.targetDamage",magnitude,"add",rollFlag("astral")),
      trait(-magnitude,all(versus("astral"),any(rollFlag("resistance"),rollFlag("astral-hazard"))))]
  }[name] ?? [];
}

export function buildHindrances() {
  for (const {name,style,body} of sections(raw("New Hindrances"))) {
    if (style !== "-") continue;
    const severity = body.match(/^(?:\*\*)?\((Minor or Major|Minor|Major)\)/i)?.[1].toLowerCase();
    if (!severity) continue;
    for (const level of severity === "minor or major" ? ["minor","major"] : [severity]) {
      const key = slug(name);
      const major = level === "major";
      const published = publishedHindrances.has(key);
      const rules = published?[]:hindranceRules(key,major);
      const display = severity === "minor or major" ? `${name} (${major ? "Major" : "Minor"})` : name;
      const tags = key === "astral-intolerant" ? [`allods-${key}-${level}`] : key==="light-sensitive" ? ["allods-light-sensitive"] : [];
      const toggle = {allergy:`allergy-exposure-${level}`,talisman:`talisman-missing-${level}`,
        superstitious:"superstitious-focus-disturbed","terminally-ill":"terminal-illness-symptomatic"}[key];
      const usage = key==="terminally-ill" ? "<p>Open <strong>Draw Session Card</strong> from this owned Hindrance at the start of a session.</p>"
        : toggle ? `<p>Apply ${link("effects",toggle,"the situational effect")} when it applies. Disable or remove it when the situation changes.</p>` : "";
      item("hindrances",display,"hindrance",{description:html(body)+usage+flagsHelp(rules),severity:level,major},{
        key:`${key}-${level}`,group:major ? "Major" : "Minor",
        meta:{automation:{published,effect:Boolean(rules.length || tags.length || toggle),runtime:["fear-of-death","spirit-s-fit","terminally-ill","short-lived-magic","light-sensitive"].includes(key)}},
        effects:rules.length || tags.length ? [transferable(display,rules,tags)] : []});
    }
  }
}

const natural = {
  "orc-tusks":["Orc Tusks","d4","Tusks are a male-only ancestry feature."],
  "minotaur-horns":["Minotaur Horns","d6","The charge option adds +4 damage after running at least 5 inches."],
  "kobold-claws":["Kobold Claws","d4"],
  "lizardfolk-fangs":["Lizardfolk Fangs","d6","May be used against grappled foes."],
  "lizardfolk-claws":["Lizardfolk Claws","d4"],
  "ogre-jaws":["Ogre Jaws","d6"]
};
const ancestryOptions = {
  orc:{grants:["Fast Healer"],rules:[vigorAgainst(1,"poison")]},
  "half-orc":{grants:["Fast Healer","Outsider (Minor)"]},
  "the-arisen-zem":{grants:["Outsider (Minor)"],startingAttributes:{smarts:6,spirit:6},rules:[skill("Eloquence",-4)]},
  goblin:{grants:["Small","Danger Sense","Alertness"]},
  allogene:{startingSkills:{"Stealth":6,"Survival":6,"Notice":6}},
  minotaur:{weapons:["minotaur-horns"],grants:["Outsider (Major)","Mean"],rules:[attr("smarts",-2,"die.modifier")]},
  kobold:{weapons:["kobold-claws"],grants:["Outsider (Major)","Scavenger","Yellow","Greedy"],
    rules:[skill("Athletics",2,rollFlag("climbing")),vigorAgainst(4,"poison","disease"),
      row("system.pace.ground",1),row("system.pace.running.mod",1)]},
  lizardfolk:{weapons:["lizardfolk-fangs","lizardfolk-claws"],grants:["Outsider (Major)","Alertness","Arrogant"],
    rules:[row("system.stats.toughness.armor",4)]},
  ogre:{weapons:["ogre-jaws"],grants:["Outsider (Major)","All Thumbs","Brawny"],
    startingAttributes:{strength:6,vigor:6},startingSkills:{"Intimidation":6},
    rules:[row("system.stats.size",1,"add",has("actor","allods-active-brawny"))]}
};
const configuredAncestries = new Set(["human","hadaganian","half-orc","orc","the-arisen-zem","goblin","lizardfolk"]);
export function buildAncestries() {
  const races = raw("Races");
  const definitions = sections(races).filter(section => section.style === "=");
  for (const [key,[name,die,description = ""]] of Object.entries(natural)) {
    item("equipment",name,"weapon",{description:html(description), damage:`@str+${die}`, rangeType:0,equipStatus:3,
      actions:{trait:"Fighting",...(key==="minotaur-horns" ? {additional:{charge:{name:"Running Charge Damage",type:"damage",modifier:"4"}}} : {})}},
      {key,group:"Natural Weapons",flags:{[GRID]:{naturalWeapon:true,item:{bulk:{value:"0"}}}}});
  }
  for (const [index,section] of definitions.entries()) {
    const {name} = section;
    const body = races.slice(races.indexOf("\n",races.indexOf("\n",section.index)+1),definitions[index+1]?.index);
    const key = slug(name);
    const {startingSkills, startingAttributes, grants = [], weapons = [], rules = []} = ancestryOptions[key] ?? {};
    const description = html(body) + (configuredAncestries.has(key)?"<p>Open <strong>Ancestry Setup</strong> from the owned ancestry’s sheet menu to record choices and use its available controls.</p>":"");
    item("ancestries",name,"ancestry",{description,grants:weapons.map(weapon=>({uuid:uuid("equipment",weapon),name:natural[weapon][0]}))},
      {effects:rules.length ? [effectData(name,{transfer:true,rules,tags:key==="kobold" ? ["allods-penumbral-vision"] : [],metadata:{ancestryRule:key}})] : [],
        meta:{ancestry:{startingSkills,startingAttributes,grants,configurable:configuredAncestries.has(key)}}});
  }
}

export function buildMutations() {
  const variants = sections(raw("Mana-radiation and Mutations"));
  let version = 0;
  let group;
  for (const {name,style,body} of variants) {
    if (name === "Astral Mutations 2") {version = 2; group = name;}
    if (name.toLowerCase() === "astral mutations") version = 1;
    if (name === "Unlucky mutations") { version = 3; group = name; }
    if (version === 1 && style === "-") group = name;
    const unlucky = version===3 && style==="-";
    if (!unlucky && !(version === 2 && style === "-" && name !== "General mutation rules") &&
        !(version === 1 && (style === "###" || name === "Harmless Mutation"))) continue;
    const key = slug(name);
    const rules = version === 1 ? {
      sniffer:[skill("Notice",2,rollFlag("scent")),skill("Survival",2,rollFlag("tracking"))],
      "massive-ears":[skill("Notice",2,rollFlag("hearing"))],
      "raptor-eyes":[skill("Notice",2,rollFlag("sight")),trait(1,all(rollFlag("ranged"),any(rollFlag("medium-range"),rollFlag("long-range"))))],
      "animal-instincts":[attr("agility",2)],
      "four-eyes":[skill("Notice",2,rollFlag("surprise"))],
      "fast-metabolism":[vigorAgainst(1,"poison")],
      "hypersensitive-ears":[trait(2,rollFlag("hearing"))],
      "sticky-skin":[skill("Athletics",2,any(rollFlag("grapple"),rollFlag("climbing"))),trait(2,all(rollFlag("strength"),versus("disarm")))],
      "enormous-hands":[trait(2,rollFlag("grapple"))],
      "fire-affinity":[trait(4,rollFlag("heat-hazard")),row("system.stats.toughness.armor",4,"add",rollFlag("fire"))],
      "electric-affinity":[trait(2,all(versus("electric"),rollFlag("resistance"))),row("system.stats.toughness.armor",2,"add",rollFlag("electric"))]
    }[key] ?? [] : {
      brainiac:[skill("Notice",-2),skill("Eloquence",-2)],
      leaper:[trait(4,rollFlag("jumping"))],
      frail:[row("system.stats.toughness.value",-1)],
      toughness:[row("system.stats.toughness.value",1)],
      "tough-skinned":[row("system.stats.globalMods.targetDamage",-2)]
    }[key] ?? [];
    const effects = rules.length ? [transferable(version===1 ? `${name} Advantage` : name,rules,[],version===1)] : [];
    item("mutations",name,"ability",{description:html(body)},{key:`v${version}-${key}`,group,
      effects,meta:{mutationVersion:version, mutationFamily:group}});
  }
}

export function buildCharacterEffects() {
  template("Rage",{description:"<p>Use Wild Attack on melee attacks. Resolve concentration restrictions and critical failures at the table. Apply the Fatigue when Rage ends.</p>",metadata:{rage:true},
    rules:[attr("strength",2),row("system.woundsOrFatigue.ignored",2)],duration:{value:5,units:"rounds",expiry:"turnEndPrompt"}});
  template("Allergy Exposure (Minor)",{rules:[row("system.stats.globalMods.trait",-2)]});
  template("Allergy Exposure (Major)",{rules:[row("system.stats.globalMods.trait",-4)]});
  template("Superstitious: Focus Disturbed",{rules:[row("system.stats.globalMods.trait",-1)]});
  template("Terminal Illness: Symptomatic",{rules:[row("system.stats.globalMods.trait",-1)]});
  template("Cold-Blooded: Chilled",{rules:[trait(-1,all(rollFlag("attribute"),any(rollFlag("agility"),rollFlag("strength"),rollFlag("vigor"))))]});
  template("Talisman Missing (Minor)",{rules:[trait(-2,rollFlag("power"))]});
  template("Talisman Missing (Major)",{rules:[trait(-4,rollFlag("power"))]});
  template("Armour Interference",{rules:[trait(-4,rollFlag("power"))]});
  template("Applied Wizardry: Spellbook Unavailable",{rules:[trait(-4,any(rollFlag("power"),rollFlag("academic-shaping")))]},
    {key:"spellbook-unavailable",group:"Arcane Backgrounds"});
  template("Droai: Channelling Trinkets Unavailable",{rules:[trait(-2,any(rollFlag("power"),rollFlag("anima-shaping")))]},
    {key:"trinkets-unavailable",group:"Arcane Backgrounds"});
  template("Servant of Light: Sacred Symbol Unavailable",{rules:[trait(-2,any(rollFlag("power"),rollFlag("light-shaping")))]},
    {key:"symbol-unavailable",group:"Arcane Backgrounds"});
  template("Servant of Light: Minor Sin",{rules:[trait(-2,rollFlag("light-shaping"))]},
    {key:"minor-sin",group:"Arcane Backgrounds"});
  for (const [i, name] of ["I","II","III","IV"].entries()) {
    const stage = i+1;
    const rules = [attr("strength",-2*(stage===4 ? 3 : Math.min(stage,2))),attr("vigor",-2*(stage===4 ? 3 : Math.min(stage,2)))];
    if (i) rules.push(attr("agility",-2*i));
    template(`Mana-Sickness — Stage ${name}`,{rules,tags:[`allods-mana-sickness-${stage}`],metadata:{manaStage:stage},
      description:`<p>Stage ${name}. Use the Mana-Sickness Check macro for progression and scheduled astral damage.</p>`},
      {key:`mana-sickness-${stage}`,group:"Mana-Radiation"});
  }
}
