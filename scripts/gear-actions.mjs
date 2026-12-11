import {ID, POWERS, TEMPLATES, dialog, effectData, escape, flag, post, report, selectedTargets, skill} from "./shared.mjs";
import {authority, clock, gearOwner, gearQueue, gearState, now, runningSeconds, writeGear} from "./gear-state.mjs";
import {configureGear, gearConfiguration, gearConfigurationView} from "./gear-configuration.mjs";
import {loaderEffect, toggleLoader} from "./cargo-loader.mjs";
import {COMBAT, isSwitchedOn, switchGear, usesNativeToggle} from "./gear-toggle.mjs";
import {expendGear} from "./gear-consumption.mjs";
import {heal, rollResult} from "./healing.mjs";

const actions = {
  "hooligan-tool": [["pry","Pry with Strength"],["prySmarts","Pry with Smarts"]],
  "bolt-cutter": [["cut","Cut restraint · Strength"]],
  "safecracker-kit": [["quiet","Attempt quiet opening"],["loud","Attempt destructive opening · +2"]],
  handcuffs:[["cuffs","Break cuffs · Strength −5"]],
  "rebreather":[["airborne","Resist an airborne hazard"],["air","Start or stop tank air"],["fillAir","Refill tank"]],
  "breathing-mask":[["airborne","Resist an airborne hazard"]],
  "glide-suit":[["glide","Roll Athletics to land"]],
  "spec-ops-visor":[["scan","Scan for a designated target"]],
  "crawler-rig":[["climb","Roll Athletics to climb"]],
  "skripachev-counter":[["radiation","Read mana exposure"]],
  "rapid-onset-mana-potion":[["potion","Restore 3 PP"]],
  "combat-mana-potion":[["potion","Drink combat potion"]],
  "slow-acting-mana-potion":[["potion","Apply one hourly +5 PP bonus"]],
  "healing-salve":[["heal","Mundane Healing with salve"],["stabilize","Roll to stabilize · +2"]],
  "mana-tech-mine":[["blast","Roll damage · 5d10, AP 20"]],
  "magical-mine":[["blast","Roll damage · 4d6"],["template","Place Large Burst"]],
  "riot-gas-grenade":[["throw","Place and spend grenade"]],
  "riot-foam-grenade":[["throw","Place and spend grenade"]],
  "smoke-grenade":[["throw","Place and spend grenade"]],
  "stun-grenade":[["throw","Place and spend grenade"]],
  "dissolution-spray":[["dissolve","Dissolve a placed riot foam"]],
  "signal-flares":[["light","Light flare and spend a use"]],
  glowsticks:[["light","Crack glowstick and spend a use"]]
};
const playState = key=>key==="rebreather"?{remaining:43200,activeSince:null}:null;
const potionFlag = "combatManaPotion";
const deviceFlag = flagData=>`flags.${ID}.${flagData}`;
const check = (item,label,attribute,modifier,flags=[]) => item.actor.rollAttribute(attribute,{
  flavour:label,additionalMods:modifier?[{label:item.name,value:modifier}]:[],effectFlags:flags
});
const rollSkill = (item,label,name,modifier=0,flags=[]) => item.actor.rollSkill(skill(item.actor,name)?.id,{
  flavour:label,additionalMods:modifier?[{label:item.name,value:modifier}]:[],effectFlags:flags
});

