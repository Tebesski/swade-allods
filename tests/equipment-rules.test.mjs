import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {buildEquipmentSource, defaultDraft, deriveEquipment} from "../scripts/equipment-rules.mjs";
import {accessorySlots, fitsWeaponAccessory, inferWeaponForm, weaponAccessorySource} from "../scripts/weapon-accessory-data.mjs";
import {scopeRange} from "../scripts/weapon-accessories.mjs";

const catalog = JSON.parse(readFileSync(new URL("../content/equipment-abilities.json",import.meta.url)));
const model = ({ids=[],...draft}={}) => {
  const design = {...defaultDraft(),name:"Test item",choices:ids.map(id=>({id})),...draft};
  const plan = deriveEquipment(design,catalog);
  return {plan,source:buildEquipmentSource(design,plan,catalog)};
};

test("weapon examples derive damage, construction points, pricing and Bulk",()=>{
  const longsword = model({ids:["high-damage"]});
  assert.equal(longsword.source.system.damage,"@str+d8");
  assert.equal(longsword.plan.remaining,0);
  assert.equal(longsword.source.system.price,4200);
  assert.equal(longsword.source.system.minStr,"d4");
  assert.equal(longsword.source.folder,null);
  const dagger = model({ids:["short-range","light","low-damage"],quality:"cheap"});
  assert.equal(dagger.source.system.damage,"@str+d4");
  assert.equal(dagger.source.system.range,"3/6/12");
  assert.equal(dagger.source.flags["swade-grid-inventory"].item.bulk.value,"L");
  assert.equal(dagger.source.system.price,830);
  assert.deepEqual(dagger.plan.errors,[]);
  const luxury = {tier:9,quality:"masterwork",ids:["very-high-damage"]};
  const masterwork = model(luxury);
  assert.equal(masterwork.plan.tier,11);
  assert.deepEqual(masterwork.plan.errors,[]);
  assert.equal(model({...luxury,luxuryPrice:"320000"}).source.system.price,320000);
  assert.ok(model({tier:10,quality:"masterwork"}).plan.errors.some(error=>error.includes("full quality adjustment")));
});

test("manufacture sets the base tier and point budget, with a separate GM tier override",()=>{
  const cases = {simple:[3,2],standard:[5,2],blackpowder:[6,2],cordite:[7,3],modern:[7,4],special:[7,4],mana:[8,4]};
  for (const [tech,[tier,points]] of Object.entries(cases)) {
    const {plan,source} = model({tech});
    assert.deepEqual([plan.baseTier,plan.budget,source.flags["swade-allods"].equipment.baseTier],[tier,points,tier],tech);
  }
  const override = model({kind:"armour",tech:"mana",tier:9,enchantment:1,choices:[{id:"light",magic:true}]});
  assert.deepEqual([override.plan.baseTier,override.plan.effectiveTier,override.plan.budget],[9,10,5]);
  assert.deepEqual(override.plan.errors,[]);
  const blackpowder = model({tech:"blackpowder",ids:["ammo","short-range","non-melee","double-barrel","slow-reload"]});
  assert.deepEqual(blackpowder.plan.errors,[]);
  assert.equal(blackpowder.plan.rof,2);
});

test("quality adjusts point budget and tier, then unused points discount the price",()=>{
  const cases = [[0,"standard",3],[1,"standard",4],[2,"standard",5],[3,"expensive",6],[4,"masterwork",7]];
  for (const [points,quality,tier] of cases) {
    const {plan} = model({quality,custom:[{name:"Design feature",points}]});
    assert.deepEqual([plan.spent,plan.tier,plan.errors],[points,tier,[]]);
  }
  const scattergun = model({tech:"modern",quality:"cheap",handed:"spread",
    ids:["ammo","short-range","multishot","two-handed","non-melee","gun","slow-reload"]});
  assert.deepEqual([scattergun.plan.spent,scattergun.plan.budget,scattergun.plan.unused,scattergun.source.system.price],[2,3,1,4200]);
  const holdout = model({tech:"modern",quality:"cheap",lowerDamage:"1d10",
    ids:["ammo","point-blank-range","concealable","light","gun","inaccurate","slow-reload","non-melee","very-low-powered"]});
  assert.deepEqual([holdout.plan.unused,holdout.source.system.price],[1,4200]);
  const cursed = model({enchantment:1,curse:"Bad Luck",choices:[{id:"high-penetration",magic:true},{id:"major-hindrance"}]});
  assert.deepEqual([cursed.plan.effectiveTier,cursed.plan.unused,cursed.plan.tier,cursed.plan.errors],[6,2,4,[]]);
  assert.equal(model({tier:1}).plan.unused,0);
  assert.ok(model({tier:2,quality:"crude"}).plan.errors.some(error=>error.includes("full quality adjustment")));
  assert.ok(model({tier:9,enchantment:3}).plan.errors.some(error=>error.includes("base tier above Luxury")));
});

