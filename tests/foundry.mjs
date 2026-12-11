// Run against a disposable copy of the templates-qa SWADE world.
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? "../../swade-better-setting/node_modules/playwright");
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
const page = await browser.newPage({viewport:{width:1400,height:950}});
const ID = "swade-allods";
const POWERS = "swade-better-powers";
const expected = {rules:14,backgrounds:21,powers:62,edges:130,hindrances:51,ancestries:11,mutations:68,
  effects:89,actions:4,skills:29,macros:20,gear:183,"gear-tools":2,"equipment-tools":1,"weapon-accessories":2};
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
    if (game.modules.get(id)?.active) return false;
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
  const initial = await page.evaluate(async ({ID,POWERS})=>{
    const qa = allodsQA;
    qa.document = (type,name)=>qa.docs[type].find(doc=>doc.name===name);
    qa.add = async (actor,type,name)=>(await actor.createEmbeddedDocuments("Item",[qa.document(type,name).toObject()]))[0];
    qa.medic = await Actor.create({name:"Allods QA Medic",type:"character"});
    qa.patient = await Actor.create({name:"Allods QA Patient",type:"character",system:{wounds:{value:3}}});
    qa.actors = [qa.medic,qa.patient];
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
    const messages = game.messages.filter(message=>/QA Faith's Favoured|QA Fetish Casting/.test(message.flavor)).map(message=>message.id);
    if (messages.length) await ChatMessage.deleteDocuments(messages);
    for (const actor of qa?.actors ?? []) await actor.delete();
  }).catch(()=>{});
  await browser.close();
}