export function viewGearAction(item) {
  const key = flag(item,"key"), tank = playState(key);
  const uses = item.system.charges?.default;
  const tankState = tank && gearState(item,tank);
  const configuring = Boolean(gearConfiguration(key));
  const loader = key==="cargo-loader";
  const visor = key==="spec-ops-visor";
  const operation = loader && loaderEffect(item);
  const toggle = visor && usesNativeToggle(item);
  const on = visor && (toggle?isSwitchedOn(item):visorSource(item)?.transfer);
  const available = loader ? [["loader",operation?.disabled?"Restore operation":operation?.active || isSwitchedOn(item)?"Stop operation":"Start operation"]]
    : visor ? [["visionToggle",on?"Switch visor off":"Switch visor on"],...actions[key]]
    : configuring ? [["configure","Choose trait"]] : actions[key] ?? [];
  const controls = available.map(([id,label],index)=>({id,label,icon:loader?"fa-power-off":"fa-gear",primary:!index,
    disabled:Number(item.system.quantity)<1}));
  return {title:item.name,badge:"Gear",icon:"fa-toolbox",
    status:Number(item.system.quantity)<1?"Spent":operation?.active || on?"Operating":operation?"Paused":
      tankState?.activeSince!=null && runningSeconds(tankState,now())>0?"Tank air in use":"Ready",
    tone:operation?.active || on || tankState?.activeSince!=null?"on":"off",controls,
    summary:configuring?gearConfigurationView(item):loader?"While worn and operating, sets Strength to d12+6 and base ground Pace to 2. Roll either pincer from Attacks.":
      key.includes("grenade")?"Roll the throw normally. Place the burst at the confirmed point of impact.":undefined,
    meters:uses?[{name:"Uses",value:uses.value,max:uses.max,label:`${uses.value} / ${uses.max}`}]:
      tankState?[{name:"Tank air",value:runningSeconds(tankState,now()),max:tank.remaining,label:clock(runningSeconds(tankState,now()))}]:[],
    footer:key==="slow-acting-mana-potion"?"Use when the GM confirms an eligible regeneration hour. The source leaves the dose’s duration open.":
      key==="rebreather"?"Only run the tank when the atmosphere lacks breathable air. Filtering an atmosphere uses no tank time.":undefined};
}

const visorSource = item => item.effects.find(effect=>flag(effect,"wornGearRule")==="spec-ops-visor" && !effect.flags[COMBAT]?.gearToggleEffect);

async function chooseTrait(item,destructive) {
  const actor = item.actor;
  const skills = actor.itemTypes.skill.map(entry=>[`s:${entry.id}`,entry.name]);
  const attributes = Object.keys(actor.system.attributes).map(name=>[`a:${name}`,name[0].toUpperCase()+name.slice(1)]);
  const options = [...skills,...attributes].sort((a,b)=>a[1].localeCompare(b[1]));
  const trait = await dialog().prompt({window:{title:"Safecracker Kit"},
    content:`<p>${destructive?"Destructive entry leaves signs of tampering.":"Choose the trait the GM called for."}</p>
      <label>Trait <select name="trait">${options.map(([id,label])=>`<option value="${id}">${escape(label)}</option>`).join("")}</select></label>`,
    ok:{label:"Roll",callback:(_event,button)=>button.form.elements.trait.value},rejectClose:false});
  if (!trait) return;
  const [kind,id] = trait.split(":");
  const configuration = {flavour:destructive?"Destructive safecracking":"Quiet safecracking",
    additionalMods:destructive?[{label:item.name,value:2}]:[]};
  return kind==="a"?actor.rollAttribute(id,configuration):actor.rollSkill(id,configuration);
}

function availablePools(actor) {
  const entries = Object.values(actor.flags[POWERS]?.spellcastingEntries ?? {});
  return Object.entries(actor.system.powerPoints).filter(([id,entry])=>entry.max>0 && !entries.some(e=>e.arcane===id && e.noPowerPoints));
}

async function choosePool(actor,itemName) {
  const pools = availablePools(actor);
  if (!pools.length) throw new Error("The actor has no casting entry with Power Points.");
  if (pools.length===1) return pools[0][0];
  return dialog().prompt({window:{title:itemName},
    content:`<label>Casting pool <select name="pool">${pools.map(([id,pool])=>
      `<option value="${escape(id)}">${escape(id)} (${pool.value} / ${pool.max})</option>`).join("")}</select></label>`,
    ok:{label:"Drink potion",callback:(_event,button)=>button.form.elements.pool.value},rejectClose:false});
}