test("range multipliers, area rank cost and invalid combinations",()=>{
  const missile = model({ids:["long-range","ammo","non-melee","accuracy","two-handed"],handed:"range"});
  assert.equal(missile.source.system.range,"20/40/80");
  assert.equal(missile.source.system.rangeType,1);
  const area = model({ids:["short-range","area-effect"],area:"large"});
  assert.equal(area.source.system.templates.large,true);
  assert.equal(area.plan.spent,13);
  assert.ok(area.plan.errors.some(error=>error.includes("Free up")));
  assert.ok(model({ids:["heavy","light"]}).plan.errors.includes("Choose one Bulk ability."));
});

test("armour and helmet calculate coverage while shields use the native shield type",()=>{
  const armour = model({kind:"armour",ids:["low-resilience","light","sleeves","leggings"],quality:"cheap"});
  assert.equal(armour.source.type,"armor");
  assert.equal(armour.source.system.armor,1);
  assert.equal(armour.source.system.minStr,"d6");
  assert.deepEqual(armour.source.system.locations,{head:false,torso:true,arms:true,legs:true});
  const helmet = model({kind:"helmet",ids:["heavy","open"]});
  assert.equal(helmet.source.system.minStr,"d8");
  assert.equal(helmet.source.system.locations.head,true);
  assert.equal(helmet.source.effects.length,0);
  const shield = model({kind:"shield",tech:"special",ids:["large-shield","very-tough","deploy-shield","heavy","cumbersome"],viewport:true});
  assert.deepEqual(shield.plan.errors,[]);
  assert.equal(shield.source.type,"shield");
  assert.equal(shield.plan.spent,4);
  assert.equal(shield.source.system.parry,1);
  assert.equal(shield.source.system.cover,4);
  assert.equal(shield.source.system.minStr,"d8");
  assert.equal(shield.source.system.actions.additional.bash.override,"@str+d4");
  assert.deepEqual(shield.plan.shield,{size:"large",viewport:true,cover:4,crouchedCover:6,armour:6,wounds:3});
  assert.equal(shield.source.flags["swade-allods"].equipment.objectToughness,15);
  assert.equal(shield.source.flags["swade-grid-inventory"].item.bulk.value,"3");
});

test("shields use their own size-dependent Bulk and combat rules",()=>{
  const base = model({kind:"shield"});
  assert.equal(base.plan.effectiveTier,5);
  assert.equal(base.plan.budget,2);
  assert.equal(base.source.system.parry,1);
  assert.equal(base.source.system.bonusDamageDie,6);
  assert.deepEqual(base.plan.shield,{size:"small",viewport:false,cover:2,crouchedCover:2,armour:4,wounds:null});
  const sizes = [
    [[],["L","1","2","3"]],
    [["medium-shield"],["—","1","2","3"]],
    [["large-shield"],["1","2","3","4"]]
  ];
  for (const [size,expected] of sizes) {
    assert.deepEqual([["light"],[],["heavy"],["very-heavy"]].map(ability=>model({kind:"shield",ids:[...size,...ability]}).plan.bulk),expected);
  }
  assert.equal(model({kind:"shield",ids:["medium-shield","light"]}).source.system.minStr,"");
  assert.equal(model({kind:"shield",ids:["medium-shield","light","demanding"]}).source.system.minStr,"d4");
  const buckler = model({kind:"shield",ids:["strong-defence","light","no-cover"]});
  assert.deepEqual(buckler.plan.errors,[]);
  assert.equal(buckler.source.system.parry,2);
  assert.equal(buckler.source.system.cover,0);
  assert.equal(buckler.plan.shield.armour,null);
  assert.deepEqual(model({kind:"shield",ids:["high-damage"]}).source.system.actions.additional.bash,
    {name:"Shield Bash Damage",type:"damage",override:"@str+d6",ap:0});
  assert.ok(model({kind:"shield",ids:["medium-shield","no-cover"]}).plan.errors.some(message=>message.includes("requires a Small Shield")));
  assert.ok(model({kind:"shield",ids:["no-cover","brace-and-guard"]}).plan.errors.includes("Brace and Guard requires Cover."));
  assert.ok(!catalog.weapon.some(ability=>["cover","deploy-shield"].includes(ability.id)));
});

