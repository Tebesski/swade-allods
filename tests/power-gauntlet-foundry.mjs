// Run against the disposable templates-qa Foundry world.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? "../../swade-better-setting/node_modules/playwright");
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
  args:["--enable-unsafe-swiftshader"]});
const page = await browser.newPage({viewport:{width:1450,height:950}});
page.setDefaultTimeout(12000);
page.on("pageerror",error=>console.error(error.message));
const assets = ["power-gauntlet","empty-mana-battery","charged-mana-battery","single-charge-via-charger"]
  .map(name=>readFileSync(new URL(`../imports/power-gauntlet/${name}.json`,import.meta.url),"utf8"));
const macros = ["mana-batteries-macro","amplification-macro"]
  .map(name=>readFileSync(new URL(`../imports/power-gauntlet/${name}.json`,import.meta.url),"utf8"));

try {
  await page.goto(process.env.FOUNDRY_QA_URL ?? "http://localhost:30032");
  await page.locator('select[name="userId"]').selectOption({label:"Gamemaster"});
  await page.getByRole("button",{name:"Join Game Session",exact:true}).click();
  await page.waitForFunction(()=>globalThis.game?.ready && game.world.id==="templates-qa");
  const reload = await page.evaluate(async()=>{
    if (!game.settings.get("core","noCanvas")) return false;
    await game.settings.set("core","noCanvas",false);
    return true;
  });
  if (reload) await page.reload();
  await page.waitForFunction(()=>globalThis.game?.ready && game.modules.get("swade-better-combat")?.api);
  await page.locator('#sidebar-tabs [data-tab="chat"]').click();
  const imported = await page.evaluate(async sources=>{
    const qa = globalThis.gauntletQA = {};
    qa.worldItems = [];
    for (const source of sources) {
      const template = JSON.parse(source);
      const worldItem = await Item.create({type:template.type,name:"QA Import"});
      qa.worldItems.push(await worldItem.importFromJSON(source));
    }
    qa.actor = await Actor.create({name:"QA Gauntlet wielder",type:"character"});
    qa.target = await Actor.create({name:"QA Gauntlet target",type:"npc",system:{wildcard:false,attributes:{vigor:{die:{sides:4}}}}});
    const snapshots = qa.worldItems.map(item=>item.toObject());
    const items = await qa.actor.createEmbeddedDocuments("Item",[...snapshots,
      {name:"Fighting",type:"skill",system:{swid:"fighting",attribute:"agility",die:{sides:8}}}]);
    [qa.item,qa.cell1,qa.cell2,qa.credit,qa.skill] = ["power-gauntlet","empty-mana-battery","charged-mana-battery","single-charge-via-charger","fighting"]
      .map(key=>items.find(item=>item.system.swid===key));
    qa.scene = await Scene.create({name:"QA Power Gauntlet",width:1600,height:1200,grid:{size:100,distance:1,units:"in"}});
    [qa.sourceToken,qa.targetToken] = await qa.scene.createEmbeddedDocuments("Token",[
      {name:qa.actor.name,actorId:qa.actor.id,actorLink:true,x:300,y:300},
      {name:qa.target.name,actorId:qa.target.id,actorLink:true,x:400,y:300}]);
    qa.charge = item=>item.system.charges.charges[0].value;
    await qa.scene.activate();
    return qa.worldItems.map(item=>[item.type,item.system.price]);
  },assets);
  assert.deepEqual(imported,[["weapon",40000],["gear",420],["gear",2000],["gear",170]]);
  await page.waitForFunction(()=>canvas.ready && canvas.scene?.id===gauntletQA.scene.id);
  await page.evaluate(async()=>{
    const qa = gauntletQA;
    qa.sourceToken.object.control();
    qa.targetToken.object.setTarget(true);
  });
  await page.evaluate(async sources=>{
    const qa = gauntletQA;
    qa.macros = [];
    for (const source of sources) {
      const macro = await Macro.create({name:"QA Gauntlet macro",type:"script"});
      qa.macros.push(await macro.importFromJSON(source));
    }
    qa.pool = ()=>game.modules.get("swade-better-combat").api.loadedChargeInfo(qa.item).rounds;
  },macros);
  const openBays = ()=>page.evaluate(()=>{gauntletQA.service = gauntletQA.macros[0].execute({item:gauntletQA.item});});
  const service = page.locator(".application").filter({has:page.locator('select[name="bay"]')});
  const cellIds = await page.evaluate(()=>[gauntletQA.cell1.id,gauntletQA.cell2.id]);
  for (const [index,id] of cellIds.entries()) {
    await openBays();
    await service.locator('[name="bay"]').selectOption(String(index));
    await service.locator('[name="battery"]').selectOption(id);
    await service.getByRole("button",{name:"Change bay · 1 action"}).click();
    await page.evaluate(()=>gauntletQA.service);
    await page.waitForFunction(([i,key])=>gauntletQA.item.getFlag("swade-better-combat","equipment.pack")?.cells[i]?.id===key,[index,id]);
  }
  await openBays();
  await service.getByRole("button",{name:"Redeem 1 charger credit"}).click();
  await page.evaluate(()=>gauntletQA.service);
  await page.waitForFunction(()=>gauntletQA.charge(gauntletQA.cell1)===1 && gauntletQA.credit.system.quantity===0);
  await page.evaluate(()=>gauntletQA.macros[1].execute({item:gauntletQA.item}));
  await page.waitForFunction(()=>gauntletQA.actor.effects.some(effect=>effect.getFlag("swade-allods","gauntletAmplification")));
  assert.equal(await page.evaluate(()=>gauntletQA.pool()),8);
  const roll = page.locator(".roll-dialog");
  const submitRoll = roll.locator(".submit-roll:not([name=extra])").last();
  const beginAttack = (action,value)=>page.evaluate(([action,value])=>{
    const qa = gauntletQA;
    CONFIG.Dice.randomUniform = ()=>.5;
    qa.pending = game.swade.itemChatCardHelper.handleAdditionalActions(qa.item,qa.actor,action,{mods:[{label:"QA",value}]});
  },[action,value]);
  await beginAttack("stun",0);
  await roll.waitFor();
  await page.evaluate(()=>[...foundry.applications.instances.values()].find(app=>app instanceof game.swade.RollDialog).close());
  assert.equal(await page.evaluate(async()=>{await gauntletQA.pending; return gauntletQA.pool();}),8);
  await beginAttack("combined",10);
  await submitRoll.click();
  const attack = await page.evaluate(async()=>{
    const qa = gauntletQA;
    const roll = await qa.pending;
    qa.attack = game.messages.get(roll.messageId);
    return {charge:qa.pool(),snapshot:qa.attack.getFlag("swade-better-combat","attack.gauntlet")};
  });
  assert.equal(attack.charge,5);
  assert.equal(attack.snapshot.action,"combined");
  assert.equal(attack.snapshot.amplified,true);
  await page.getByRole("button",{name:"Request Vigour for Stun",exact:true}).last().click();
  await page.waitForFunction(()=>game.messages.some(message=>message.getFlag("swade-allods","gauntletStun")));
  const stun = await page.evaluate(()=>{
    const qa = gauntletQA;
    qa.request = game.messages.contents.findLast(message=>message.getFlag("swade-allods","gauntletStun"));
    return qa.request.getFlag("swade-better-effects","rollRequest").penalty;
  });
  assert.equal(stun,-2);
  await page.evaluate(()=>{
    const qa = gauntletQA;
    CONFIG.Dice.randomUniform = ()=>.3;
    qa.resistance = game.modules.get("swade-better-effects").api.rollRequestedTrait(qa.request);
  });
  await submitRoll.click();
  const resisted = await page.evaluate(async()=>{
    const qa = gauntletQA;
    const roll = await qa.resistance;
    return {total:roll?.total,crit:roll?.isCritfail};
  });
  assert.ok(resisted.crit || resisted.total<4,`Expected failed Vigour, got ${JSON.stringify(resisted)}`);
  await page.getByRole("button",{name:"Apply Stunned",exact:true}).last().click();
  await page.waitForFunction(()=>gauntletQA.target.statuses.has("stunned"));
  await roll.waitFor({state:"hidden"});
  await page.evaluate(()=>{
    const qa = gauntletQA, effects = game.modules.get("swade-better-effects").api;
    CONFIG.Dice.randomUniform = ()=>.5;
    qa.damagePending = effects.rollInlineDamage(qa.attack,qa.targetToken.uuid);
  });
  await submitRoll.click();
  await roll.waitFor({state:"hidden"});
  await page.evaluate(async()=>{
    const qa = gauntletQA, effects = game.modules.get("swade-better-effects").api;
    qa.damage = await qa.damagePending;
    qa.inline = effects.inlineDamageMessage(qa.attack,qa.targetToken.uuid);
  });
  assert.match(await page.evaluate(()=>gauntletQA.damage.formula),/d6x\[Base Damage\]\s*\+\s*4/);
  await page.evaluate(async()=>{
    const qa = gauntletQA;
    CONFIG.Dice.randomUniform = ()=>.6;
    await game.modules.get("swade-better-effects").api.applyAutomaticDamage(qa.inline,qa.targetToken);
  });
  await page.waitForFunction(()=>gauntletQA.attack.getFlag("swade-allods","gauntletRepulse"));
  const push = await page.evaluate(()=>{
    const qa = gauntletQA;
    const message = game.messages.get(qa.attack.getFlag("swade-allods","gauntletRepulse"));
    return {distance:message.getFlag("swade-allods","gauntletPush").distance,
      total:message.rolls[0].total,formula:message.rolls[0].formula,size:qa.target.system.stats.size,
      x:qa.targetToken.x,y:qa.targetToken.y,grid:qa.scene.grid.size};
  });
  assert.match(push.formula,/d6/);
  assert.ok(push.distance>0);
  assert.equal(push.distance,Math.max(0,push.total-push.size));
  await page.getByRole("button",{name:`Push target ${push.distance}″`,exact:true}).last().click();
  await page.waitForFunction(({x,y})=>gauntletQA.targetToken.x===x && gauntletQA.targetToken.y===y,
    {x:push.x+push.distance*push.grid,y:push.y});
  await page.evaluate(async()=>{
    const qa = gauntletQA;
    await qa.scene.delete();
    await Actor.deleteDocuments([qa.actor.id,qa.target.id]);
    await Item.deleteDocuments(qa.worldItems.map(item=>item.id));
    await Macro.deleteDocuments(qa.macros.map(macro=>macro.id));
  });
  console.log("Foundry gauntlet imports, two battery bays, cancelled and combined attacks, amplification, Stun, Repulse and recharge verified.");
} catch (error) {
  console.error(await page.locator("#notifications").textContent());
  throw error;
} finally {
  await browser.close();
}