async function restorePP(actor,pool,points) {
  const existing = actor.system.powerPoints[pool];
  if (!existing?.max) return;
  const gained = Math.max(0,Math.min(points,existing.max-existing.value));
  if (gained) {
    const pools = foundry.utils.deepClone(actor._source.system.powerPoints);
    pools[pool].value = existing.value+gained;
    await actor.update({"system.powerPoints":pools});
  }
  await post(actor,`<p>Restored <strong>${gained} Power Points</strong> to ${escape(pool)}.</p>`);
}

async function drink(item) {
  const actor = item.actor;
  const key = flag(item,"key");
  const pool = await choosePool(actor,item.name);
  if (!pool) return;
  await gearQueue(actor.uuid,async()=>{
    if (key==="combat-mana-potion") {
      const combat = game.combat, combatant = combat?.combatant;
      if (!combat?.started || combatant?.actor?.uuid!==actor.uuid) throw new Error("Drink this potion on the character’s current combat turn.");
      if (actor.effects.some(effect=>effect.active && flag(effect,potionFlag)?.combat===combat.uuid)) {
        throw new Error("A combat mana potion is already restoring this character’s Power Points.");
      }
      const source = effectData(item.name,{description:"<p>Power Points return at the end of this turn and the next.</p>",
        metadata:{[potionFlag]:{combat:combat.uuid,combatant:combatant.id,pool,stage:0,lastRound:null}}});
      const [effect] = await actor.createEmbeddedDocuments("ActiveEffect",[source]);
      try { await expendGear(item); }
      catch (error) { await effect.delete(); throw error; }
      return;
    }
    await expendGear(item);
    await restorePP(actor,pool,key==="rapid-onset-mana-potion"?3:5);
  });
}

async function placeAndSpend(item,shape) {
  const templates = game.modules.get(TEMPLATES).api;
  await gearQueue(item.actor.uuid,async()=>{
    gearOwner(item);
    const existing = await templates.placeTemplate(item,shape);
    if (!existing?.uuid) return;
    try { await expendGear(item); }
    catch (error) { if (existing.isOwner) await existing.delete(); throw error; }
  });
}

async function blast(item) {
  const heavy = flag(item,"key")==="mana-tech-mine";
  const roll = new CONFIG.Dice.DamageRoll(heavy?"5d10x":"4d6x");
  roll.ap = heavy?20:0;
  roll.isHeavyWeapon = heavy;
  roll.setRollType("damage");
  await roll.evaluate();
  return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item.actor}),flavor:item.name});
}

