// Run against a disposable copy of the templates-qa SWADE world.
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? "../../swade-better-setting/node_modules/playwright");
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
const page = await browser.newPage({viewport:{width:1400,height:950}});
const ID = "swade-allods";
const POWERS = "swade-better-powers";
const expected = {rules:14,backgrounds:21,powers:66,edges:130,hindrances:51,ancestries:11,mutations:68,
  effects:89,actions:4,skills:29,macros:20,gear:185,"gear-tools":2,"equipment-tools":1,"weapon-accessories":2};
const errors = [];
page.on("pageerror",error=>errors.push(error.stack));
page.on("console",msg=>{ if (msg.type()==="error" && msg.text().includes(ID)) errors.push(msg.text()); });
try {
  await page.goto(process.env.FOUNDRY_QA_URL ?? "http://localhost:30031");
  await page.locator('select[name="userId"]').selectOption({label:"Gamemaster"});
  await page.getByRole("button",{name:"Join Game Session",exact:true}).click();
  await page.waitForFunction(()=>globalThis.game?.ready);
  const reload = await page.evaluate(async id=>{
    if (game.world.id!=="templates-qa") throw new Error("Use a disposable QA world.");
    if (game.modules.get(id)?.active) {
      const noCanvas = game.settings.get("core","noCanvas");
      const toolsActive = game.modules.get("swade-tools")?.active;
      if (!noCanvas) await game.settings.set("core","noCanvas",true);
      if (toolsActive) await game.settings.set("core","moduleConfiguration",{...game.settings.get("core","moduleConfiguration"),"swade-tools":false});
      return !noCanvas || toolsActive;
    }
    const mod = game.modules.get(id);
    if (!mod) throw new Error("Missing SWADE Allods module.");
    const config = {};
    const add = module=>{
      if (!module) throw new Error("Missing dependency.");
      if (config[module.id]) return;
      config[module.id] = true;
      for (const dep of module.relationships.requires ?? []) add(game.modules.get(dep.id));
    };
    add(mod);
    await game.settings.set("core","noCanvas",true);
    await game.settings.set("core","moduleConfiguration",config);
    return true;
  },ID);
  if (reload) await page.reload();
  await page.waitForFunction(id=>globalThis.game?.ready && game.modules.get(id)?.api,ID);
  const counts = await page.evaluate(async id=>{
    globalThis.allodsQA = {docs:{},actors:[]};
    const counts = {};
    for (const pack of game.packs.filter(p=>p.metadata.packageName===id)) {
      const docs = await pack.getDocuments();
      allodsQA.docs[pack.metadata.name] = docs;
      if (pack.invalidDocumentIds?.size) throw new Error(`${pack.collection} has invalid documents.`);
      for (const doc of docs) {
        try { doc.validate({strict:true}); }
        catch (error) { throw new Error(`${pack.collection} / ${doc.name}: ${error.message}`); }
        if (["Item","Macro"].includes(doc.documentName) && !doc.img?.startsWith("icons/")) {
          throw new Error(`${pack.collection} / ${doc.name} is missing a built-in icon.`);
        }
        for (const [,uuid] of JSON.stringify(doc.toObject()).matchAll(/@UUID\[(Compendium\.swade-allods[^\]]+)\]/g)) {
          if (!await fromUuid(uuid)) throw new Error(`Broken link on ${doc.name}: ${uuid}`);
        }
      }
      counts[pack.metadata.name] = docs.length;
    }
    return counts;
  },ID);
  const {equipment,...otherCounts} = counts;
  assert.equal(equipment,58);
  assert.deepEqual(otherCounts,expected);
  console.log("PASS all compendiums, document schemas and local UUID links");
  const lineages = await page.evaluate(async()=>{
    const qa = allodsQA, settings = "swade-allods";
    const {configureAncestry,adaptationBonus} = await import("/modules/swade-allods/scripts/ancestry-choices.mjs");
    const setup = foundry.applications.api.DialogV2;
    const add = async (label,type="ancestries")=>{
      const actor = await Actor.create({name:`QA ${label}`,type:"character"});
      qa.actors.push(actor);
      const [item] = await actor.createEmbeddedDocuments("Item",[qa.docs[type].find(item=>item.name===label).toObject()]);
      return {actor,item};
    };
    const waitFor = async condition=>{
      for (let i=0;i<80 && !condition();i++) await new Promise(resolve=>setTimeout(resolve,50));
      if (!condition()) throw new Error("Ancestry grants did not finish.");
    };
    const o = await add("Orc"), g = await add("Goblin"), l = await add("Lizardfolk"), giant = await add("Ogre");
    const k = await add("Kobold"), zem = await add("The Arisen Zem"), a = await add("Allogene");
    const h = await add("Human"), mino = await add("Minotaur");
    await waitFor(()=>giant.actor.itemTypes.edge.some(item=>item.name==="Brawny") && l.actor.itemTypes.hindrance.length>=2 &&
      k.actor.itemTypes.hindrance.length>=3 && a.actor.itemTypes.skill.length>=3 && mino.actor.itemTypes.hindrance.length>=2);
    const prompt = setup.prompt;
    try {
      setup.prompt = async()=>{const form = new FormData(); form.set("male-orc","on"); return form;};
      await configureAncestry(o.item);
      await configureAncestry(o.item);
      setup.prompt = async()=>{const form = new FormData(); form.set("territory","league"); return form;};
      await configureAncestry(g.item);
      setup.prompt = async()=>{const form = new FormData(); form.set("chilled","on"); return form;};
      await configureAncestry(l.item);
      setup.prompt = async({content})=>{const form = new FormData();
        const panel = document.createElement("div"); panel.innerHTML=content;
        for (const name of ["Notice","Stealth"]) form.append("skill",[...panel.querySelector('select[name="skill"]').options].find(option=>option.textContent===name).value);
        return form;};
      await configureAncestry(h.item);
    } finally {setup.prompt=prompt;}
    const advantage = giant.actor.itemTypes.edge.find(item=>item.name==="Brawny");
    const sizes = [giant.actor.system.stats.size];
    const effect = advantage.effects.contents[0];
    await effect.update({disabled:true});
    sizes.push(giant.actor.system.stats.size);
    await effect.update({disabled:false});
    sizes.push(giant.actor.system.stats.size);
    const coreDie = actor=>actor.itemTypes.skill.filter(item=>["Notice","Stealth","Survival"].includes(item.name))
      .map(item=>[item.name,item._source.system.die.sides]).sort((a,b)=>a[0].localeCompare(b[0]));
    return {tusks:o.actor.itemTypes.weapon.map(item=>item.system.damage),fast:o.actor.itemTypes.edge.find(item=>item.name==="Fast Healer")?.effects.contents[0]?.system.changes[0].key,
      goblin:[g.actor.system.stats.size,g.actor.itemTypes.hindrance.find(item=>item.name==="Outsider")?.system.isMajor],
      lizard:[l.actor.system.stats.toughness.armor,l.actor.itemTypes.weapon.length,l.actor.effects.some(effect=>effect.getFlag(settings,"coldBlooded"))],
      ogre:[giant.actor._source.system.attributes.strength.die.sides,...sizes], kobold:[k.actor.system.pace.ground,k.actor.system.pace.running.mod],
      allogene:coreDie(a.actor),human:coreDie(h.actor),zem:zem.actor._source.system.attributes.spirit.die.sides,
      minotaur:[mino.actor.system.attributes.smarts.effects.find(effect=>effect.label==="Minotaur")?.value,mino.actor.itemTypes.weapon.length],
      climate:[adaptationBonus({since:0,level:0,active:true},8*86400),adaptationBonus({since:0,level:6,active:false},2*86400)]};
  });
  assert.deepEqual(lineages,{tusks:["@str+d4"],fast:"system.stats.globalMods.trait",goblin:[-1,true],lizard:[4,2,true],ogre:[6,2,0,2],kobold:[7,1],
    allogene:[["Notice",6],["Stealth",6],["Survival",6]],human:[["Notice",6],["Stealth",6]],zem:6,minotaur:[-2,1],climate:[6,4]});
  console.log("PASS ancestry fixed grants, choices, climate, natural weapons, armor and Brawny sizing");
  const profiles = await page.evaluate(async()=>{
    const qa = allodsQA, pack = game.packs.get("swade-allods.powers");
    const powers = game.modules.get("swade-better-powers").api;
    const {projectCastTemplates,resolveCastOptions} = await import("/modules/swade-better-templates/scripts/variants.mjs");
    const templates = game.modules.get("swade-better-templates").api;
    const {lingeringFormula} = await import("/modules/swade-allods/scripts/power-modifier-runtime.mjs");
    const original = await pack.getDocument("653a967d72b3689d");
    qa.boltActor = await Actor.create({name:"Allods QA Power Caster",type:"character",system:{powerPoints:{Test:{value:20,max:20}}},flags:{
      "swade-better-powers":{spellcastingEntries:{qa:{name:"Test",arcane:"Test",trait:"Test Casting",noPowerPoints:false}}}
    }});
    qa.actors.push(qa.boltActor);
    qa.boltSkill = await Item.create({name:"Test Casting",type:"skill",system:{attribute:"smarts",die:{sides:8}}},{parent:qa.boltActor});
    [qa.bolt] = await qa.boltActor.createEmbeddedDocuments("Item",[{...original.toObject(),system:{...original.system.toObject(),
      arcane:"Test",actions:{trait:"Test Casting"}}}]);
    const before = powers.getModifiers(qa.bolt).map(row=>row.id);
    await Item.create({name:"Epic Mastery",type:"edge"},{parent:qa.boltActor});
    const bolt = powers.getModifiers(qa.bolt);
    const blast = templates.readCastAutomation(qa.docs.powers.find(item=>item.name==="Blast"));
    const large = projectCastTemplates(blast,{modifierOptions:{"allods-blast-area":"large"},raise:0,modifiers:["allods-blast-area"]})[0]?.shape.key;
    const blastRange = resolveCastOptions(blast,{baseShape:"medium",modifierOptions:{"allods-range":"3"},modifiers:["allods-range"]}).automation.placementRange.max;
    const protection = qa.docs.powers.find(item=>item.name==="Arcane Protection");
    const greater = powers.getModifiers(protection).find(entry=>entry.id==="allods-greater-arcane-protection");
    const source = {flags:{"swade-better-powers":{arcaneProtection:4}}};
    Hooks.callAll("swadeBetterPowersAdjustArcaneProtection",protection,{modifierOptions:{[greater.id]:"greater"}},source);
    const [glow] = await powers.prepareCombatModifierEffects(qa.bolt,"allods-glow-shroud:glow",game.user);
    const [hinder] = await powers.prepareCombatModifierEffects(qa.bolt,"allods-pace:hinder",game.user);
    qa.powerCombat = await Combat.create({active:true});
    const [combatant] = await qa.powerCombat.createEmbeddedDocuments("Combatant",[{actorId:qa.boltActor.id}]);
    await qa.powerCombat.update({round:1,turn:0},{turnEvents:false});
    const [hindered] = await qa.boltActor.createEmbeddedDocuments("ActiveEffect",[hinder]);
    const timing = [hindered.duration.units,hindered.duration.expiry,hindered.start.combatant===combatant.id];
    await hindered.delete();
    await qa.powerCombat.delete();
    return {before:before.includes("allods-rof"),rof:bolt.find(entry=>entry.id==="allods-rof")?.options[0].cost,
      more:bolt.find(entry=>entry.id==="allods-additional-targets")?.options[1].cost,large,blastRange,lingering:lingeringFormula("2d6"),
      greaterWard:source.flags["swade-better-powers"].arcaneProtection,
      glow:glow?.system.changes.map(change=>change.key),hinder:hinder?.system.changes[0].value,timing};
  });
  assert.deepEqual(profiles,{before:false,rof:2,more:4,large:"large",blastRange:"@sma * 6",lingering:"2d4x",greaterWard:6,
    glow:["token.light","@Skill{Stealth}[system.die.modifier]","sbe.targetRoll.targetAttack"],hinder:"-2",timing:["turns","turnEnd",true]});
  await page.evaluate(()=>{allodsQA.boltRoll = allodsQA.boltActor.rollSkill(allodsQA.boltSkill.id,{item:allodsQA.bolt});});
  const casting = page.locator("form.swade.roll-dialog");
  for (const [modifier,option] of [["allods-damage","greater"],["allods-ap","4"],["allods-rof","2"],["allods-range","2"]]) {
    await casting.locator(".sbs-power-presets .toggle-list").click();
    await casting.locator(`button[data-modifier-id="${modifier}"][data-option-id="${option}"]`).click();
  }
  const prepared = await page.evaluate(()=>{
    const app = [...foundry.applications.instances.values()].find(app=>app.rendered && app.ctx?.item===allodsQA.bolt);
    const cast = app.ctx.roll.terms[0].options.sbpPowerCast;
    return {pp:app.sbsCastingTotal,dice:app.ctx.roll.terms[0].rolls.length,rof:cast.rateOfFire,range:cast.maximumRange};
  });
  assert.deepEqual(prepared,{pp:10,dice:3,rof:2,range:16});
  await page.evaluate(()=>{allodsQA.rng=CONFIG.Dice.randomUniform; CONFIG.Dice.randomUniform=()=>0.4;});
  await casting.locator('button[type="submit"]').first().click();
  const projection = await page.evaluate(async()=>{
    const qa = allodsQA;
    try {
      const roll = await qa.boltRoll;
      const message = game.messages.get(roll.messageId ?? roll.options.messageId);
      const api = game.modules.get("swade-better-powers").api;
      const projected = api.getPowerDamageOptions(message);
      const cast = api.getCastContext(message);
      return {formula:projected.formula,ap:projected.options.ap,heavy:projected.options.isHeavyWeapon,
        rate:cast.rateOfFire,successes:cast.successes,total:roll.total,rolled:roll.terms[0].rolls.map(die=>die.total),selected:cast.modifierOptions};
    } finally {CONFIG.Dice.randomUniform=qa.rng;}
  });
  assert.match(projection.formula,/2d6.*2d6/,JSON.stringify(projection));
  assert.deepEqual([projection.ap,projection.heavy,projection.rate,projection.successes],[4,true,2,1]);
  await page.waitForFunction(()=>allodsQA.boltActor.system.powerPoints.Test.value===10);
  console.log("PASS Bolt modifier costs, Epic gating, RoF, range, AP, Heavy damage, paid PP, and Blast templates");
  const initial = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    qa.document = (type,name)=>qa.docs[type].find(doc=>doc.name===name);
    qa.add = async (actor,type,name)=>(await actor.createEmbeddedDocuments("Item",[qa.document(type,name).toObject()]))[0];
    qa.medic = await Actor.create({name:"Allods QA Medic",type:"character"});
    qa.patient = await Actor.create({name:"Allods QA Patient",type:"character",system:{wounds:{value:3}}});
    qa.actors.push(qa.medic,qa.patient);
    await qa.add(qa.medic,"backgrounds","Intuitive Biokinesis");
    await qa.add(qa.medic,"backgrounds","Applied Wizardry");
    await qa.add(qa.medic,"backgrounds","Academic Biokinesis");
    await qa.add(qa.medic,"backgrounds","Droai");
    const until = async predicate=>{
      for (let i=0;i<60 && !predicate();i++) await new Promise(resolve=>setTimeout(resolve,50));
      if (!predicate()) throw new Error("Background provisioning did not complete.");
    };
    await until(()=>Object.keys(qa.medic.flags[POWERS]?.spellcastingEntries ?? {}).length>=4 &&
      qa.medic.itemTypes.skill.some(item=>item.name==="Anima Shaping"));
    const edges = qa.medic.itemTypes.edge.filter(item=>item.getFlag(ID,"background"));
    return {
      entries:Object.values(qa.medic.flags[POWERS].spellcastingEntries).map(entry=>[entry.name,entry.trait,entry.noPowerPoints]),
      points:qa.medic._source.system.powerPoints,
      skills:qa.medic.itemTypes.skill.map(item=>item.name),
      edgeCount:edges.length
    };
  },{ID,POWERS});
  assert.equal(initial.entries.length,4);
  assert.equal(initial.edgeCount,4);
  assert.deepEqual(initial.points["Intuitive Biokinesis"],{value:5,max:5});
  assert.deepEqual(initial.points["Applied Wizardry"],{value:15,max:15});
  assert.ok(initial.entries.some(([name,trait,noPP])=>name==="Droai" && trait==="Anima Shaping" && noPP));
  assert.ok(initial.skills.includes("Intuitive Shaping (Vigour)"));
  console.log("PASS separate spellcasting entries, starting PP, innate skills and No PP");
  await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    qa.castPower = await qa.add(qa.medic,"powers","Accelerated Recovery");
    await qa.castPower.update({"system.arcane":"Droai","system.actions.trait":"Anima Shaping"});
    const skill = qa.medic.itemTypes.skill.find(item=>item.name==="Anima Shaping");
    const mods = [{label:"QA Activation Modifier",value:20}];
    qa.nativeFinished = qa.medic.rollSkill(skill.id,{item:qa.castPower,sbsPowerCost:5,allodsTreatment:true,additionalMods:mods})
      .then(roll=>({total:roll.total}));
  },{ID,POWERS});
  const rollWindow = page.locator("form.swade.roll-dialog");
  await rollWindow.waitFor();
  assert.equal(await rollWindow.locator(".sbs-casting-modifiers").count(),0);
  const rollDialogText = await rollWindow.innerText();
  assert.match(rollDialogText,/QA Activation Modifier/);
  assert.match(rollDialogText,/-3|−3/);
  await rollWindow.locator("button.submit-roll").click();
  const native = await page.evaluate(()=>allodsQA.nativeFinished);
  assert.ok(Number.isFinite(native.total));
  console.log("PASS native casting roll and the configured No PP penalty");

  const fetish = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    const edge = await qa.add(qa.medic,"edges","Potent Fetish");
    const other = await qa.add(qa.medic,"powers","Sense Beings");
    const excluded = await qa.add(qa.medic,"powers","Leap");
    for (const item of [other,excluded]) await item.update({"system.arcane":"Droai","system.actions.trait":"Anima Shaping"});
    const [focus] = await qa.medic.createEmbeddedDocuments("Item",[{name:"QA Fetish",type:"gear",system:{equippable:true,equipStatus:3,quantity:1}}]);
    await edge.setFlag(ID,"fetish",{item:focus.id,powers:[qa.castPower.id,other.id]});
    const spark = await qa.add(qa.medic,"gear","Sparkle");
    await game.modules.get(ID).api.useItemRule(spark);
    const drug = qa.medic.effects.find(effect=>effect.getFlag(ID,"gearRule")==="sparkle");
    const cast = async power=>{
      const roll = new CONFIG.Dice.TraitRoll("{1d6x,1d6x}kh-20",{},{targetNumber:4});
      const rng = CONFIG.Dice.randomUniform;
      try { CONFIG.Dice.randomUniform = ()=>0.4; await roll.evaluate(); }
      finally { CONFIG.Dice.randomUniform = rng; }
      const message = await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:qa.medic}),flavor:"QA Fetish Casting",
        flags:{[POWERS]:{powerCast:{id:foundry.utils.randomID(),actorUuid:qa.medic.uuid,itemUuid:power.uuid,targetNumber:4,noPP:true}}}});
      return message.id;
    };
    return {allowed:await cast(qa.castPower),excluded:await cast(excluded),drug:[drug?.duration.value,drug?.duration.units],
      description:edge.system.description};
  },{ID,POWERS});
  assert.match(fetish.description,/Choose 2 Powers/);
  assert.deepEqual(fetish.drug,[1,"hours"]);
  const eligible = page.locator(`#chat [data-message-id="${fetish.allowed}"]`).getByRole("button",{name:"Free Reroll · Potent Fetish"});
  await eligible.waitFor();
  assert.equal(await page.locator(`#chat [data-message-id="${fetish.excluded}"]`).getByRole("button",{name:"Free Reroll · Potent Fetish"}).count(),0);
  await eligible.evaluate(button=>button.click());
  await page.waitForFunction(id=>game.messages.get(id)?.flags["swade-allods"]?.freeSettingReroll,fetish.allowed);
  console.log("PASS Potent Fetish on selected Anima Shaping casts and the Sparkle timed gear effect");

  const nature = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    const {configureNatureBond} = await import("/modules/swade-allods/scripts/setting-automation.mjs");
    const {grantPowerPoints} = await import("/modules/swade-allods/scripts/power-advancement.mjs");
    const {powerDuration} = await import("/modules/swade-better-powers/scripts/cast-results.mjs");
    const {castingPenalty} = await import("/modules/swade-better-powers/scripts/power-rules.mjs");
    const bond = qa.bond = await qa.add(qa.medic,"edges","Nature Bond");
    const points = await qa.add(qa.medic,"edges","Power Points");
    const other = qa.medic.itemTypes.power.find(power=>power.name==="Sense Beings");
    const droai = Object.values(qa.medic.flags[POWERS].spellcastingEntries).find(entry=>entry.arcane==="Droai");
    const prompt = foundry.applications.api.DialogV2.prompt;
    try {
      foundry.applications.api.DialogV2.prompt = async()=>{const form = new FormData();
        form.append("power",qa.castPower.id); form.append("power",other.id); form.set("bond","attuned"); return form;};
      await configureNatureBond(bond);
      foundry.applications.api.DialogV2.prompt = async()=>{const form = new FormData();
        form.append("power",qa.castPower.id); form.append("power",other.id); form.set("bond","beast-master"); return form;};
      await configureNatureBond(bond);
      if (bond.getFlag(ID,"natureBond").mode!=="attuned") throw new Error("Nature Bond changed its saved specialization.");
      foundry.applications.api.DialogV2.prompt = async()=>{const form = new FormData(); form.set("entry",droai.id); return form;};
      await grantPowerPoints(points);
      const penalty = castingPenalty(qa.castPower,5);
      await points.delete();
      const restoredPenalty = castingPenalty(qa.castPower,5);
      const extended = await qa.add(qa.medic,"edges","Extended Cast");
      const chosen = await qa.add(qa.medic,"powers","Ward");
      await chosen.update({"system.duration":"5 rounds"});
      const duration = powerDuration(chosen);
      await extended.delete();
      const [short] = await qa.medic.createEmbeddedDocuments("Item",[qa.docs.hindrances.find(item=>item.name==="Short-Lived Magic (Major)").toObject()]);
      const cap = {seconds:null};
      Hooks.callAll("swadeBetterPowersMaintenanceLimit",qa.medic,null,cap);
      await short.delete();
      const copy = async name=>{
        const old = game.messages.get(name);
        const flags = foundry.utils.deepClone(old.flags);
        Object.assign(flags[ID] ??= {},{freeSettingReroll:null});
        flags[POWERS].powerCast.id = foundry.utils.randomID();
        return (await Roll.fromData(old.significantRoll.toJSON()).toMessage({speaker:old.speaker,flavor:"QA Nature Bond",flags})).id;
      };
      const history = game.messages.filter(message=>message.flavor==="QA Fetish Casting");
      const suitable = history.find(message=>message.flags[POWERS].powerCast.itemUuid===qa.castPower.uuid);
      const unsuitable = history.find(message=>message.flags[POWERS].powerCast.itemUuid!==qa.castPower.uuid);
      return {good:await copy(suitable.id),bad:await copy(unsuitable.id),penalty,restoredPenalty,duration,cap};
    } finally {foundry.applications.api.DialogV2.prompt=prompt;}
  },{ID,POWERS});
  assert.deepEqual([nature.penalty,nature.restoredPenalty,nature.duration,nature.cap.seconds],[-2,-3,{value:10,units:"rounds"},60]);
  const attuned = page.locator(`#chat [data-message-id="${nature.good}"]`).getByRole("button",{name:"Free Reroll · Nature Bond"});
  await attuned.waitFor();
  assert.equal(await page.locator(`#chat [data-message-id="${nature.bad}"]`).getByRole("button",{name:"Free Reroll · Nature Bond"}).count(),0);
  await attuned.evaluate(button=>button.click());
  await page.waitForFunction(id=>game.messages.get(id)?.flags["swade-allods"]?.freeSettingReroll?.startsWith("nature-bond-"),nature.good);
  assert.equal(await page.locator(`#chat [data-message-id="${nature.good}"]`).getByRole("button",{name:"Free Reroll · Nature Bond"}).count(),0);
  const beast = await page.evaluate(async()=>{
    const qa = allodsQA;
    const prompt = foundry.applications.api.DialogV2.prompt;
    const {configureNatureBond} = await import("/modules/swade-allods/scripts/setting-automation.mjs");
    const companion = await Actor.create({name:"QA Beast Companion",type:"npc",system:{wildcard:false}});
    qa.actors.push(companion);
    const bond = await qa.add(qa.boltActor,"edges","Nature Bond");
    try {
      foundry.applications.api.DialogV2.prompt = async()=>{const form = new FormData(); form.set("bond","beast-master"); return form;};
      await configureNatureBond(bond);
      foundry.applications.api.DialogV2.prompt = async()=>{const form = new FormData(); form.set("companion",companion.uuid); return form;};
      const [edge] = await qa.boltActor.createEmbeddedDocuments("Item",[{name:"Beast Master",type:"edge",system:{swid:"beast-master"}}]);
      for (let index=0;index<60 && !edge.getFlag("swade-allods","beastCompanion");index++) await new Promise(resolve=>setTimeout(resolve,50));
      return [companion.isWildcard,edge.getFlag("swade-allods","beastCompanion")===companion.uuid];
    } finally {foundry.applications.api.DialogV2.prompt=prompt;}
  });
  assert.deepEqual(beast,[true,true]);
  console.log("PASS Nature Bond choices, limited rerolls, Wild Card companions and casting advancement");

  const revised = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    const api = game.modules.get(ID).api;
    const getMods = name=>game.modules.get(POWERS).api.getModifiers(qa.document("powers",name));
    const ethereal = getMods("Conjure Item").find(mod=>mod.id==="scale").options.find(option=>option.id==="ethereal-5");
    const extraTargets = getMods("The Evil Eye").find(mod=>mod.id==="multiple-targets").options.find(option=>option.id==="6");
    const hands = getMods("Healing").find(mod=>mod.id==="steady-hands").options.map(option=>option.cost);
    const {readAutomation} = await import("/modules/swade-better-templates/scripts/data.mjs");
    const {resolveCastOptions} = await import("/modules/swade-better-templates/scripts/variants.mjs");
    const {quakeDamageFormula} = await import("/modules/swade-allods/scripts/actions.mjs");
    const tremor = readAutomation(qa.document("powers","Tremor"));
    const strong = resolveCastOptions(tremor,{baseShape:"medium",modifiers:["strong"],modifierOptions:{strong:"2"}})
      .automation.behaviors.find(behavior=>behavior.type==="rollTrait");
    const quake = [false,true].flatMap(strong=>[0,1].map(raises=>quakeDamageFormula({raises,modifierOptions:{quake:"2",...(strong && {strong:"2"})}})));
    const force = await qa.add(qa.medic,"powers","Force Field");
    const arcane = "Intuitive Biokinesis";
    await force.update({"system.arcane":arcane,"system.actions.trait":"Intuitive Shaping (Vigour)"});
    const {prepareEffect} = await import("/modules/swade-better-powers/scripts/effect-sources.mjs");
    const field = qa.document("effects","Force Field");
    await qa.medic.createEmbeddedDocuments("ActiveEffect",[prepareEffect(field.effects.contents[0].toObject(),{
      item:force,reference:field.uuid,start:CONFIG.ActiveEffect.documentClass.getEffectStart()})]);
    const prompt = foundry.applications.api.DialogV2.prompt;
    const remains = ()=>qa.medic.effects.some(effect=>effect.origin===force.uuid && effect.getFlag(ID,"family")==="force-field");
    const before = qa.medic.system.powerPoints[arcane].value;
    let after, active, empty;
    try {
      foundry.applications.api.DialogV2.prompt = async ()=>new Map([["cost","2"]]);
      await api.manageForceField(force);
      after = qa.medic.system.powerPoints[arcane].value;
      active = remains();
      foundry.applications.api.DialogV2.prompt = async ()=>new Map([["cost",String(after)]]);
      await api.manageForceField(force);
      empty = !remains() && qa.medic.system.powerPoints[arcane].value===0;
    } finally {
      foundry.applications.api.DialogV2.prompt = prompt;
      await qa.medic.update({[`system.powerPoints.${arcane}.value`]:before});
    }
    const effects = game.modules.get("swade-better-effects").api;
    await effects.applyEffectTemplate(qa.document("effects","Mind Riding: Shock"),qa.patient);
    const recoveryRoll = await qa.patient.rollAttribute("spirit",{flavour:game.i18n.localize("SWADE.EffectCallbacks.Shaken.Flavor")});
    const shock = qa.patient.effects.find(effect=>effect.getFlag(ID,"family")==="mind-riding-shock");
    await shock.delete();
    const [amulet] = await qa.medic.createEmbeddedDocuments("Item",[{...qa.document("gear","Amulet of Natural Armour (Minor)").toObject(),
      system:{...qa.document("gear","Amulet of Natural Armour (Minor)").system.toObject(),equipStatus:3}}]);
    const soak = qa.medic.system.attributes.vigor.soakBonus;
    await amulet.delete();
    const sedative = await qa.add(qa.medic,"gear","Mindbooster");
    await api.useItemRule(sedative);
    const unshake = qa.medic.system.attributes.spirit.unShakeBonus;
    await qa.medic.effects.find(effect=>effect.getFlag(ID,"gearRule")==="mindbooster").delete();
    return {ethereal:ethereal.cost,extraTargets:extraTargets.label,hands,tremor:[strong.system.tn,strong.system.modifier],quake,
      field:[before-after,active,empty],recoveryBlocked:!recoveryRoll,soak,unshake};
  },{ID,POWERS});
  assert.deepEqual(revised,{ethereal:13,extraTargets:"3 additional targets",hands:[1,2,3],tremor:[4,-2],
    quake:["2d6","3d6","2d10","3d10"],field:[2,true,true],recoveryBlocked:true,soak:1,unshake:2});
  console.log("PASS revised casting costs, Tremor settings, Force Field spending, Mind Riding recovery gate and native recovery bonuses");

  const favoured = await page.evaluate(async ()=>{
    const qa = allodsQA;
    ui.sidebar.changeTab("chat","primary");
    ui.sidebar.expand();
    const edge = await qa.add(qa.medic,"edges","Faith's Favoured");
    qa.combat = await Combat.create({active:true});
    const [combatant] = await qa.combat.createEmbeddedDocuments("Combatant",[{actorId:qa.medic.id}]);
    await qa.combat.update({round:1,turn:0},{turnEvents:false});
    qa.faithCredit = ()=>qa.medic.effects.find(effect=>effect.getFlag("swade-allods","faithEncounter")===qa.combat.uuid);
    qa.deal = (value,joker=false,suit=1)=>combatant.update({
      initiative:value+suit/10,"system.cardValue":value,"system.suitValue":suit,"system.hasJoker":joker
    });
    await qa.deal(10);
    const number = Boolean(qa.faithCredit());
    await qa.deal(15,true);
    const joker = Boolean(qa.faithCredit());
    return {category:edge.system.category,folder:qa.document("edges",edge.name).folder.name,
      rank:edge.system.requirements[0].value,number,joker};
  });
  assert.deepEqual(favoured,{category:"Weird",folder:"Weird Edges",rank:0,number:false,joker:false});
  let rollMessage;
  for (let attempt=0;attempt<5 && !rollMessage;attempt++) {
    await page.evaluate(()=>{
      allodsQA.faithRollDone = allodsQA.medic.rollAttribute("spirit",{flavour:"QA Faith's Favoured"});
    });
    await rollWindow.last().locator("button.submit-roll").click();
    rollMessage = await page.evaluate(async ()=>{
      await allodsQA.faithRollDone;
      const qa = allodsQA;
      const message = game.messages.contents.findLast(message=>message.speaker.actor===qa.medic.id && /QA Faith's Favoured/.test(message.flavor));
      if (!message || message.isCritfail) return null;
      return {id:message.id,encounter:message.getFlag("swade-allods","faithEncounter"),combat:qa.combat.uuid,flavor:message.flavor};
    });
  }
  assert.ok(rollMessage);
  assert.equal(rollMessage.encounter,rollMessage.combat);
  const faithButton = page.locator(`#chat [data-message-id="${rollMessage.id}"] button.allods-faith-reroll`);
  await faithButton.waitFor({state:"hidden"});
  await page.evaluate(()=>allodsQA.deal(11));
  await faithButton.waitFor({timeout:6000});
  await page.evaluate(async ()=>{
    const qa = allodsQA;
    await qa.combat.update({round:2},{turnEvents:false});
    await qa.deal(12);
  });
  const creditCount = await page.evaluate(()=>allodsQA.medic.effects.filter(effect=>
    effect.getFlag("swade-allods","faithEncounter")===allodsQA.combat.uuid).length);
  assert.equal(creditCount,1);
  await page.evaluate(()=>allodsQA.faithCredit().update({disabled:true}));
  await faithButton.waitFor({state:"hidden"});
  await page.evaluate(()=>allodsQA.faithCredit().update({disabled:false}));
  await faithButton.waitFor();
  const bennies = await page.evaluate(()=>allodsQA.medic.bennies);
  await faithButton.click();
  await page.waitForFunction(flavor=>!allodsQA.faithCredit() && game.messages.contents.some(message=>
    message.flavor===flavor && message.significantRoll?.rerollMode==="free"),rollMessage.flavor);
  assert.equal(await page.evaluate(()=>allodsQA.medic.bennies),bennies);
  await faithButton.waitFor({state:"hidden"});
  await page.evaluate(()=>allodsQA.deal(12,false,2));
  await faithButton.waitFor();
  await faithButton.click();
  await page.waitForFunction(flavor=>!allodsQA.faithCredit() && game.messages.contents.filter(message=>
    message.flavor===flavor && message.significantRoll?.rerollMode==="free").length===2,rollMessage.flavor);
  await page.evaluate(()=>allodsQA.deal(13));
  await faithButton.waitFor();
  await page.evaluate(()=>allodsQA.combat.delete());
  await page.waitForFunction(()=>!allodsQA.faithCredit());
  await faithButton.waitFor({state:"hidden"});
  console.log("PASS Faith's Favoured compendium category, face cards, carryover, free spending and encounter cleanup");

  const results = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    const api = game.modules.get(ID).api;
    const effects = game.modules.get("swade-better-effects").api;
    const {bulkValue,bulkLimits} = await import("/modules/swade-grid-inventory/scripts/bulk.mjs");
    const weapon = qa.document("equipment","Manablade");
    const cuirass = qa.document("equipment","Boiled Leather Cuirass");
    const accumulator = qa.document("equipment","Manablade Accumulator");
    const {readAutomation} = await import("/modules/swade-better-templates/scripts/data.mjs");
    const templates = readAutomation(qa.document("powers","Tremor"));
    const terrain = readAutomation(qa.document("powers","Impede"));
    await api.enableBulk();
    await qa.patient.update({"system.attributes.vigor.die.sides":6});
    const old = qa.patient.system.attributes.vigor.die.sides;
    await effects.applyEffectTemplate(qa.document("effects","Mana-Sickness — Stage I"),qa.patient);
    const sick = qa.patient.system.attributes.vigor.die.sides;
    const ailment = qa.patient.effects.find(effect=>effect.getFlag(ID,"manaStage")===1);
    await ailment.delete();
    const healed = qa.patient.system.attributes.vigor.die.sides;
    const dialog = foundry.applications.api.DialogV2;
    const originals = {prompt:dialog.prompt,wait:dialog.wait,confirm:dialog.confirm,skill:qa.medic.rollSkill,attribute:qa.patient.rollAttribute};
    const forms = [];
    let options;
    dialog.prompt = async ()=>new Map(forms.shift()??[]);
    dialog.confirm = async ()=>true;
    dialog.wait = async ()=>"apply";
    qa.medic.rollSkill = async (_id,data)=>{options=data;return {total:8};};
    qa.patient.rollAttribute = async (_id,data)=>{if (data.additionalMods[0]?.value!==4) throw new Error("Natural Healing raise bonus incorrect.");return {total:4};};
    try {
      await api.heal("mundane",qa.medic,[qa.patient]);
      const firstWounds = qa.patient.system.wounds.value;
      const cooldown = qa.patient.effects.find(effect=>effect.getFlag(ID,"treatment")==="mundane");
      let blocked = false;
      try {await api.heal("mundane",qa.medic,[qa.patient]);} catch {blocked=true;}
      await cooldown.update({disabled:true});
      await qa.patient.update({"system.wounds.value":3});
      await api.heal("mundane",qa.medic,[qa.patient]);
      const reopened = qa.patient.system.wounds.value;
      const entry = Object.values(qa.medic.flags[POWERS].spellcastingEntries).find(e=>e.name==="Intuitive Biokinesis");
      const power = await qa.add(qa.medic,"powers","Accelerated Recovery");
      await power.update({"system.arcane":entry.arcane,"system.actions.trait":entry.trait});
      await api.heal("recovery",qa.medic,[qa.patient],{item:power});
      const recovery = qa.patient.effects.find(effect=>effect.getFlag(ID,"treatment")==="recovery");
      const recoveryWounds = qa.patient.system.wounds.value;
      const castCost = options.sbsPowerCost;

      const academy = Object.values(qa.medic.flags[POWERS].spellcastingEntries).find(e=>e.name==="Applied Wizardry");
      await qa.add(qa.medic,"skills","Academic Shaping");
      const healing = await qa.add(qa.medic,"powers","Healing");
      await healing.update({"system.arcane":academy.arcane,"system.actions.trait":academy.trait});
      await qa.patient.update({"system.wounds.value":2,"system.stats.size":3});
      forms.push([["intensive",1],["complicated",true]]);
      let activationCost;
      qa.medic.rollSkill = async (_id,data)=>{
        if (data.item) activationCost = data.sbsPowerCost;
        else if (data.additionalMods.some(mod=>mod.label==="Patient Wounds")) throw new Error("Complicated Operation should ignore patient wounds.");
        return {total:8};
      };
      await api.heal("healing",qa.medic,[qa.patient],{item:healing});
      const magical = qa.patient.effects.find(effect=>effect.getFlag(ID,"treatment")==="healing");
      return {wounds:firstWounds,blocked,reopened,recovery:recovery.duration.value,points:qa.medic.system.powerPoints[entry.arcane].value,
        recoveryWounds,castCost,magical:[qa.patient.system.wounds.value,activationCost,magical.duration.value,qa.medic.system.powerPoints[academy.arcane].value],
        bulk:bulkValue(weapon),carried:bulkValue(cuirass,true),
        limits:bulkLimits(qa.medic),charges:accumulator.system.charges.charges[0]?.max,shape:templates.shapes[0],
        terrain:terrain.behaviors[0].type,cone:templates.modifiers.find(option=>option.id==="cone").options[0].changes[0].value,
        sick:[old,sick,healed],grid:game.settings.get("swade-grid-inventory","bulkEnabled")};
    } finally {
      Object.assign(dialog,{prompt:originals.prompt,confirm:originals.confirm,wait:originals.wait});
      qa.medic.rollSkill=originals.skill;
      qa.patient.rollAttribute=originals.attribute;
    }
  },{ID,POWERS});
  assert.deepEqual(results,{wounds:1,blocked:true,reopened:1,recovery:2,points:2,recoveryWounds:0,castCost:3,magical:[0,7,2,8],
    bulk:0.1,carried:1,
    limits:{encumbered:5,maximum:10},charges:10,shape:"medium",sick:[6,4,6],grid:true,terrain:"difficultTerrain",cone:"cone"});
  console.log("PASS treatment cooldown, disable and reapply, recovery raise, PP, Bulk, accumulator and template");
  assert.deepEqual(errors,[]);
} catch (error) {
  if (errors.length) console.error(errors);
  throw error;
} finally {
  await page.evaluate(async ()=>{
    if (globalThis.game?.world?.id!=="templates-qa") return;
    const qa = globalThis.allodsQA;
    if (game.combats.has(qa?.combat?.id)) await qa.combat.delete();
    if (game.combats.has(qa?.powerCombat?.id)) await qa.powerCombat.delete();
    const messages = game.messages.filter(message=>/QA Faith's Favoured|QA Fetish Casting|QA Nature Bond/.test(message.flavor)).map(message=>message.id);
    if (messages.length) await ChatMessage.deleteDocuments(messages);
    for (const actor of qa?.actors ?? []) await actor.delete();
  }).catch(()=>{});
  await browser.close();
}
