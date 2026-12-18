import {buildAuthoringReport} from "../../swade-better-setting/tools/authoring/audit.mjs";
import {existsSync, mkdirSync, mkdtempSync, renameSync, rmSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {ID, slug} from "../scripts/shared.mjs";
import {manaPowerMacro} from "../scripts/mana-power.mjs";
import {itemIcon} from "./item-icons.mjs";
import {accessories, weaponAccessorySource} from "../scripts/weapon-accessory-data.mjs";
import {buildAncestries, buildCharacterEffects, buildEdges, buildHindrances, buildMutations} from "./characters.mjs";
import {buildEquipment} from "./equipment.mjs";
import {buildGear} from "./gear.mjs";
import {buildPowerEffects, buildPowers, buildSettingSkills} from "./powers.mjs";
import {buildGauntletMacros, buildPowerGauntlet} from "./power-gauntlet.mjs";
import {add, html, id, item, link, packs, raw, read, requireFoundry, root, sections, template, uuid} from "./source.mjs";

const manifest = JSON.parse(read("module.json"));
const authoring = process.argv[2]?.startsWith("--authoring-");
const requested = authoring ? [] : process.argv.slice(2);
const builds = manifest.packs.filter(pack=>!requested.length || requested.includes(pack.name));
if (requested.some(name=>!builds.some(pack=>pack.name===name))) throw new Error("Unknown compendium name.");
const collections = {Item:"items", JournalEntry:"journal", Macro:"macros"};
const embedded = {items:"effects", journal:"pages"};

buildPowers();
buildSettingSkills();
buildPowerEffects();
buildEdges();
buildHindrances();
buildAncestries();
buildMutations();
buildCharacterEffects();
buildEquipment();
buildGear();
buildPowerGauntlet();
buildGauntletMacros();
for (const key of Object.keys(accessories)) {
  const source = weaponAccessorySource(key);
  add("weapon-accessories",{...source,_id:id("weapon-accessories",key)});
}
for (const [key,name,hours] of [
  ["mundane","Mundane Healing Cooldown",24], ["healing","Magical Healing Immunity",4],
  ["recovery","Accelerated Recovery Immunity",3]
]) {
  template(name,{description:"<p>Apply to the patient and edit the duration to match the treatment. Disable or remove to reopen eligibility.</p>",
    metadata:{treatment:key},tags:[`allods-${key}-immunity`],duration:{value:hours,units:"hours"}},{group:"Treatment"});
}

const macros = [
  ["Mundane Healing","mundane-healing","heal('mundane', sourceActor)"],
  ["Magical Healing","magical-healing","heal('healing', sourceActor, undefined, {item: sourceItem})"],
  ["Accelerated Recovery","accelerated-recovery","heal('recovery', sourceActor, undefined, {item: sourceItem})"],
  ["Relief","relief","relief(sourceActor)"],
  ["Restore Character Features","restore-character-features","restore(sourceActor)"],
  ["Restore or Replace Effect","apply-effect","applyEffect()"],
  ["Mana-Radiation Exposure","mana-exposure","expose(sourceActor)"],
  ["Mana-Sickness Check","mana-sickness","manaCheck(sourceActor)"],
  ["Mana-Sickness Damage","mana-damage","manaDamage(sourceActor)"],
  ["Enable Grid Inventory Bulk","enable-bulk","enableBulk()"],
  ["Arcane Test or Support","arcane-test-support","arcaneCheck(sourceActor)"],
  ["Desperate Attack","desperate-attack","desperateAttack(sourceActor)"],
  ["Dumb Luck","dumb-luck","dumbLuck(sourceActor)"],
  ["Check Touch Spell Delivery","touch-delivery","touchDelivery(sourceActor)"],
  ["Configure Potent Fetish","configure-potent-fetish","configureFetish(sourceActor)"],
  ["Allods Crafting","crafting","crafting(sourceActor)"],
  ["Resolve Mirror Image","resolve-mirror-image","resolveMirrorImage(sourceActor)"],
  ["Resolve Mind Riding Injury","mind-riding-injury","mindRidingInjury(sourceItem)"],
  ["Sustain or End Force Field","manage-force-field","manageForceField(sourceItem)"],
  ["Apply Allods Item Rule","use-item-rule","useItemRule(sourceItem, typeof targetActor === 'undefined' ? sourceActor : targetActor)"]
];
for (const [name,key,call] of macros) {
  const command = [
    `const api = game.modules.get("${ID}")?.api;`,
    'if (!api) return ui.notifications.warn("Enable SWADE Allods first.");',
    'const sourceItem = typeof item === "undefined" ? undefined : item;',
    'const sourceActor = sourceItem?.actor ?? (typeof actor === "undefined" ? undefined : actor);',
    `try { await api.${call}; } catch (error) { api.report(error); }`
  ].join("\n");
  add("macros",{_id:id("macros",key),name,type:"script",scope:"global",img:"icons/svg/dice-target.svg",command});
}
add("equipment-tools",{
  _id:id("equipment-tools","equipment-builder"),name:"Armour & Weapon Builder",type:"script",scope:"global",
  img:"icons/anvil.png",
  command:`const {openEquipmentBuilder} = await import("/modules/${ID}/scripts/equipment-builder.mjs");\nawait openEquipmentBuilder();`
});
add("gear-tools",{
  _id:id("gear-tools","gear-controls"),name:"Gear Controls",type:"script",scope:"global",img:"icons/anvil.png",
  command:`const api = game.modules.get("${ID}")?.api;\nif (!api) return ui.notifications.warn("Enable SWADE Allods first.");\nconst owned = typeof item !== "undefined" ? item : typeof actor !== "undefined" ? actor : undefined;\ntry { await api.openGearControls(owned); } catch (error) { api.report(error); }`
});
add("gear-tools",manaPowerMacro);

const actionMacros = {
  "desperate-attack":"desperate-attack", "dumb-luck":"dumb-luck",
  "mundane-healing":"mundane-healing", "tests-and-support-with-spells":"arcane-test-support",
  "touch-attack":"touch-delivery"
};
for (const section of sections(raw("New Actions and Rules")).filter(section => section.style === "###")) {
  const key = slug(section.name);
  const macro = actionMacros[key];
  if (!macro) continue;
  const name = section.name === section.name.toUpperCase() ? section.name.toLowerCase().replace(/\b\w/g, c=>c.toUpperCase()) : section.name;
  item("actions",name,"action",{description:html(section.body)+`<p>${link("macros",macro,"Open Macro","Macro")}</p>`,
    actions:{additional:{allods:{name:`Run ${name}`,type:"macro",macroActor:"self",uuid:uuid("macros",macro,"Macro")}}}});
}

const journals = {
  "Getting Started":`<p>Drag an Allods Arcane Background onto an actor. Its own Better Powers spellcasting entry is created automatically. Use that entry’s Add Powers control or assign owned powers to that entry.</p>
    <p>Use ${link("macros","restore-character-features","Restore Character Features","Macro")} to restore a removed casting entry or missing fixed character grants. Select flexible starting powers and other build choices at the table.</p>
    <p>Use ${link("macros","enable-bulk","Enable Grid Inventory Bulk","Macro")} once per world when needed. Example equipment includes explicit Bulk values.</p>
    <p>Target patients and run ${link("macros","mundane-healing","Mundane Healing","Macro")}, ${link("macros","magical-healing","Magical Healing","Macro")} or ${link("macros","accelerated-recovery","Accelerated Recovery","Macro")} with the practitioner selected. Confirm elapsed treatment time using the world clock. Edit or remove the timed patient effect to change eligibility.</p>
    <p>Apply situational effects from the Allods Effects compendium or use ${link("macros","apply-effect","Restore or Replace Effect","Macro")}. Select the version of Astral Mutations your table uses before importing.</p>
    <p>Use ${link("macros","mana-exposure","Mana-Radiation Exposure","Macro")} to record time spent near mana sources, ${link("macros","mana-sickness","Mana-Sickness Check","Macro")} at the daily checkpoint and ${link("macros","mana-damage","Mana-Sickness Damage","Macro")} when the next damage event is due.</p>`,
  ...Object.fromEntries(["New Actions and Rules","Powers","Edges","New Hindrances","Races","Mana-radiation and Mutations",
    "Armour & Weapon Builder","Crafting","Economy","Gear & Money","Skills","Patron Martyrs","Character Creation"]
    .map(name=>[name,html(raw(name))]))
};
for (const [name,content] of Object.entries(journals)) {
  const key = slug(name);
  add("rules",{_id:id("rules",key),name,pages:[{_id:id("rules",`${key}/text`),name,type:"text",text:{content,format:1}}]});
}

const directory = fileURLToPath(root);
if (authoring) buildAuthoringReport(directory,manifest,packs,process.argv.slice(2));
else {
  await buildDatabases();
  buildAuthoringReport(directory,manifest,packs);
}

async function buildDatabases() {
  const {ClassicLevel} = requireFoundry("classic-level");
  const output = join(directory,"packs");
  const destinations = new Map(builds.map(({name,path})=>[name,join(directory,path)]));
  const working = mkdtempSync(join(directory,".packs-build-"));
  const moved = [], installed = [];

  try {
    mkdirSync(output,{recursive:true});
    for (const spec of builds) {
      const {name,type} = spec;
      if (!packs[name]?.length) throw new Error(`No documents in ${name}.`);
      const db = new ClassicLevel(join(working,name));
      const batch = [];
      function put(prefix, key, doc) {
        const data = {...doc};
        if (["items","items.effects","macros"].includes(prefix)) data.img = itemIcon(name,doc);
        const children = embedded[prefix];
        if (children) {
          for (const child of doc[children] ?? []) put(`${prefix}.${children}`,`${key}.${child._id}`,child);
          data[children] = (doc[children] ?? []).map(child=>child._id);
        }
        batch.push({type:"put",key:`!${prefix}!${key}`,value:JSON.stringify(data)});
      }
      for (const {documentName,...doc} of packs[name]) put(documentName==="Folder"?"folders":collections[type],doc._id,doc);
      try { await db.batch(batch); await db.compactRange("!","~"); }
      finally { await db.close(); }
      console.log(`${name} ${packs[name].filter(doc=>!doc.documentName).length}`);
    }
    for (const {name} of builds) {
      const destination = destinations.get(name);
      if (existsSync(destination)) {
        renameSync(destination,join(working,`old-${name}`));
        moved.push(name);
      }
      renameSync(join(working,name),destination);
      installed.push(name);
    }
  } catch (error) {
    for (const name of installed) renameSync(destinations.get(name),join(working,name));
    for (const name of moved) renameSync(join(working,`old-${name}`),destinations.get(name));
    throw error;
  } finally {
    rmSync(working,{recursive:true,force:true});
  }
}