export async function useGearAction(item,action) {
  const actor = gearOwner(item);
  switch (action) {
    case "pry": return check(item,"Pry open","strength",2,["prying"]);
    case "prySmarts": return check(item,"Pry open","smarts",2,["prying"]);
    case "cut": return check(item,"Cut chain, lock, or cable","strength",2,["cut-restraint"]);
    case "quiet": case "loud": return chooseTrait(item,action==="loud");
    case "cuffs": {
      const roll = await check(item,"Break handcuffs","strength",-5,["break-restraint"]);
      if (roll && (await rollResult(roll)).success) return gearQueue(actor.uuid,()=>expendGear(item));
      return;
    }
    case "airborne": return check(item,"Resist an airborne hazard","vigor",0,["airborne-hazard"]);
    case "air": case "fillAir": return gearQueue(actor.uuid,async()=>{
      const state = gearState(item,playState("rebreather"));
      const remaining = runningSeconds(state,now());
      if (action==="fillAir") return writeGear(item,playState("rebreather"));
      if (!remaining) throw new Error("Refill the air tank before using it.");
      return writeGear(item,{remaining,activeSince:state.activeSince===null?now():null});
    });
    case "glide": {
      const roll = await rollSkill(item,"Glide suit · Land","Athletics",0,["gliding","landing"]);
      if (roll && !(await rollResult(roll)).success) {
        const damage = new CONFIG.Dice.DamageRoll("3d6x"); damage.setRollType("damage");
        await damage.evaluate();
        await damage.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:"Glide suit · Hard landing"});
      }
      return;
    }
    case "visionToggle": {
      if (usesNativeToggle(item)) return switchGear(item);
      const source = visorSource(item);
      if (!source) throw new Error("The visor is missing its Sense effect.");
      return source.update({transfer:!source.transfer});
    }
    case "scan": {
      if (!game.modules.get("swade-better-effects").api.getFlags(actor).includes("allods-visor")) {
        throw new Error("Wear and switch on the Spec Ops Visor before scanning.");
      }
      return rollSkill(item,"Spec Ops Visor · Scan","Notice",0,["visor-scan"]);
    }
    case "climb": return rollSkill(item,"Crawler Rig · Climb","Athletics",0,["climbing"]);
    case "loader": return toggleLoader(item);
    case "configure": return configureGear(item);
    case "radiation": return post(actor,`<p><strong>Skripachev counter:</strong> ${Number(flag(actor,"manaRads") ?? 0).toFixed(2)} mRads recorded on the bearer. Check nearby sources with the GM.</p>`);
    case "potion": return drink(item);
    case "heal": return heal("mundane",actor,selectedTargets(),{salve:item});
    case "stabilize": {
      const roll = await rollSkill(item,"Stabilize with healing salve","Healing",2,["medical","stabilize"]);
      if (roll) await gearQueue(actor.uuid,()=>expendGear(item));
      return;
    }
    case "blast": return gearQueue(actor.uuid,async()=>{
      gearOwner(item);
      await expendGear(item);
      await blast(item);
    });
    case "template": return game.modules.get(TEMPLATES).api.placeTemplate(item,"large");
    case "throw": return placeAndSpend(item,"medium");
    case "light": return placeAndSpend(item,flag(item,"key")==="signal-flares"?"large":"medium");
    case "dissolve": {
      const regions = canvas.scene?.regions.filter(region=>flag(region,"gearTemplate")?.key==="riot-foam-grenade" && region.isOwner) ?? [];
      if (!regions.length) throw new Error("A GM with a placed riot foam template can remove it.");
      const id = await dialog().prompt({window:{title:"Dissolution Spray"},
        content:`<label>Riot foam <select name="foam">${regions.map(region=>`<option value="${region.id}">${escape(region.name)}</option>`).join("")}</select></label>`,
        ok:{label:"Dissolve foam",callback:(_event,button)=>button.form.elements.foam.value},rejectClose:false});
      if (id) await canvas.scene.regions.get(id)?.delete();
      return;
    }
  }
}

async function finishPotionTurn(combat,previous,current) {
  if (!previous?.combatantId || current.round<previous.round ||
      current.round===previous.round && current.turn<=previous.turn) return;
  const combatant = combat.combatants.get(previous.combatantId), actor = combatant?.actor;
  if (!actor || !authority(actor)) return;
  return gearQueue(actor.uuid,async()=>{
    const effect = actor.effects.find(effect=>effect.active && flag(effect,potionFlag)?.combat===combat.uuid &&
      flag(effect,potionFlag).combatant===combatant.id);
    const grant = flag(effect,potionFlag);
    if (!grant || grant.lastRound===previous.round) return;
    const dice = await new Roll("1d4").evaluate();
    await dice.toMessage({speaker:ChatMessage.getSpeaker({actor}),flavor:"Combat mana potion"});
    await restorePP(actor,grant.pool,grant.stage===0?dice.total:Math.max(1,dice.total-1));
    if (grant.stage===0) await effect.setFlag(ID,potionFlag,{...grant,stage:1,lastRound:previous.round});
    else await effect.delete();
  });
}

const dispersal = new Set(["riot-gas-grenade","smoke-grenade"]);
const illumination = {"signal-flares":1800,glowsticks:21600};
const templateKeys = new Set([...dispersal,...Object.keys(illumination),"riot-foam-grenade","stun-grenade"]);

