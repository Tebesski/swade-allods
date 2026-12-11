import {EFFECTS, GRID, USABLES, effectData, row, slug} from "../scripts/shared.mjs";
import {tiers} from "../scripts/equipment-rules.mjs";
import {accessorySlots, inferWeaponForm} from "../scripts/weapon-accessory-data.mjs";
import {field, html, item, link, raw, sections} from "./source.mjs";

const number = text => Number(text.match(/-?\d+/)?.[0] ?? 0);
const formula = text => text.replace(/\bStr\b/i,"@str").replace(/\s*\+\s*special/i,"").split("/")[0].trim();
const armours = ["Example Armour","Example Helmets"];
const coverValues = {light:2,medium:4,heavy:6};
const thrown = ["dagger","spear","throwing-axe"];

export function buildEquipment() {
  const rules = raw("Armour & Weapon Builder");
  const scopedRule = rules.match(/^\* +\*\*Scoped:\*\* +([^\n]+)/m)[1].trim();
  let group;
  for (const {name,style,body} of sections(rules)) {
    if (style === "=") group = name.startsWith("Example ") ? name : null;
    const shield = group === "Example Shields";
    const bulk = field(body,"Bulk");
    if (!group || (style !== "-" && !(shield && style === "###")) || !/^(?:—|L|\d+)$/.test(bulk)) continue;
    const key = slug(name);
    const price = field(body,"Purchase Tier");
    const notes = field(body,"Notes");
    const cost = tiers.find(([tier]) => price.startsWith(tier))?.[1] ?? 0;
    const common = {description:html(body), notes, price:cost, minStr:field(body,"Min. Strength").match(/d\d+/i)?.[0] ?? ""};
    const effects = [];
    const extras = {group:group.replace(/^Example /,""),effects,
      meta:{purchaseTier:price,objectToughness:number(field(body,"Toughness"))},
      flags:{[GRID]:{item:{bulk:{value:bulk}}}}};
    const hardy = /\*\*Rigid.+?\bHardy\b/i.test(body);
    const armour = field(body,"Armour");
    if (armours.includes(group)) {
      if (hardy) effects.push(effectData("Rigid Armour: Hardy",{transfer:true,rules:[row("flags.swade.hardy",true,"override")]}));
      const protection = field(body,"Protection").toLowerCase();
      if (/success\/raise/i.test(armour)) extras.meta.reinforcedArmour = true;
      item("equipment",name,"armor",{...common, armor:number(armour), locations:{
        head:group === "Example Helmets", torso:protection.includes("torso"),
        arms:protection.includes("arms"),legs:protection.includes("legs")
      }},extras);
      continue;
    }
    const parry = number(field(body,"Parry")) || (/\+1 Parry/.test(body) ? 1 : 0);
    const damage = formula(field(body,"Damage"));
    if (shield) {
      const [cover = 0,crouchedCover = cover] = field(body,"Cover").toLowerCase().split("/").map(level=>coverValues[level]);
      Object.assign(extras.meta,{
        shield:/\*\*Large Shield\b/.test(body)?"large":/\*\*Medium Shield\b/.test(body)?"medium":"small",
        shieldArmour:cover?number(field(body,"Shield Armour")):null,crouchedCover,viewport:/\bViewport\b/i.test(notes)
      });
      if (/^Infinite$/i.test(field(body,"Toughness"))) extras.meta.objectToughness = "Indestructible";
      if (/\bCumbersome\b/.test(notes)) effects.push(effectData("Cumbersome",{transfer:true,rules:[row("system.pace.ground",-1)]}));
      const bonusDamageDie = /\*\*Very High Raise Die\b/.test(body)?10:/\*\*High Raise Die\b/.test(body)?8:/\*\*Low Raise Die\b/.test(body)?4:6;
      item("equipment",name,"shield",{...common, parry, cover, bonusDamageDie, actions:{trait:"Fighting",additional:{
        bash:{name:"Shield Bash Damage",type:"damage",override:damage}
      }}},extras);
      continue;
    }
    const ranged = field(body,"Range");
    const twoHanded = /\*\*Two-Handed.*?requires both hands/i.test(body);
    const form = inferWeaponForm({name,firearm:/\*\*Gun \(|\bCordite\b/i.test(body),twoHanded});
    Object.assign(extras.meta,{equipment:{weaponForm:form,twoHanded}});
    const scopedLine = /^(\* +\*\*Scoped \([^\n]+?\):\*\* +)[^\n]+/m;
    if (scopedLine.test(body)) {
      extras.meta.equipment.scoped = true;
      extras.flags[EFFECTS] = {tags:["scoped"],flagActivation:"equipped"};
      common.description = html(body.replace(scopedLine,(_line,prefix)=>prefix+scopedRule));
    }
    extras.flags[GRID].item.slots = accessorySlots({form,ranged:Boolean(ranged),twoHanded});
    const shots = number(field(body,"Shots"));
    const ap = number(body.match(/\bAP\s+\d+/i)?.[0] ?? "");
    const actions = {trait:ranged && !thrown.includes(key) ? "Shooting" : "Fighting",additional:{}};
    if (thrown.includes(key)) actions.additional.throw = {name:"Throw",type:"trait",override:"Athletics"};
    if (key === "bastard-sword") actions.additional.twoHanded = {name:"Two-Handed Damage",type:"damage",override:"@str+d10"};
    if (key === "scattergun") {
      actions.traitMod = "2";
      actions.additional.long = {name:"Long Range Damage",type:"damage",override:"1d6"};
      actions.additional.short = {name:"Short Range Damage",type:"damage",override:"3d6"};
    }
    if (key === "breaching-sledge") {
      actions.additional.charged = {name:"Charged Damage",type:"damage",ap:2,isHeavyWeapon:true,override:damage};
      common.description += "<p>Use Charged Damage when expending the accumulator. Set the bonus die to d10 for a raised charged strike.</p>";
    }
    if (key === "manablade") common.description += `<p>Use ${link("equipment","manablade-accumulator","Manablade Accumulator")} to track charges. Expend one charge after each successful attack.</p>`;
    const charged = key === "breaching-sledge";
    item("equipment",name,"weapon",{...common, damage:key==="scattergun" ? "2d6" : damage, range:ranged,
      rangeType:ranged ? thrown.includes(key) ? 2 : 1 : 0, rof:number(field(body,"RoF")) || 1,
      shots, currentShots:shots, ...(shots ? {reloadType:shots===1?"single":"magazine"} : {}),
      ap:charged ? 0 : key==="manablade" ? 4 : ap, parry,
      isHeavyWeapon:!charged && /Heavy Weapon/.test(notes), actions},extras);
  }
  // Retain the original document UUID for actors and journals using the earlier shield example.
  item("equipment","Target Shield","shield",{
    description:html(`- **Strong Defence (+3):** +1 Parry while holding the target shield.
- **Cover (+2):** Provides Light Cover vs. ranged attacks.
- **Tough (+1):** The target shield has Toughness 12 (instead of 10).
- **Low Damage (−2):** The target shield inflicts d4 damage.
- **Low Raise Die (−1):** Inflicts only +d4 damage on a raise.
- **Low Penetration (−1):** AP −1.

**Damage:** Str+d4  
**Toughness:** 12  
**Bulk:** 1  
**Purchase Tier:** Costly  
**Abilities:** 2/2`),
    notes:"",price:4200,minStr:"",parry:1,cover:2,actions:{trait:"Fighting",additional:{
      bash:{name:"Shield Bash Damage",type:"damage",override:"@str+d4"}
    }}
  },{group:"Shields",meta:{purchaseTier:"Costly",objectToughness:12},flags:{[GRID]:{item:{bulk:{value:"1"}}}}});
  const useId = "strike01";
  item("equipment","Manablade Accumulator","consumable",{
    description:"<p>Tracks the manablade’s ten charges. Record a charge after a successful manablade attack. Replace the accumulator when empty.</p>",
    charges:{charges:[{id:useId,sort:0,name:"Record Successful Strike",value:10,max:10,rechargeType:"finite",rechargeAmount:""}]},
    destroyOnEmpty:false
  },{group:"Mana-Tech",flags:{[USABLES]:{shared:false,useConfig:{
    [useId]:{cost:1,separate:true,description:"Record one successful manablade attack."}},
    uses:{[useId]:{strike:{type:"note",note:"<p>One manablade charge was expended. A depleted manablade is unusable.</p>"}}}
  }}});
}
