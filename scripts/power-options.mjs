import {POWERS, TEMPLATES, effectData, flag, rollFlag, row, slug} from "./shared.mjs";

const choice = (id,label,cost,changes=[])=>({id,label,cost,changes});
const modifier = (id,name,description,options)=>({id,name,description:`<p>${description}</p>`,options});
const damage = count=>[{id:`damage-${count}`,type:"addDamageDice",enabled:true,system:{formula:`${count}d6x`}}];
const castEffect = (id,data,duration)=>[{id,type:"addEffect",enabled:true,system:{application:"chat",mode:"add",
  effects:[data],duration}}];
export const weaponPowers = {
  bolt:{name:"Bolt",rank:"Novice",pp:1,range:"Smarts × 2",
    description:"Strike a target with magical energy. Cover, Illumination, and other applicable penalties affect activation. There are no Range penalties within its maximum range."},
  blast:{name:"Blast",rank:"Seasoned",pp:3,range:"Smarts × 2",shapes:["medium"],
    description:"Create an explosion in a Medium Blast Template. Roll damage for the targets in the area."},
  burst:{name:"Burst",rank:"Novice",pp:2,range:"Cone or Stream Template",shapes:["cone","stream"],
    description:"Project a Cone or Stream Template from the caster. Choose lethal or nonlethal damage before resolving it."}
};

export const powerKey = power=>slug(power?.system.swid || power?.name);
export function isAllodsPower(item) {
  if (item?.type!=="power") return false;
  if (flag(item,"automation")?.cast) return true;
  return Boolean(item.actor?.itemTypes.edge?.some(edge=>flag(edge,"background") &&
    (!item.system.arcane || Object.values(item.actor.flags[POWERS]?.spellcastingEntries ?? {})
      .some(entry=>entry.arcane===item.system.arcane && entry.sources?.includes(edge.id)))));
}

export function weaponModifiers(key) {
  const spell = weaponPowers[key];
  if (!spell) return [];
  const options = [modifier("allods-damage","Damage",`Increase ${spell.name} to 3d6 or choose its Epic upgrade for 4d6 and Heavy Weapon. Add the ordinary raise die when earned.`,[
    choice("damage","3d6",2,damage(1)),choice("greater",`Greater ${spell.name} · 4d6 Heavy`,4,damage(2))
  ])];
  if (key==="blast") options.push(modifier("allods-blast-area","Area Effect","Choose a smaller or larger Blast Template.",[
    choice("small","Small Blast",0),choice("large","Large Blast",1)
  ]));
  if (key==="burst") options.push(modifier("allods-push","Push","Move affected creatures away from the source. Roll 2d6″, or d4″ for a Large or larger creature.",[choice("push","Push targets",1)]));
  if (key!=="bolt") return options;
  return [...options,
    modifier("allods-rof","Rate of Fire","Epic. Roll two arcane skill dice and a single Wild Die if entitled. No Recoil.",[choice("2","Rate of Fire 2",2)]),
    modifier("allods-disintegrate","Disintegrate","Epic. Request Vigor if the damage Incapacitates a creature. Objects may take acing and raise damage. Double enchanted objects’ Hardness.",[choice("disintegrate","Disintegrate",2)]),
    modifier("allods-additional-targets","Additional Targets","Extend the cast to extra targets. The Allods Staff of Power lists two additional targets at a total cost of 5 PP.",[
      choice("1","One additional target",2),choice("2","Two additional targets",4)
    ])];
}

export function weaponTemplate(key) {
  const shapes = weaponPowers[key]?.shapes;
  if (!shapes) return;
  const modifiers = key==="blast" ? [{...weaponModifiers(key).find(entry=>entry.id==="allods-blast-area"),
    options:["small","large"].map((shape,index)=>({...choice(shape,`${shape} Blast`,index),
      changes:[{target:"template",field:"shape",operation:"set",value:shape}]}))}] : [];
  if (key==="blast") modifiers.push({id:"allods-range",name:"Range",options:[2,3].map(multiplier=>({
    ...choice(String(multiplier),`${multiplier===2?"Double":"Triple"} range`,multiplier-1),
    changes:[{id:`blast-range-${multiplier}`,type:"changeTemplate",enabled:true,system:{range:`@sma * ${2*multiplier}`}}]
  }))});
  return {enabled:true,shapes,modifiers,selectTokensOnPlacement:true,expiration:{enabled:false,removeOnPlacement:true},
    ...(key==="blast" && {placementRange:{enabled:true,max:"@sma * 2"}})};
}

function timedEffect(item,id,label,rules) {
  const duration = String(item.system.duration ?? "").trim();
  const match = duration.match(/^(\d+)\s*(rounds?|minutes?|hours?)?$/i);
  const amount = Math.max(1,Number(match?.[1])||1);
  const unit = match?.[2] ? `${match[2].toLowerCase().replace(/s$/,"")}s` : "rounds";
  return castEffect(id,effectData(label,{rules,duration:{value:amount,units:unit,expiry:"turnEnd"},
    metadata:{powerModifier:id,...(/^instant(?:aneous)?$/i.test(duration) && {untilNextTurn:true})}}),
    {enabled:false,amount,unit});
}