test("enchantment and linked charge points are tracked separately",()=>{
  const magic = model({enchantment:1,choices:[{id:"penetrating",magic:true}]});
  assert.deepEqual(magic.plan.errors,[]);
  assert.equal(model({enchantment:1,ids:["penetrating"]}).plan.errors.length,1);
  const sledge = model({tech:"mana",choices:[{id:"high-penetration",charged:true},{id:"heavy-weapon",charged:true}],
    recharge:3,capacity:3});
  assert.deepEqual(sledge.plan.errors,[]);
  assert.equal(sledge.source.system.ap,0);
  assert.equal(sledge.source.system.actions.additional.charged.ap,2);
  assert.equal(sledge.source.flags["swade-allods"].equipment.charge.capacity,3);
});

test("build checks expose catalog alternatives and direct setting fixes",()=>{
  const actions = (draft, message) => model(draft).plan.issues.find(issue=>issue.message===message)?.actions;
  assert.deepEqual(actions({ids:["accuracy"]},"Accuracy requires Ammo."),
    [{label:"Show Ammo",view:"abilities",ids:["ammo"]}]);
  assert.deepEqual(actions({ids:["accuracy","ammo"]},"Ammo requires a range ability.")?.[0].ids,
    ["point-blank-range","short-range","medium-range","long-range","extreme-range"]);
  assert.deepEqual(actions({ids:["very-high-powered"]},"Very High Powered requires missile or area damage without Spread.")?.[0].ids,
    ["ammo","area-effect"]);
  assert.deepEqual(actions({kind:"shield",ids:["deploy-shield"]},"Deploy Shield requires Large Shield.")?.[0].ids,["large-shield"]);
  const shutterRule = "Shutter Reflex requires a viewport on a Medium or Large Shield.";
  assert.deepEqual(actions({kind:"shield",ids:["shutter-reflex"]},shutterRule)?.[0].ids,["medium-shield","large-shield"]);
  assert.deepEqual(actions({kind:"shield",ids:["shutter-reflex","medium-shield"]},shutterRule)?.[0],
    {label:"Add a viewport",view:"abilities",field:"viewport"});
});

test("Scope and Weapon Gimble use the accessory price and compatible mounts",()=>{
  const scope = weaponAccessorySource("scope");
  assert.equal(scope.system.price,2000);
  assert.equal(scope.flags["swade-grid-inventory"].item.bulk.value,"L");
  const gimble = buildEquipmentSource({...defaultDraft(),kind:"accessory",accessory:"gimble"},
    deriveEquipment({...defaultDraft(),kind:"accessory",accessory:"gimble"},catalog),catalog);
  assert.equal(gimble.name,"Weapon Gimble");
  assert.equal(gimble.system.price,2000);
  assert.equal(gimble.flags["swade-grid-inventory"].item.bulk.value,"L");
  const rifle = {ranged:true,twoHanded:true,form:inferWeaponForm({name:"Hunting Rifle"})};
  assert.deepEqual(accessorySlots(rifle).map(slot=>slot.id),["allods-scope","allods-gimble"]);
  for (const name of ["Longbow","Tactical Crossbow"]) {
    const profile = {...rifle,form:inferWeaponForm({name})};
    assert.equal(fitsWeaponAccessory("scope",profile),false);
    assert.equal(fitsWeaponAccessory("gimble",profile),false);
  }
  assert.equal(fitsWeaponAccessory("gimble",{...rifle,twoHanded:false}),false);
  const crossbow = model({name:"Tactical Crossbow",tech:"modern",quality:"masterwork",handed:"range",
    ids:["scoped","ammo","long-range","high-penetration","two-handed","winch","one-handed-shot","unwieldy","very-fragile","slow-reload","non-melee"]});
  assert.deepEqual(crossbow.plan.errors,[]);
  assert.equal(crossbow.source.system.price,83300);
  assert.equal(crossbow.source.flags["swade-allods"].equipment.scoped,true);
  assert.deepEqual(crossbow.source.flags["swade-grid-inventory"].item.slots,[]);
  assert.deepEqual([2,4,8,32,33].map(distance=>scopeRange(distance,[2,4,8])),[false,true,true,true,false]);
});