async function trackTemplate(region,item,key) {
  const combat = game.combats.find(combat=>combat.started && combat.scene?.id===region.parent.id);
  const seconds = illumination[key];
  const data = {key,lastRound:combat?.round ?? 0,expires:seconds ? now()+seconds : null};
  await region.update({name:item.name,[deviceFlag("gearTemplate")]:data});
  if (!seconds || !region.parent.regions.has(region.id)) return;
  const shape = region.shapes[0];
  if (!shape || !Number.isFinite(shape.x) || !Number.isFinite(shape.y)) return;
  const flare = key==="signal-flares";
  await region.parent.createEmbeddedDocuments("AmbientLight",[{
    x:shape.x,y:shape.y,levels:[...region.levels],config:{bright:flare?3:0,dim:flare?6:2,
      color:flare?"#ffd274":"#9cf5b7",alpha:.35},
    [deviceFlag("lightRegion")]:region.id
  }]);
}

function removeVisorIllumination(actor,_skill,_roll,modifiers) {
  if (!game.modules.get("swade-better-effects").api.getFlags(actor).includes("allods-visor")) return;
  const labels = ["SWADE.Illumination","SWADE.Dim","SWADE.Dark","SWADE.PitchDark","Illumination","Dim Light","Darkness","Pitch Darkness"];
  const penalties = new Set(labels.flatMap(label=>[label,game.i18n.localize(label)]).map(label=>label.toLowerCase()));
  for (let i=modifiers.length-1;i>=0;i--) {
    if (Number(modifiers[i].value)<0 && penalties.has(String(modifiers[i].label).toLowerCase())) modifiers.splice(i,1);
  }
}

export function installGearActions() {
  Hooks.on("swadePreRollSkill",removeVisorIllumination);
  Hooks.on("combatTurnChange",(combat,previous,current)=>void finishPotionTurn(combat,previous,current).catch(report));
  Hooks.on("deleteCombat",(combat,_options,userId)=>{
    if (userId!==game.user.id) return;
    const actors = new Set(combat.combatants.map(entry=>entry.actor).filter(Boolean));
    for (const actor of actors) for (const effect of actor.effects) {
      if (flag(effect,potionFlag)?.combat===combat.uuid) void effect.delete().catch(report);
    }
  });
  Hooks.on("createRegion",(region)=>{
    if (!game.user.isActiveGM) return;
    const origin = region.getFlag("swade","origin");
    const item = origin && foundry.utils.fromUuidSync(origin), key = flag(item,"key");
    if (!templateKeys.has(key)) return;
    void trackTemplate(region,item,key).catch(report);
  });
  Hooks.on("deleteRegion",region=>{
    if (!game.user.isActiveGM || !illumination[flag(region,"gearTemplate")?.key]) return;
    const ids = region.parent.lights.filter(light=>flag(light,"lightRegion")===region.id).map(light=>light.id);
    if (ids.length) void region.parent.deleteEmbeddedDocuments("AmbientLight",ids).catch(report);
  });
  Hooks.on("updateCombat",(combat,changes)=>{
    if (!game.user.isActiveGM || !combat.started || !changes.round || !combat.scene) return;
    for (const region of combat.scene.regions) {
      const saved = flag(region,"gearTemplate");
      if (!dispersal.has(saved?.key) || saved.lastRound>=combat.round) continue;
      void gearQueue(region.uuid,async()=>{
        if (flag(region,"gearTemplate")?.lastRound>=combat.round || !region.parent.regions.has(region.id)) return;
        await region.setFlag(ID,"gearTemplate.lastRound",combat.round);
        const result = await new Roll("1d6").evaluate();
        await result.toMessage({flavor:`${region.name} · ${result.total===6?"Disperses":"Remains"}`});
        if (result.total===6) await region.delete();
      }).catch(report);
    }
  });
  Hooks.on("updateWorldTime",()=>{
    if (!game.user.isActiveGM) return;
    for (const scene of game.scenes) for (const region of scene.regions) {
      const end = flag(region,"gearTemplate")?.expires;
      if (end!=null && now()>=end) void region.delete().catch(report);
    }
  });
}
