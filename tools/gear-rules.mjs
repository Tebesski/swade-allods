import {all, effectData, rollFlag, row} from "../scripts/shared.mjs";

const trait = (n, ...tags) => row("system.stats.globalMods.trait",n,"add",all(...tags.map(rollFlag)));
const skill = (name,n,tag) => row(`@Skill{${name}}[system.die.modifier]`,n,"add",tag && rollFlag(tag));
const stat = (name,n,type) => row(`system.${name}`,n,type);
const ignore = amount => [stat("wounds.ignored",amount,"upgrade"),stat("fatigue.ignored",amount,"upgrade")];

export const augments = {
  "climbing-hooks":[skill("Athletics",2,"climbing")],
  "iron-grip":[trait(2,"resist-disarm"),trait(2,"hold-grip")],
  "fortified-flesh":[stat("stats.toughness.value",1)],
  filters:[trait(4,"airborne-hazard","resistance"),trait(4,"atmosphere-hazard","resistance")],
  powerlegs:[stat("pace.ground",2),stat("pace.running.die",2)],
  mule:[row("flags.swade-grid-inventory.bulkCapacity.adjustment",4)],
  "vision-enhancement":[skill("Notice",2,"sight")]
};

export const gearPassives = {
  "amulet-of-natural-armor":[stat("attributes.vigor.soakBonus",1)],
  "amulet-of-natural-armor-major":[stat("attributes.vigor.soakBonus",2)],
  "headband-of-mental-superiority":[stat("attributes.smarts.die.sides",2),stat("attributes.spirit.die.sides",2)],
  "headband-of-mental-superiority-major":[stat("attributes.smarts.die.sides",4),stat("attributes.spirit.die.sides",4)],
  "cloak-of-displacement":[row("sbe.targetRoll.targetAttack",-4)],
  "robe-of-scintillating-colors":[row("sbe.targetRoll.targetAttackRanged",-2)],
  "concealed-sheath":[skill("Stealth",2,"conceal-weapon")]
};

const buff = (duration,rules=[],tags=[]) => ({duration,rules,tags});
export const gearBuffs = {
  knuckleduster:buff("1 hour",[
    row("system.stats.globalMods.damage",2,"add",rollFlag("melee")),
    row("system.stats.globalMods.ap",2,"add",rollFlag("melee"))
  ],["allods-fearless"]),
  rejuve:buff("10 minutes",[trait(2,"vigor","permanent-injury")]),
  heartstopper:buff("1d6 hours",[stat("attributes.spirit.unShakeBonus",2),row("sbe.map",2,"subtract")]),
  berserkit:buff("1d4 hours",[...ignore(99),skill("Intimidation",2,"test"),skill("Eloquence",-2),
    row("flags.swade.hardy",true,"override")],["allods-fearless"]),
  doping:buff("1 hour",[skill("Athletics",2)],["allods-doping"]),
  magistim:buff("1d4 hours",[],["allods-magistim"]),
  "snake-eyes":buff("1 hour",[trait(-1,"daylight"),trait(-2,"bright-light"),trait(-2,"blinding-effect","resistance")],["allods-night-vision"]),
  sparkle:buff("1 hour",[skill("Eloquence",2),skill("Intimidation",2)]),
  "truth-serum":buff("10 minutes",[trait(-2,"spirit","truth-serum")]),
  painkiller:buff("1d6 hours",[stat("wounds.ignored",1,"upgrade")],["allods-painkiller-1"]),
  "painkiller-improved":buff("1d6 hours",[stat("wounds.ignored",2,"upgrade")],["allods-painkiller-2"]),
  "painkiller-solo":buff("1 hour",[stat("wounds.ignored",99,"upgrade")],["allods-painkiller-99"]),
  mindbooster:buff("1 hour",[trait(2,"smarts"),stat("attributes.spirit.unShakeBonus",2)]),
  "luminescent-augment":buff("",[row("token.light",{dim:4,bright:2,color:"#ffe4a3",alpha:0.3},"override")]),
  "wall-walker":buff("10 rounds",[],["allods-wall-walker"]),
  thrusters:buff("1 round",[stat("pace.ground",24,"override")],["allods-flight"]),
  "enhanced-thrusters":buff("10 rounds",[],["allods-flight"]),
  "environmental-adaptation":buff("1 hour",[trait(4,"environmental-hazard","resistance")]),
  "mana-proximity-sensors":buff("10 rounds",[],["allods-mana-sensors"]),
  reckoning:buff("1 round",[row("system.stats.globalMods.damage","1d6x","add",rollFlag("reckoning-strike"))])
};

export const gearEffect = (name,key) => {
  const entry = gearBuffs[key];
  const fixed = entry.duration.match(/^(\d+) (round|minute|hour)s?$/);
  return effectData(name,{rules:entry.rules,tags:entry.tags,
    ...(fixed && {duration:{value:Number(fixed[1]),units:`${fixed[2]}s`}}),metadata:{gearRule:key}});
};