export function commonModifiers(item) {
  const key = powerKey(item);
  const area = item.flags?.[TEMPLATES]?.automation?.shapes?.length || Object.values(item.system.templates ?? {}).some(Boolean);
  const range = String(item.system.range ?? "");
  const damaging = Boolean(String(item.system.damage ?? "").trim());
  const resisted = flag(item,"resistance") || ["repel","sanctuary","tremor","weakening-ground","nightmares"].includes(key) ||
    Object.values(item.system.actions?.additional ?? {}).some(action=>action.type==="resist");
  const option = (id,name,description)=>modifier(`allods-${id}`,name,description,[choice(id,name,id==="selective"||id==="change-trapping"?1:2)]);
  const illumination = row("sbe.targetRoll.targetAttack",1,"add",rollFlag("illumination"));
  const common = [
    option("change-trapping","Change Trapping","Declare this cast’s substitute trapping. Use its appropriate damage tag or physical interaction."),
    modifier("allods-glow-shroud","Glow or Shroud","Choose illumination or concealment on the affected creature.",[
      choice("glow","Glow",1,timedEffect(item,"allods-glow","Power Modifier · Glow",[
        row("token.light",{dim:2,bright:0,alpha:.35,color:"#fff0c0"},"override"),row("@Skill{Stealth}[system.die.modifier]",-2),illumination
      ])),
      choice("shroud","Shroud",1,timedEffect(item,"allods-shroud","Power Modifier · Shroud",[
        row("sbe.targetRoll.targetAttack",-1),row("@Skill{Stealth}[system.die.modifier]",1)
      ]))
    ]),
    modifier("allods-pace","Hinder or Hurry","Adjust the target’s base Pace by 2. Like effects do not stack.",[
      choice("hinder","Hinder · −2 Pace",1,timedEffect(item,"allods-hinder","Power Modifier · Hinder",[row("system.pace",-2)])),
      choice("hurry","Hurry · +2 Pace",1,timedEffect(item,"allods-hurry","Power Modifier · Hurry",[row("system.pace",2)]))
    ]),
    option("hasty","Hasty","Cast as a limited free action. Penalties from other actions still apply.")
  ];
  if (damaging) common.push(
    modifier("allods-ap","Armor Piercing","Spend one PP for every 2 points of AP.",
      [2,4,6].map((ap,i)=>choice(String(ap),`AP ${ap}`,i+1))),
    option("heavy","Heavy Weapon","Resolve the attack as Heavy Weapon damage."),
    option("lingering-damage","Lingering Damage","After the target is hit, apply one follow-up roll at the start of its next turn using the base damage one die type lower.")
  );
  if (damaging || resisted) common.push(option("fatigue","Fatigue","After confirming an affected target, apply one Fatigue. This modifier cannot Incapacitate the target."));
  if (range && !/\b(touch|cone|stream|self|personal|sight|special|unlimited)\b/i.test(range) && /\d|smart|casting attribute|spirit|vigour|vigor/i.test(range)) {
    common.push(modifier("allods-range","Range","Multiply this cast’s maximum distance.",[choice("2","Double range",1),choice("3","Triple range",2)]));
  }
  if (area || ["seal","impede"].includes(key)) common.push(option("selective","Selective","Include only the creatures or objects chosen by the caster."));
  return common;
}

const epicEdge = item=>item.actor?.itemTypes.edge?.some(edge=>slug(edge.system.swid)==="epic-mastery" || slug(edge.name)==="epic-mastery");
export function addAllodsModifiers(item,available) {
  if (!isAllodsPower(item)) return;
  const found = new Set(available.flatMap(entry=>[entry.id,slug(entry.name)]));
  const key = powerKey(item);
  for (const entry of [...weaponModifiers(key),...protectionModifiers(key),...commonModifiers(item)]) {
    if (!found.has(entry.id) && !found.has(slug(entry.name))) available.push(entry);
  }
  if (!item.actor || epicEdge(item)) return;
  const gated = new Set(["allods-rof","allods-disintegrate","allods-greater-arcane-protection"]);
  for (let i=available.length-1;i>=0;i--) {
    const entry = available[i];
    if (gated.has(entry.id)) available.splice(i,1);
    else if (entry.id==="allods-damage") available[i] = {...entry,options:entry.options.filter(option=>option.id!=="greater")};
  }
}

export function protectionModifiers(key) {
  if (key!=="arcane-protection") return [];
  return [modifier("allods-protection-recipients","Additional Recipients","Pay for each additional protected recipient.",
    Array.from({length:10},(_,index)=>choice(String(index+1),`${index+1} additional ${index===0?"recipient":"recipients"}`,index+1))),
  modifier("allods-greater-arcane-protection","Greater Arcane Protection","Epic. Increase the protection against hostile powers to 4, or 6 on a raise.",
    [choice("greater","Greater Arcane Protection",2)])];
}

export function attackOptions(options={}) {
  return {ap:Number(options["allods-ap"]) || 0,
    heavy:Boolean(options["allods-heavy"] || options["allods-damage"]==="greater"),
    flags:["allods-disintegrate","allods-fatigue","allods-lingering-damage"].filter(id=>options[id])};
}
