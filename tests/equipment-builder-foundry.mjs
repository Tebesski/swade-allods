// Run against an isolated templates-qa world with SWADE Allods and its dependencies active.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? "../../swade-better-setting/node_modules/playwright");
const browser = await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
  args:["--enable-unsafe-swiftshader"]});
const page = await browser.newPage({viewport:{width:1360,height:940}});
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror",error=>{
  if (!error.stack.includes("RenderFlags.set") || !error.stack.includes("SwadeToken._drawEffects")) errors.push(error.stack);
});
page.on("console",message=>{if (message.type()==="error" && /swade-allods/.test(message.text())) errors.push(message.text());});
try {
  await page.goto(process.env.FOUNDRY_QA_URL ?? "http://localhost:30032");
  await page.locator('select[name="userId"]').selectOption({label:"Gamemaster"});
  await page.getByRole("button",{name:"Join Game Session",exact:true}).click();
  await page.waitForFunction(()=>globalThis.game?.ready && game.modules.get("swade-allods")?.api);
  const reload = await page.evaluate(async()=>{
    if (game.world.id!=="templates-qa") throw new Error("Use the isolated equipment QA world.");
    const needsCanvas = game.settings.get("core","noCanvas");
    if (needsCanvas) await game.settings.set("core","noCanvas",false);
    return needsCanvas;
  });
  if (reload && !await page.evaluate(()=>canvas?.ready)) await page.reload();
  await page.waitForFunction(()=>globalThis.game?.ready);
  await page.evaluate(async()=>{
    globalThis.eqQA = {actors:[],folders:[],scenes:[]};
    const qa = eqQA;
    const folder = await Folder.create({type:"Item",name:"QA Equipment"});
    qa.folders.push(folder);
    qa.actors.push(...await Actor.createDocuments([
      {type:"character",name:"QA Rider"},
      {type:"character",name:"QA Medic"}
    ]));
    const scene = await Scene.create({name:"Allods Equipment QA",width:1200,height:800,grid:{size:100,distance:1,units:"in"}});
    qa.scenes.push(scene);
    await scene.createEmbeddedDocuments("Token",[
      {name:"Imperial Rider",actorId:qa.actors[0].id,actorLink:true,x:100,y:100},
      {name:"Imperial Rider’s Double",actorId:qa.actors[0].id,actorLink:true,x:300,y:100},
      {name:"Field Medic",actorId:qa.actors[1].id,actorLink:false,x:500,y:100}
    ]);
    await scene.activate();
    qa.pack = game.packs.get("swade-allods.equipment-tools");
  });
  await page.waitForFunction(()=>canvas?.ready && canvas.scene?.id===eqQA.scenes[0].id && canvas.tokens.placeables.length===3);
  await page.evaluate(async()=>{
    const qa = eqQA;
    const [macro] = await qa.pack.getDocuments();
    macro.validate({strict:true});
    await macro.execute();
  });
  const app = page.locator("#allods-equipment-builder");
  await app.waitFor();
  await app.getByText("Select tokens on the scene", {exact:false}).waitFor();
  assert.equal(await app.locator('[data-action="give"]').isDisabled(),true);
  await page.evaluate(()=>canvas.tokens.placeables.forEach(token=>token.control({releaseOthers:false})));
  await app.getByText("Imperial Rider",{exact:true}).waitFor();
  await app.getByText("Field Medic",{exact:true}).waitFor();
  assert.equal(await app.locator("[data-recipient-count]").textContent(),"3");

  const closeCombat = await page.evaluate(async()=>{
    const {adjacentTokens,hasCombatEdge,weaponPosition} = await import("/modules/swade-better-combat/scripts/combat-positions.mjs");
    const {requiresTwoHands} = await import("/modules/swade-better-combat/scripts/attachments.mjs");
    const {weaponMeleeReach} = await import("/modules/swade-better-combat/scripts/equipment.mjs");
    const tokens = canvas.tokens.placeables;
    const source = tokens.find(token=>token.name==="Imperial Rider").document;
    const target = tokens.find(token=>token.name==="Field Medic").document;
    const distant = tokens.find(token=>token.name==="Imperial Rider’s Double").document;
    await source.update({disposition:1});
    await target.update({x:200,disposition:-1},{animate:false});
    const actor = source.actor, defender = target.actor;
    const pack = game.packs.get("swade-allods.edges");
    const [gun,spear] = await actor.createEmbeddedDocuments("Item",[
      {name:"QA Long Arm",type:"weapon",system:{range:"12/24/48",rangeType:1,equipStatus:5},
        flags:{"swade-allods":{equipment:{twoHanded:true,weaponForm:"long-firearm"}}}},
      {name:"QA Spear",type:"weapon",system:{range:"Reach +1",rangeType:0,equipStatus:4}}
    ]);
    const docs = await pack.getDocuments();
    const before = weaponPosition(gun,actor,"ranged",[target],source);
    const inputs = {two:requiresTwoHands(gun),adjacent:adjacentTokens(source,target),edge:hasCombatEdge(actor,"close-quarters-combat"),
      configured:gun.getFlag("swade-better-combat","requiresTwoHands"),profile:gun.getFlag("swade-allods","equipment"),vehicular:gun.system.isVehicular};
    const [quarters] = await actor.createEmbeddedDocuments("Item",[docs.find(item=>item.name==="Close-Quarters Combat").toObject()]);
    const after = weaponPosition(gun,actor,"ranged",[target],source);
    const firedAcrossMelee = weaponPosition(gun,actor,"ranged",[distant],source);
    const [close] = await defender.createEmbeddedDocuments("Item",[docs.find(item=>item.name==="Close Fighting").toObject()]);
    const project = item=>{
      const defense = {adjustment:0};
      Hooks.callAll("swadeBetterCombatTargetDefense",{origin:source,target,item,kind:"melee",meleeReach:weaponMeleeReach(item),useParry:true},defense);
      return defense.adjustment;
    };
    const next = project(spear), fists = project(undefined);
    await target.update({x:900},{animate:false});
    const far = project(spear);
    await target.update({x:500},{animate:false});
    await defender.deleteEmbeddedDocuments("Item",[close.id]);
    await actor.deleteEmbeddedDocuments("Item",[gun.id,spear.id,quarters.id]);
    return {before:before.blocked,after:after.blocked ?? false,vulnerable:after.vulnerable ?? false,
      exposedAtDistance:firedAcrossMelee.vulnerable ?? false,next,fists,far,inputs};
  });
  const {inputs,...combatResults} = closeCombat;
  assert.deepEqual(combatResults,{before:true,after:false,vulnerable:true,exposedAtDistance:false,next:3,fists:0,far:0},JSON.stringify(inputs));
  console.log("PASS Close-Quarters Combat and Close Fighting infer eligibility from weapons and positions");

  await app.getByRole("button",{name:"Armour",exact:true}).click();
  await app.getByLabel("Item name").fill("QA Imperial Harness");
  await app.getByRole("button",{name:"Leather",exact:true}).click();
  await app.getByRole("button",{name:"Abilities",exact:true}).click();
  for (const ability of ["high-resilience","sleeves","soft"]) {
    await app.locator(`[data-catalog] [data-id="${ability}"]`).click();
  }
  assert.match(await app.locator("[data-summary]").textContent(),/2 \/ 2/);
  if (process.env.EQUIPMENT_QA_SCREENSHOT) await page.screenshot({path:process.env.EQUIPMENT_QA_SCREENSHOT});
  await app.getByRole("button",{name:"Details",exact:true}).click();
  assert.equal(await app.getByLabel("World item folder").inputValue(),"");
  await app.getByLabel("World item folder").selectOption({label:"QA Equipment"});
  await app.getByLabel("Custom flags").fill("Imperial Issue, Quick Release");
  await app.getByLabel("Flags apply while").selectOption("carried");
  await app.getByRole("button",{name:"Create & give to 3",exact:true}).click();
  await app.waitFor({state:"hidden"});
  const result = await page.evaluate(()=>{
    const world = game.items.getName("QA Imperial Harness");
    const tokens = [...canvas.tokens.placeables].sort((a,b)=>a.document.x-b.document.x);
    const copies = tokens.map(token=>token.actor.itemTypes.armor.filter(item=>item.name===world.name).map(item=>
      ({armor:item.system.armor,bulk:item.flags["swade-grid-inventory"].item.bulk.value,folder:item.folder?.name ?? null})));
    return {type:world.type,folder:world.folder.name,icon:world.img,flags:world.flags["swade-better-effects"],
      str:world.system.minStr,torso:world.system.locations.torso,arms:world.system.locations.arms,
      worldCount:game.items.filter(item=>item.name===world.name).length,copies};
  });
  assert.equal(result.type,"armor");
  assert.equal(result.folder,"QA Equipment");
  assert.match(result.icon,/leather/);
  assert.deepEqual(result.flags,{tags:["imperial-issue","quick-release"],flagActivation:"carried"});
  assert.equal(result.str,"d8");
  assert.equal(result.torso,true);
  assert.equal(result.arms,true);
  assert.equal(result.worldCount,1);
  const copy = {armor:3,bulk:"3",folder:null};
  assert.deepEqual(result.copies,[ [copy,copy], [copy,copy], [copy] ]);
  console.log("PASS live Foundry macro, armour, picker fields, linked token copies, and synthetic token delivery");

  await page.evaluate(async()=>{await game.modules.get("swade-allods").api.openEquipmentBuilder();});
  await app.getByLabel("Item name").fill("QA Custom Sabre");
  await app.getByRole("button",{name:"Abilities",exact:true}).click();
  const search = app.locator('input[name="query"]');
  const priceFilter = app.getByLabel("Point value");
  const choices = app.locator("[data-catalog] [data-id]");
  const listed = () => choices.evaluateAll(rows=>rows.map(row=>row.dataset.id));
  await search.fill("Accuracy");
  await priceFilter.selectOption("benefit");
  await app.locator('[data-catalog] [data-id="accuracy"]').click();
  await app.getByRole("button",{name:"Show Ammo",exact:true}).click();
  assert.deepEqual(await listed(),["ammo"]);
  await app.getByRole("button",{name:"Back to catalog",exact:true}).click();
  assert.equal(await search.inputValue(),"Accuracy");
  assert.equal(await priceFilter.inputValue(),"benefit");
  await app.getByRole("button",{name:"Show Ammo",exact:true}).click();
  await choices.first().click();
  await app.getByRole("button",{name:"Show range abilities",exact:true}).click();
  const ranges = ["point-blank-range","short-range","medium-range","long-range","extreme-range"];
  assert.deepEqual(new Set(await listed()),new Set(ranges));
  assert.equal(await app.locator("[data-catalog]").evaluate(element=>element===document.activeElement),true);
  await app.getByRole("button",{name:"Back to catalog",exact:true}).click();
  await app.getByRole("button",{name:"Remove Accuracy",exact:true}).click();
  await app.getByRole("button",{name:"Remove Ammo",exact:true}).click();
  console.log("PASS prerequisite navigation, chained fixes and restored filters");
  await app.locator('input[name="query"]').fill("High Damage");
  await app.locator('[data-catalog] [data-id="high-damage"]').click();
  assert.match(await app.locator("[data-summary]").textContent(),/Str\+d8/);
  await app.getByRole("button",{name:"Details",exact:true}).click();
  await app.getByLabel("Custom flags").fill("Exported Sabre");
  await app.getByLabel("World item folder").selectOption({label:"QA Equipment"});
  await app.getByRole("button",{name:"Armour",exact:true}).click();
  await app.getByLabel("Item name").fill("Separate Armour Draft");
  await app.getByRole("button",{name:"Weapon",exact:true}).click();
  assert.equal(await app.getByLabel("Custom flags").inputValue(),"Exported Sabre");
  assert.ok(await app.getByLabel("World item folder").inputValue());
  await app.getByRole("button",{name:"Abilities",exact:true}).click();
  assert.equal(await search.inputValue(),"High Damage");
  assert.equal(await priceFilter.inputValue(),"benefit");
  await page.evaluate(()=>canvas.tokens.releaseAll());
  const downloadPromise = page.waitForEvent("download");
  await app.getByRole("button",{name:"Export",exact:true}).click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(),/^fvtt-Item-qa-custom-sabre.*\.json$/i);
  const exported = JSON.parse(await readFile(await download.path(),"utf8"));
  const verified = await page.evaluate(source=>{
    const item = new CONFIG.Item.documentClass(source);
    item.validate({strict:true});
    return {type:item.type,damage:item.system.damage,flags:item.flags["swade-better-effects"].tags,
      folder:item.folder,existing:Boolean(game.items.getName(item.name))};
  },exported);
  assert.deepEqual(verified,{type:"weapon",damage:"@str+d8",flags:["exported-sabre"],folder:null,existing:false});
  await app.getByRole("button",{name:"Armour",exact:true}).click();
  assert.equal(await app.getByLabel("Item name").inputValue(),"Separate Armour Draft");
  await app.getByRole("button",{name:"Weapon",exact:true}).click();
  await app.getByRole("button",{name:"Details",exact:true}).click();
  await app.getByLabel("World item folder").selectOption("");
  console.log("PASS independent tab drafts and a portable Foundry item export without creating an item");
  await app.getByRole("button",{name:"Create item",exact:true}).click();
  await app.waitFor({state:"hidden"});
  assert.deepEqual(await page.evaluate(()=>{
    const weapon = game.items.getName("QA Custom Sabre");
    return [weapon.type,weapon.system.damage,weapon.system.price,weapon.folder?.id ?? null];
  }),["weapon","@str+d8",4200,null]);
  console.log("PASS standalone weapon creation in the Items root");

  await page.evaluate(async()=>{await game.modules.get("swade-allods").api.openEquipmentBuilder();});
  await app.getByRole("button",{name:"Shield",exact:true}).click();
  await app.getByLabel("Item name").fill("QA Assault Shield");
  await app.getByLabel("Manufacture").selectOption("special");
  const tierOverride = app.getByLabel("Base purchase tier override");
  assert.equal(await tierOverride.inputValue(),"");
  assert.match(await tierOverride.locator("option:checked").textContent(),/Automatic · Significant · 16,700/);
  assert.match(await app.locator("[data-summary]").innerText(),/−2 unused points/);
  await tierOverride.selectOption("9");
  assert.match(await app.locator("[data-summary]").innerText(),/Base purchase tier\s+Major/);
  await tierOverride.selectOption("");
  await app.getByRole("button",{name:"Tower shield",exact:true}).click();
  assert.match(await app.locator("[data-summary]").innerText(),/Small Shield/);
  await app.getByRole("button",{name:"Abilities",exact:true}).click();
  await app.locator('[data-catalog] [data-id="shutter-reflex"]').click();
  await app.getByRole("button",{name:"Show shield sizes with viewports",exact:true}).click();
  assert.deepEqual(new Set(await listed()),new Set(["medium-shield","large-shield"]));
  await app.locator('[data-catalog] [data-id="medium-shield"]').click();
  await app.getByRole("button",{name:"Add a viewport",exact:true}).click();
  const viewport = app.getByRole("checkbox",{name:"Viewport",exact:true});
  assert.equal(await viewport.evaluate(element=>element===document.activeElement),true);
  await viewport.check();
  assert.equal(await app.getByRole("button",{name:"Add a viewport",exact:true}).count(),0);
  await app.getByRole("button",{name:"Remove Shutter Reflex",exact:true}).click();
  await app.getByRole("button",{name:"Remove Medium Shield",exact:true}).click();
  await app.locator('[data-catalog] [data-id="deploy-shield"]').click();
  await app.getByRole("button",{name:"Show Large Shield",exact:true}).click();
  assert.deepEqual(await listed(),["large-shield"]);
  await choices.first().click();
  await app.getByRole("button",{name:"Back to catalog",exact:true}).click();
  for (const ability of ["very-tough","heavy","cumbersome"]) {
    await app.locator(`[data-catalog] [data-id="${ability}"]`).click();
  }
  assert.match(await app.locator("[data-summary]").textContent(),/4 \/ 4/);
  if (process.env.EQUIPMENT_QA_SCREENSHOT) {
    await app.screenshot({path:process.env.EQUIPMENT_QA_SCREENSHOT.replace(".png","-shield.png")});
  }
  await app.getByRole("button",{name:"Create item",exact:true}).click();
  await app.waitFor({state:"hidden"});
  assert.deepEqual(await page.evaluate(()=>{
    const shield = game.items.getName("QA Assault Shield");
    const stats = shield.flags["swade-allods"].equipment;
    return [shield.type,shield.system.parry,shield.system.cover,shield.system.minStr,shield.system.price,
      shield.system.actions.additional.bash.override,stats.crouchedCover,stats.shieldArmour,stats.objectToughness,stats.viewport,
      shield.flags["swade-grid-inventory"].item.bulk.value,shield.effects.some(effect=>effect.name==="Cumbersome")];
  }),["shield",1,4,"d8",16700,"@str+d4",6,6,15,true,"3",true]);
  console.log("PASS separate shield catalog, viewport and Deploy Shield checks, and native shield creation");

  await page.evaluate(async()=>{await game.modules.get("swade-allods").api.openEquipmentBuilder();});
  await app.getByRole("button",{name:"Accessory",exact:true}).click();
  await app.locator('select[name="accessory"]').selectOption("gimble");
  assert.match(await app.locator("[data-summary]").innerText(),/Weapon Gimble/);
  await app.getByRole("button",{name:"Create item",exact:true}).click();
  await app.waitFor({state:"hidden"});
  const mounted = await page.evaluate(async()=>{
    const gridId = "swade-grid-inventory";
    const moduleId = "swade-allods";
    const {accessorySlots} = await import("/modules/swade-allods/scripts/weapon-accessory-data.mjs");
    const {inventory,move} = await import("/modules/swade-grid-inventory/scripts/actions.mjs");
    const {bulkTotals} = await import("/modules/swade-grid-inventory/scripts/bulk.mjs");
    const actor = eqQA.actors[0];
    const gear = game.items.getName("Weapon Gimble");
    const pack = game.packs.get("swade-allods.weapon-accessories");
    const docs = await pack.getDocuments();
    const scope = docs.find(item=>item.name==="Scope");
    for (const item of docs) item.validate({strict:true});
    const examples = await game.packs.get("swade-allods.equipment").getDocuments();
    const crossbow = examples.find(item=>item.name==="Tactical Crossbow");
    const examplePrices = ["Throwing Axe","Freimann 1010","Scattergun","Holdout","Carbine","Tactical Crossbow","Breaching Sledge",
      "Brigandine over Chainmail","Plate Corselet","Leather Jacket","Enclosed Steel Helmet"]
      .map(name=>examples.find(item=>item.name===name).system.price);
    const crossbowSource = crossbow.toObject();
    delete crossbowSource._id;
    Object.assign(crossbowSource.system,{range:"2/4/8",equipStatus:5});
    const profile = {form:"long-firearm",twoHanded:true,ranged:true};
    const equipped = await actor.createEmbeddedDocuments("Item",[
      {name:"QA Mana Cannon",type:"weapon",system:{range:"2/4/8",rangeType:1,minStr:"d12",equipStatus:5,
        actions:{trait:"Shooting"}},flags:{[moduleId]:{equipment:{weaponForm:profile.form,twoHanded:true}},
        [gridId]:{item:{slots:accessorySlots(profile),bulk:{value:"2"}}}}},
      gear.toObject(),scope.toObject(),crossbowSource
    ]);
    const [weapon,gimble,lens,scopedCrossbow] = ["QA Mana Cannon",gear.name,scope.name,crossbow.name]
      .map(name=>equipped.find(item=>item.name===name));
    const shoot = actor.items.find(item=>item.type==="skill" && item.system.swid==="shooting")
      ?? (await actor.createEmbeddedDocuments("Item",[{name:"Shooting",type:"skill",system:{swid:"shooting"}}]))[0];
    const notice = actor.items.find(item=>item.type==="skill" && item.system.swid==="notice")
      ?? (await actor.createEmbeddedDocuments("Item",[{name:"Notice",type:"skill",system:{swid:"notice"}}]))[0];
    await game.modules.get(moduleId).api.enableBulk();
    const weaponBulk = ()=>bulkTotals(inventory(actor)).loaded.get(weapon.id);
    const before = weaponBulk();
    await move(actor,gimble,{kind:"slot",slot:`${weapon.id}:allods-gimble`});
    const reduced = weaponBulk();
    await move(actor,lens,{kind:"slot",slot:`${weapon.id}:allods-scope`});
    const afterBoth = weaponBulk();
    const target = canvas.tokens.placeables.find(token=>token.name==="Field Medic");
    const source = canvas.tokens.placeables.find(token=>token.name==="Imperial Rider");
    const effects = game.modules.get("swade-better-effects").api;
    const scopeBonus = (token,weaponItem=weapon)=>{
      const context = effects.makeRollContext(actor,weaponItem,[],{kind:"trait",skill:shoot,token:source.document});
      const result = {value:0,applied:[]};
      Hooks.callAll("swadeBetterEffectsTraitAdjustment",context,token,result);
      return result.value;
    };
    const ordinary = scopeBonus(target);
    await actor.toggleStatusEffect("aiming",{active:true});
    const aimed = scopeBonus(target);
    const aimedCrossbow = scopeBonus(target,scopedCrossbow);
    const short = scopeBonus(canvas.tokens.placeables.find(token=>token.name==="Imperial Rider’s Double"));
    async function modifiers(skill,options) {
      return new Promise((resolve,reject)=>{
        Hooks.once("swadePreRollSkill",(_actor,_skill,_roll,mods)=>{
          resolve(mods);
          return false;
        });
        actor.rollSkill(skill.id,options).catch(reject);
      });
    }
    target.setTarget(true,{releaseOthers:true});
    const nativeAim = (await modifiers(shoot,{item:weapon})).find(mod=>mod.label==="Scope")?.value;
    target.setTarget(false);
    const userMods = [{label:"Recoil",value:-2},{label:"Under MinStr",value:-4},{label:"Unstable Platform",value:-2}];
    const suppressed = (await modifiers(shoot,{item:weapon,additionalMods:structuredClone(userMods)}))
      .filter(mod=>userMods.some(userMod=>userMod.label===mod.label)).map(mod=>mod.label);
    const distant = (await modifiers(notice,{})).find(mod=>mod.label==="Scope · Distant Notice");
    const taggedNotice = (await modifiers(notice,{suppressChat:true,effectFlags:["distant-notice"]}))
      .find(mod=>mod.label==="Scope · Distant Notice")?.ignore;
    const quietNotice = (await modifiers(notice,{suppressChat:true})).some(mod=>mod.label==="Scope · Distant Notice");
    await move(actor,gimble,{kind:"loose"});
    const restored = weaponBulk();
    const penalties = (await modifiers(shoot,{item:weapon,additionalMods:structuredClone(userMods)}))
      .filter(mod=>userMods.some(userMod=>userMod.label===mod.label)).map(mod=>mod.label);
    return {before,reduced,afterBoth,restored,ordinary,aimed,aimedCrossbow,short,nativeAim,suppressed,penalties,taggedNotice,quietNotice,
      examplePrices,crossbowMounts:crossbow.flags[gridId].item.slots,
      distant:[distant.value,distant.ignore],items:[gear.type,gear.system.price,gear.flags[gridId].item.bulk.value,docs.length]};
  });
  assert.deepEqual(mounted,{before:2,reduced:0.1,afterBoth:0.2,restored:2.1,ordinary:0,aimed:2,aimedCrossbow:2,short:0,nativeAim:2,
    suppressed:["Unstable Platform"],penalties:["Recoil","Under MinStr","Unstable Platform"],
    examplePrices:[4200,4200,4200,4200,8300,83300,40000,4200,8300,420,830],crossbowMounts:[],
    distant:[2,true],taggedNotice:false,quietNotice:false,items:["gear",2000,"L",2]});
  console.log("PASS accessory creation, Grid mounts, Bulk restoration, aimed Shooting and optional Distant Notice");
  assert.deepEqual(errors,[]);
} catch (error) {
  console.error("QA browser errors",errors);
  if (process.env.EQUIPMENT_QA_SCREENSHOT) await page.screenshot({path:process.env.EQUIPMENT_QA_SCREENSHOT.replace(".png","-failure.png")});
  throw error;
} finally {
  await page.evaluate(async()=>{
    if (globalThis.game?.world?.id!=="templates-qa" || !globalThis.eqQA) return;
    const qa = eqQA;
    const items = game.items.filter(item=>["QA Imperial Harness","QA Custom Sabre","QA Assault Shield","Weapon Gimble"].includes(item.name));
    if (items.length) await Item.deleteDocuments(items.map(item=>item.id));
    for (const folder of qa.folders) await folder.delete();
    for (const scene of qa.scenes) await scene.delete();
    for (const actor of qa.actors) await actor.delete();
  }).catch(()=>{});
  await browser.close();
}
