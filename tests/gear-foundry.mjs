// Run against the disposable templates-qa Foundry world.
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? "../../swade-better-setting/node_modules/playwright");
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
  args:["--enable-unsafe-swiftshader"]});
const page = await browser.newPage({viewport:{width:1450,height:950}});
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror",error=>{
  if (!error.stack.includes("RenderFlags.set") || !error.stack.includes("SwadeToken._drawEffects")) errors.push(error.stack);
});
page.on("console",message=>{
  if (message.type()==="error" && /swade-allods/.test(message.text())) errors.push(message.text());
});
page.on("response", response=>{
  if (response.status()>=400 && /\/modules\/swade-.*\.(?:mjs|js)$/.test(response.url())) errors.push(`${response.status()} ${response.url()}`);
});
try {
  await page.goto(process.env.FOUNDRY_QA_URL ?? "http://localhost:30032");
  await page.locator('select[name="userId"]').selectOption({label:"Gamemaster"});
  await page.getByRole("button",{name:"Join Game Session",exact:true}).click();
  await page.waitForFunction(()=>globalThis.game?.ready && game.world.id==="templates-qa");
  const reload = await page.evaluate(async()=>{
    const needsCanvas = game.settings.get("core","noCanvas");
    const targeted = game.modules.get("swade-targeted-damage")?.active;
    const needsHud = !game.modules.get("swade-hud")?.active;
    const needsCombat = !game.modules.get("swade-better-combat")?.active;
    if (needsCanvas) await game.settings.set("core","noCanvas",false);
    if (targeted || needsHud || needsCombat) await game.settings.set("core","moduleConfiguration",{
      ...game.settings.get("core","moduleConfiguration"),"swade-targeted-damage":false,"swade-hud":true,"swade-better-combat":true
    });
    return needsCanvas || targeted || needsHud || needsCombat;
  });
  if (reload) {
    await page.reload();
    await page.waitForFunction(()=>globalThis.game?.ready);
  }
  const configured = await page.evaluate(async()=>{
    const qa = globalThis.gearQA = {time:game.time.worldTime};
    const pack = game.packs.get("swade-allods.gear");
    const source = async name=>(await pack.getDocuments({name})).find(item=>item.name===name).toObject();
    qa.actor = await Actor.create({name:"QA Gear User",type:"character"});
    const gear = await Promise.all(["Personal Mana Shield Generator","Personal Mana Field Generator","Rapid-onset mana potion","Rebreather",
      "Combat mana potion","Glowsticks","Cargo loader","Goggles of Night","Belt of Physical Perfection (Major)","Ring of the Skillful","Spec Ops Visor"]
      .map(source));
    gear[0].system.equipStatus = 3;
    const owned = await qa.actor.createEmbeddedDocuments("Item",gear);
    [qa.shield,qa.field,qa.potion,qa.mask,qa.combatPotion,qa.glowsticks,qa.loader,qa.goggles,qa.belt,qa.ring,qa.visor] = gear.map(data=>owned.find(item=>item.name===data.name));
    qa.scene = await Scene.create({name:"QA Gear Scene",width:1200,height:800,grid:{size:100,distance:1,units:"in"}});
    [qa.token] = await qa.scene.createEmbeddedDocuments("Token",[{name:qa.actor.name,actorId:qa.actor.id,actorLink:true,x:300,y:300,
      sight:{enabled:true,visionMode:"basic",range:0}}]);
    await qa.scene.activate();
    const legacy = await source("Ring of Counterspells");
    return [pack.index.size,qa.shield.system.price,qa.shield.getFlag("swade-grid-inventory","item.bulk.value"),
      qa.field.getFlag("swade-grid-inventory","item.bulk.value"),legacy.system.price];
  });
  assert.deepEqual(configured,[185,40000,"L","3",8300]);
  await page.waitForFunction(()=>canvas.ready && canvas.scene?.id===gearQA.scene.id);
  await page.evaluate(async()=>{
    const qa = gearQA;
    qa.token.object.control();
    qa.hud = game.modules.get("swade-hud").api;
    qa.hud.render();
    qa.hud.activeSidebar = "items";
    qa.hud.renderSidebar();
    qa.close = item=>foundry.applications.instances.get(`allods-gear-${item.uuid.replaceAll(".","-")}`).close();
    const {equip,store} = await import("/modules/swade-grid-inventory/scripts/actions.mjs");
    qa.wear = (item,on=true)=>item===qa.loader || item===qa.goggles || item===qa.visor
      ? on ? equip(qa.actor,item.id,item===qa.loader?"backpack":"mask") : store(qa.actor,item)
      : item.update({"system.equipStatus":on?3:1});
    await qa.wear(qa.loader);
    await qa.wear(qa.goggles);
  });
  const loaderButton = page.getByRole("button",{name:"Open Gear Controls for Cargo loader",exact:true});
  await loaderButton.waitFor();
  assert.equal(await loaderButton.locator(".fa-play").count(),1);
  assert.equal(await page.getByRole("button",{name:"Open Gear Controls for Goggles of Night",exact:true}).count(),0);
  await loaderButton.focus();
  await loaderButton.press("Enter");
  const loaderPanel = page.locator(".allods-gear-console").filter({has:page.getByRole("heading",{name:"Cargo loader",exact:true})});
  await loaderPanel.getByRole("button",{name:"Start operation"}).click();
  await page.waitForFunction(()=>gearQA.actor.items.filter(item=>item.getFlag("swade-allods","cargoPincer")).length===2);
  const operating = await page.evaluate(async()=>{
    const qa = gearQA;
    qa.pincers = ()=>qa.actor.items.filter(item=>item.getFlag("swade-allods","cargoPincer"));
    qa.operation = ()=>qa.loader.effects.find(effect=>effect.getFlag("swade-better-combat","gearToggleEffect")?.source===qa.loader.uuid);
    qa.hud.activeSidebar = "actions";
    qa.hud.renderSidebar();
    return {strength:[qa.actor.system.attributes.strength.die.sides,qa.actor.system.attributes.strength.die.modifier],
      pace:qa.actor.system.pace.ground,expectedPace:qa.actor.system.encumbered?1:2,
      paceOverride:Number(qa.operation().system.changes.find(change=>change.key==="system.pace.ground").value),
      pincers:qa.pincers().map(item=>[item.system.damage,item.system.actions.trait,item.system.actions.traitMod,
        item.getFlag("swade-grid-inventory","naturalWeapon"),item.system.weight])};
  });
  assert.deepEqual(operating,{strength:[12,6],pace:operating.expectedPace,expectedPace:operating.expectedPace,paceOverride:2,
    pincers:Array.from({length:2},()=>["@str+d6","Fighting","-2",true,0])});
  for (const side of ["Left","Right"]) assert.equal(await page.locator("#swade-hud-sidebar").getByText(`Cargo Loader · ${side} Pincer`,{exact:true}).count(),1);
  await page.evaluate(()=>gearQA.operation().update({disabled:true}));
  await page.waitForFunction(()=>!gearQA.pincers().length && gearQA.actor.system.attributes.strength.die.modifier===0);
  await loaderPanel.getByRole("button",{name:"Restore operation"}).click();
  await page.waitForFunction(()=>gearQA.pincers().length===2);
  await loaderPanel.getByRole("button",{name:"Stop operation"}).click();
  await page.waitForFunction(()=>!gearQA.operation() && !gearQA.pincers().length);
  await loaderPanel.getByRole("button",{name:"Start operation"}).click();
  await page.waitForFunction(()=>gearQA.pincers().length===2);
  await page.evaluate(()=>gearQA.wear(gearQA.loader,false));
  await page.waitForFunction(()=>!gearQA.operation() && !gearQA.pincers().length);
  await page.evaluate(()=>gearQA.close(gearQA.loader));
  console.log("PASS HUD Gear Controls and two reversible Cargo Loader attacks");

  assert.deepEqual(await page.evaluate(()=>[gearQA.token.sight.visionMode,gearQA.token.sight.range]),["darkvision",10]);
  await page.evaluate(()=>gearQA.goggles.effects.contents[0].update({disabled:true}));
  await page.waitForFunction(()=>gearQA.token.sight.visionMode==="basic");
  await page.evaluate(()=>gearQA.goggles.effects.contents[0].update({disabled:false}));
  await page.waitForFunction(()=>gearQA.token.sight.visionMode==="darkvision" && gearQA.token.sight.range===10);
  await page.evaluate(()=>gearQA.wear(gearQA.goggles,false));
  await page.waitForFunction(()=>gearQA.token.sight.visionMode==="basic");
  console.log("PASS Goggles of Night project Darkvision to the equipped token at range 10");

  await page.evaluate(async()=>{
    const qa = gearQA;
    await qa.wear(qa.visor);
    qa.hud.activeSidebar = "items";
    qa.hud.renderSidebar();
  });
  assert.equal(await page.evaluate(()=>gearQA.token.sight.visionMode),"basic");
  const toggleVisor = page.getByRole("button",{name:"Toggle: Spec Ops Visor",exact:true});
  await toggleVisor.click();
  await page.waitForFunction(()=>gearQA.token.sight.visionMode==="darkvision" &&
    game.modules.get("swade-better-effects").api.getFlags(gearQA.actor).includes("allods-visor"));
  await toggleVisor.click();
  await page.waitForFunction(()=>gearQA.token.sight.visionMode==="basic" &&
    !game.modules.get("swade-better-effects").api.getFlags(gearQA.actor).includes("allods-visor"));
  console.log("PASS Better Combat Toggle applies and withdraws the visor’s Sense and scan flags");

  await page.evaluate(async()=>{
    const qa = gearQA;
    await qa.actor.update({"system.attributes.strength.die.sides":12});
    const skills = await qa.actor.createEmbeddedDocuments("Item",[{name:"QA Athletics",type:"skill",system:{swid:"athletics"}},
      {name:"Fighting",type:"skill",system:{swid:"fighting"}}]);
    qa.athletics = skills.find(item=>item.name==="QA Athletics");
    await game.modules.get("swade-allods").api.openGearControls(qa.belt);
  });
  await page.getByRole("button",{name:"Choose trait",exact:true}).click();
  await page.locator('input[name="attribute"][value="agility"]').check();
  await page.locator('input[name="attribute"][value="strength"]').check();
  await page.getByRole("button",{name:"Save gear configuration",exact:true}).click();
  await page.waitForFunction(()=>gearQA.belt.effects.size===1);
  assert.deepEqual(await page.evaluate(async()=>{
    const qa = gearQA;
    const dice = ()=>[qa.actor.system.attributes.agility.die.sides,qa.actor.system.attributes.strength.die.modifier];
    const before = dice();
    await qa.wear(qa.belt);
    const equipped = dice();
    await qa.wear(qa.belt,false);
    return [before,equipped,dice()];
  }),[[4,0],[8,2],[4,0]]);
  await page.evaluate(async()=>{
    const api = game.modules.get("swade-allods").api;
    await gearQA.close(gearQA.belt);
    await api.openGearControls(gearQA.ring);
  });
  await page.getByRole("button",{name:"Choose trait",exact:true}).click();
  assert.equal(await page.locator('select[name="skill"] option').getByText("Fighting",{exact:true}).count(),0);
  await page.locator('select[name="skill"]').selectOption({label:"QA Athletics"});
  await page.getByRole("button",{name:"Save gear configuration",exact:true}).click();
  await page.waitForFunction(()=>gearQA.ring.effects.size===1);
  await page.evaluate(async()=>{
    const qa = gearQA;
    qa.skillBonus = ()=>qa.athletics.system.effects.find(effect=>effect.effectID===qa.ring.effects.contents[0].id)?.value ?? 0;
    await qa.wear(qa.ring);
  });
  await page.waitForFunction(()=>gearQA.skillBonus()===1);
  await page.evaluate(()=>gearQA.wear(gearQA.ring,false));
  await page.waitForFunction(()=>gearQA.skillBonus()===0);
  await page.evaluate(()=>gearQA.close(gearQA.ring));
  console.log("PASS chosen gear traits apply while equipped and withdraw on unequip");
  assert.deepEqual(await page.evaluate(async()=>{
    const qa = gearQA;
    const api = game.modules.get("swade-better-effects").api;
    const pack = game.packs.get("swade-allods.gear");
    const names = ["Periapt of Health","Slippers of Spider Climbing"];
    const data = await Promise.all(names.map(async name=>(await pack.getDocuments({name}))[0].toObject()));
    const gear = await qa.actor.createEmbeddedDocuments("Item",data);
    for (const item of gear) await qa.wear(item);
    const tagged = api.collectRules(qa.actor).filter(rule=>names.includes(rule.label));
    const matches = flags=>tagged.filter(rule=>api.testPredicate(rule.predicate,{roll:flags,hasRoll:true})).map(rule=>rule.label);
    const applicable = [matches(["disease"]),matches(["spider-climbing"]),matches(["ordinary"])];
    for (const item of gear) await qa.wear(item,false);
    return [...applicable,api.collectRules(qa.actor).filter(rule=>names.includes(rule.label)).length];
  }),[["Periapt of Health"],["Slippers of Spider Climbing"],[],0]);
  console.log("PASS disease immunity and spider-climbing bonus match only tagged rolls while worn");
  await page.evaluate(async()=>{
    const qa = gearQA;
    await qa.shield.sheet.render({force:true});
    const nativeMenu = Array.from(qa.shield.sheet._headerControlButtons());
    if (!nativeMenu.some(control=>control.action==="allodsGearControls")) throw new Error("Gear Controls is missing from the item sheet.");
    qa.defense = qa.actor.system.stats.toughness.value;
  });
  await page.getByRole("button",{name:"Open Gear Controls",exact:true}).click();
  const consoleWindow = page.locator(".allods-gear-console");
  const shield = consoleWindow.filter({has:page.getByRole("heading",{name:"Personal Mana Shield",exact:true})});
  const shieldWidget = page.locator('.allods-mana-widget[data-device="shield"]');
  await page.evaluate(()=>gearQA.shield.sheet.close());
  assert.equal(await shieldWidget.count(),0);
  await shield.getByRole("button",{name:"Power on",exact:true}).click();
  await shield.getByText("Online",{exact:true}).waitFor();
  await shieldWidget.getByText("8 / 8",{exact:true}).waitFor();
  const originalPosition = await shieldWidget.boundingBox();
  const grip = await shieldWidget.locator(".allods-mana-grip").boundingBox();
  await page.mouse.move(grip.x+14,grip.y+12);
  await page.mouse.down();
  await page.mouse.move(grip.x-271,grip.y+142,{steps:8});
  await page.mouse.up();
  const draggedPosition = await shieldWidget.boundingBox();
  assert.equal(draggedPosition.x,originalPosition.x-285);
  assert.equal(draggedPosition.y,originalPosition.y+130);
  await page.evaluate(()=>canvas.pan({scale:canvas.stage.scale.x*1.1}));
  assert.deepEqual(await shieldWidget.boundingBox(),draggedPosition);
  await shield.getByRole("button",{name:"Power off",exact:true}).click();
  await shieldWidget.waitFor({state:"detached"});
  await shield.getByRole("button",{name:"Power on",exact:true}).click();
  await shieldWidget.waitFor();
  assert.deepEqual(await shieldWidget.boundingBox(),draggedPosition);
  await page.evaluate(async()=>{
    const qa = gearQA;
    qa.protection = qa.actor.effects.find(effect=>effect.getFlag("swade-allods","shieldGenerator")===qa.shield.uuid);
    await qa.protection.update({disabled:true});
  });
  await shieldWidget.waitFor({state:"detached"});
  await page.evaluate(()=>gearQA.protection.update({disabled:false}));
  await shieldWidget.waitFor();
  await shield.locator('header [data-action="close"]').click();
  await shield.waitFor({state:"detached"});
  if (process.env.GEAR_HUD_SCREENSHOT) await shieldWidget.screenshot({path:process.env.GEAR_HUD_SCREENSHOT});
  await shieldWidget.getByRole("button",{name:"Open Gear Controls for Personal Mana Shield Generator"}).click();
  await shield.getByText("Online",{exact:true}).waitFor();
  if (process.env.GEAR_SHIELD_SCREENSHOT) await shield.screenshot({path:process.env.GEAR_SHIELD_SCREENSHOT});
  assert.deepEqual(await page.evaluate(()=>[gearQA.actor.system.stats.toughness.value-gearQA.defense,
    gearQA.actor.system.stats.toughness.armor,gearQA.shield.getFlag("swade-allods","gearState.integrity")]),[3,3,8]);
  const result = await page.evaluate(async()=>{
    const qa = gearQA;
    const {openDamageRequest} = await import("/modules/swade-better-effects/scripts/damage.mjs");
    qa.damage = async damage=>{
      const roll = new CONFIG.Dice.DamageRoll(String(damage));
      roll.ap = 2; roll.setRollType("damage");
      const message = await (await roll.evaluate()).toMessage({flavor:"QA Gear Damage"});
      await openDamageRequest({messageUuid:message.uuid,tokenUuid:qa.token.uuid});
    };
    await qa.damage(qa.defense+1+4);
    return qa.shield.getFlag("swade-allods","gearState.integrity");
  });
  assert.equal(result,8,"damage preview leaves the shield alone");
  const resolve = page.locator(".sbe-app").filter({has:page.locator('button[data-action="take"]')});
  await resolve.locator('button[data-action="freeSoak"]').click();
  const soak = page.locator("form.swade.roll-dialog").last();
  await soak.waitFor();
  await page.waitForFunction(()=>gearQA.shield.getFlag("swade-allods","gearState.integrity")===4);
  await shieldWidget.getByText("4 / 8",{exact:true}).waitFor();
  assert.equal(await shieldWidget.getByRole("meter").getAttribute("aria-valuenow"),"4");
  await soak.locator('[data-action="close"]').click();
  await soak.waitFor({state:"detached"});
  await page.waitForFunction(()=>Array.from(foundry.applications.instances.values()).some(app=>
    app.element?.matches(".sbe-app") && app.element.querySelector('button[data-action="take"]') && app.applying===false));
  await resolve.locator('button[data-action="take"]').click();
  await resolve.waitFor({state:"hidden"});
  assert.equal(await page.evaluate(()=>gearQA.shield.getFlag("swade-allods","gearState.integrity")),4);
  await page.evaluate(()=>gearQA.damage(gearQA.defense+1+4));
  await resolve.locator('button[data-action="take"]').click();
  await page.waitForFunction(()=>gearQA.shield.getFlag("swade-allods","gearState").burnt);
  await shield.getByText("Burned out",{exact:true}).waitFor();
  await shieldWidget.waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>gearQA.actor.system.stats.toughness.value),await page.evaluate(()=>gearQA.defense));
  await shield.getByRole("button",{name:"Refill mana",exact:true}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Refill mana",exact:true}).last().click();
  assert.equal(await page.evaluate(()=>gearQA.shield.getFlag("swade-allods","gearState.burnt")),true);
  await shield.getByRole("button",{name:"Record repair",exact:true}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Record repair",exact:true}).last().click();
  await page.waitForFunction(()=>gearQA.shield.getFlag("swade-allods","gearState.burnt")===false);
  console.log("PASS gear pack, item controls, worn Armour, AP-adjusted integrity, burnout and service");
  await shield.locator('header [data-action="close"]').click();

  await page.evaluate(async()=>{
    const app = await game.modules.get("swade-allods").api.openGearControls(gearQA.field);
    app.setPosition({left:15,top:95});
  });
  const field = consoleWindow.filter({has:page.getByRole("heading",{name:"Personal Mana Field",exact:true})});
  const fieldWidget = page.locator('.allods-mana-widget[data-device="field"]');
  await field.getByRole("button",{name:"Power on",exact:true}).click();
  await field.getByText("Field online",{exact:true}).waitFor();
  await fieldWidget.getByText("1h",{exact:true}).waitFor();
  if (process.env.GEAR_FIELD_SCREENSHOT) await field.screenshot({path:process.env.GEAR_FIELD_SCREENSHOT});
  await field.getByRole("button",{name:"Place field marker",exact:true}).click();
  await page.waitForFunction(()=>canvas.regions.preview.children.length>0);
  await page.mouse.move(820,510);
  await page.waitForFunction(()=>document.elementFromPoint(820,510)?.id==="board");
  await page.mouse.click(820,510);
  await page.waitForFunction(()=>!!gearQA.field.getFlag("swade-allods","gearState.regionUuid"));
  await field.getByLabel("Incoming damage").fill("20");
  await field.getByRole("button",{name:"Resolve attack",exact:true}).click();
  await page.waitForFunction(()=>game.messages.contents.some(message=>message.content.includes("blocked 20") && message.content.includes("<strong>0</strong>")));
  await page.evaluate(()=>game.time.advance(600));
  await fieldWidget.getByText("50m",{exact:true}).waitFor();
  await field.getByLabel("Incoming damage").fill("25");
  await field.getByRole("button",{name:"Resolve attack",exact:true}).click();
  await field.getByText("Field collapsed",{exact:true}).waitFor();
  await fieldWidget.waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>gearQA.field.getFlag("swade-allods","gearState.remaining")),1500);
  await page.waitForFunction(()=>gearQA.scene.regions.size===0);
  await field.getByRole("button",{name:"Begin five-hour recharge",exact:true}).click();
  await field.getByText("Recharging",{exact:true}).waitFor();
  await page.evaluate(()=>game.time.advance(18000));
  await page.waitForFunction(()=>gearQA.field.getFlag("swade-allods","gearState.remaining")===3600);
  const restarted = await page.evaluate(async()=>{
    const qa = gearQA;
    const {useField} = await import("/modules/swade-allods/scripts/mana-field.mjs");
    const old = qa.actor.rollSkill;
    try {
      qa.actor.rollSkill = async()=>({total:3});
      await useField(qa.field,"on");
      const failed = qa.field.getFlag("swade-allods","gearState.breached");
      qa.actor.rollSkill = async()=>({total:4});
      await useField(qa.field,"on");
      return [failed,qa.field.getFlag("swade-allods","gearState.breached")];
    } finally {qa.actor.rollSkill = old;}
  });
  assert.deepEqual(restarted,[true,false]);
  console.log("PASS field marker, attack threshold, half power, five-hour recharge and Engineering gate");
  console.log("PASS active HUD widgets, drag, pan independence, saved position, Gear Controls and live meters");

  const supplies = await page.evaluate(async()=>{
    const qa = gearQA;
    const {useGearAction} = await import("/modules/swade-allods/scripts/gear-actions.mjs");
    await qa.actor.update({"system.powerPoints.general":{value:8,max:10}});
    await useGearAction(qa.potion,"potion");
    await useGearAction(qa.mask,"air");
    await game.time.advance(3600);
    await useGearAction(qa.mask,"air");
    return [qa.actor.system.powerPoints.general.value,qa.potion.system.quantity,qa.mask.getFlag("swade-allods","gearState.remaining")];
  });
  assert.deepEqual(supplies,[10,0,39600]);
  console.log("PASS potion charge, PP cap and rebreather clock");

  const canisters = await page.evaluate(async()=>{
    const qa = gearQA;
    const staff = (await game.packs.get("swade-allods.gear").getDocuments({name:"Staff of Power"})).find(item=>item.name==="Staff of Power");
    const flag = staff.getFlag("swade-better-usables","sharedPool");
    const costs = Object.values(staff.getFlag("swade-better-usables","useConfig")).map(use=>use.cost);
    const [region] = await qa.scene.createEmbeddedDocuments("Region",[{
      name:"QA Glowstick",levels:[canvas.level.id],shapes:[{type:"circle",x:100,y:100,radius:200}],
      flags:{swade:{preset:"mbt",origin:qa.glowsticks.uuid}}
    }]);
    qa.glowRegion = region;
    return [flag.value,flag.max,flag.rechargeAmount,costs.length,Math.max(...costs)];
  });
  assert.deepEqual(canisters,[10,10,"1",10,3]);
  await page.waitForFunction(()=>gearQA.scene.lights.size===1);
  assert.deepEqual(await page.evaluate(()=>{
    const light = gearQA.scene.lights.contents[0];
    return [light.config.bright,light.config.dim,light.getFlag("swade-allods","lightRegion")===gearQA.glowRegion.id];
  }),[0,2,true]);
  await page.evaluate(()=>game.time.advance(21600));
  await page.waitForFunction(()=>!gearQA.scene.regions.has(gearQA.glowRegion.id) && gearQA.scene.lights.size===0);
  console.log("PASS shared staff charges and world-time light expiry");

  await page.evaluate(async()=>{
    const qa = gearQA;
    qa.neutral = await Actor.create({name:"QA Gear Observer",type:"npc"});
    qa.combat = await Combat.create({active:true,scene:qa.scene.id});
    await qa.combat.createEmbeddedDocuments("Combatant",[
      {actorId:qa.actor.id,tokenId:qa.token.id,sceneId:qa.scene.id,initiative:12},
      {actorId:qa.neutral.id,initiative:4}
    ]);
    await qa.actor.update({"system.powerPoints.general":{value:0,max:10}});
    await qa.combat.update({round:1,turn:0},{turnEvents:false});
    const baseline = new Set(game.messages.keys());
    qa.potionMessages = ()=>game.messages.filter(message=>!baseline.has(message.id) && message.speaker.actor===qa.actor.id);
    qa.potionUses = qa.combatPotion.system.charges.default.value;
    const template = await foundry.utils.fromUuid("Compendium.swade-allods.effects.Item.8ef67f60bc6c5ad7");
    await game.modules.get("swade-better-effects").api.applyEffectTemplate(template,qa.actor);
  });
  await page.waitForFunction(()=>gearQA.potionMessages().some(message=>message.content.includes("1d4 Power Points")));
  await page.evaluate(()=>gearQA.combat.update({round:2,turn:0}));
  await page.waitForFunction(()=>gearQA.potionMessages().some(message=>message.content.includes("1d4 − 1 Power Points")));
  const potion = await page.evaluate(()=>{
    const qa = gearQA;
    return {points:qa.actor.system.powerPoints.general.value,uses:qa.combatPotion.system.charges.default.value,
      initialUses:qa.potionUses,controls:game.modules.get("swade-allods").api.hasGearControls(qa.combatPotion),
      messages:qa.potionMessages().filter(message=>message.content.includes("Power Points")).length};
  });
  assert.deepEqual(potion,{points:0,uses:potion.initialUses,initialUses:potion.initialUses,controls:false,messages:2});
  console.log("PASS applying the Combat Mana Potion effect posts two reminders without spending a charge or changing Power Points");
  assert.deepEqual(errors,[]);
} catch (error) {
  if (errors.length) console.error(errors);
  throw error;
} finally {
  await page.evaluate(async()=>{
    if (globalThis.game?.world?.id!=="templates-qa") return;
    const qa = globalThis.gearQA;
    if (!qa) return;
    await qa.combat?.delete();
    await qa.neutral?.delete();
    await qa.scene?.delete();
    await qa.actor?.delete();
    await game.time.advance(qa.time-game.time.worldTime);
  }).catch(()=>{});
  await browser.close();
}
