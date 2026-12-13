import {adjacentTokens, hasCombatEdge} from "../../swade-better-combat/scripts/combat-positions.mjs";
import {wieldsTwoMeleeWeapons} from "../../swade-better-combat/scripts/melee-advantages.mjs";
import {EFFECTS, GRID, flag, slug} from "./shared.mjs";

const unarmed = item=>!item || item.flags?.[GRID]?.naturalWeapon || item.system.isNaturalWeapon ||
  /^(?:unarmed(?:-attack|-strike)?|fists?)$/.test(slug(item.system.swid || item.name));

export function installCombatEdges() {
  Hooks.on("swadeBetterCombatWeaponHands",(item,hands)=>{
    const profile = flag(item,"equipment");
    if (profile?.twoHanded || profile?.handed && profile.handed!=="bastard") hands.twoHanded = true;
  });
  Hooks.on("swadeBetterEffectsCollectActorRules",(actor,_item,rules)=>{
    if (!hasCombatEdge(actor,"street-fighter")) return;
    for (let index=rules.length-1;index>=0;index--) {
      const rule = rules[index];
      if (rule.selector==="target-roll:gangUpDefend" && slug(rule.label)==="street-fighter" && Number(rule.value)===-99) rules.splice(index,1);
    }
  });
  Hooks.on("swadeBetterCombatTargetDefense",({origin,target,item,kind,meleeReach,useParry},defense)=>{
    const actor = target.actor;
    const shields = actor.itemTypes.shield ?? [];
    const weapons = actor.itemTypes.weapon ?? [];
    if (useParry && hasCombatEdge(actor,"street-fighter") &&
        !weapons.some(weapon=>weapon.isReadied && !unarmed(weapon)) && !shields.some(shield=>shield.isReadied)) defense.adjustment++;
    if (useParry && hasCombatEdge(actor,"two-weapons-fighter") && wieldsTwoMeleeWeapons(actor)) defense.adjustment++;
    if (kind==="melee" && origin && hasCombatEdge(actor,"close-fighting") && !unarmed(item) &&
        !/\b(knife|dagger|shiv|brass knuckles)\b/i.test(item.name) &&
        !game.modules.get(EFFECTS).api.getFlags(item).includes("small-weapon") && adjacentTokens(origin,target)) {
      defense.adjustment += 1+(meleeReach ?? 0);
    }
    if (origin?.actor && hasCombatEdge(actor,"scamper") && !actor.statuses.has("distracted") && !actor.statuses.has("stunned") &&
        Number(origin.actor.system.stats.size)>Number(actor.system.stats.size)) defense.adjustment += 2;
  });
  Hooks.on("swadeBetterCombatGangUpRelief",(target,relief)=>{
    const actor = target?.actor;
    if (hasCombatEdge(actor,"street-fighter")) relief.value = Infinity;
    else if (hasCombatEdge(actor,"two-weapons-fighter") && wieldsTwoMeleeWeapons(actor)) relief.value += 2;
  });
  Hooks.on("swadeBetterCombatAttackModifiers",({actor,kind,skillId,item,options},modifiers)=>{
    if (options.effectFlags?.some(flag=>["support","test"].includes(flag))) return;
    if (kind==="melee" && skillId==="fighting" && hasCombatEdge(actor,"two-weapons-fighter") && wieldsTwoMeleeWeapons(actor)) {
      modifiers.push({label:"Two Weapons Fighter",value:1});
    }
    const ancestry = flag(actor.ancestry,"key");
    if (["minotaur","ogre"].includes(ancestry) && item?.type==="weapon" && !unarmed(item)) {
      const tags = game.modules.get(EFFECTS).api.getFlags(item);
      if (tags.includes("small-equipment") || tags.includes("standard-sized-equipment")) {
        modifiers.push({label:"Big · Unsuitable Equipment",value:-2});
      }
    }
  });
}
