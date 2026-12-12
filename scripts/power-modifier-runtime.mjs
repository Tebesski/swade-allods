import {EFFECTS, ID, POWERS, activeEffects, dialog, effectData, escape, flag, report, queue, slug} from "./shared.mjs";
import {addAllodsModifiers, attackOptions, isAllodsPower, powerKey} from "./power-options.mjs";
import {parseTargetRange, rangeValues} from "../../swade-better-setting/scripts/targeting-range.mjs";
import {changeIntegrity} from "./crafting.mjs";

const pools = new WeakMap();
const listeners = new WeakSet();
const serial = queue();
const runtimeCast = message=>game.modules.get(POWERS).api.getCastContext(message);
const tokenDoc = uuid=>uuid && foundry.utils.fromUuidSync(uuid);
const requestKey = `${ID}.powerModifier`;
const separateCast = new Set(["healing","accelerated-recovery"]);

function doubleCastDice(roll, cast) {
  const pool = roll.terms[0];
  if (!pool?.rolls?.length) return;
  let base = pools.get(pool);
  const rof = Boolean(cast.modifierOptions["allods-rof"]);
  if (!base && !rof) return;
  if (!base) {
    base = {rolls:[...pool.rolls],terms:[...pool.terms],modifiers:[...pool.modifiers]};
    pools.set(pool,base);
  }
  pool.rolls.splice(0,pool.rolls.length,...base.rolls);
  pool.terms.splice(0,pool.terms.length,...base.terms);
  pool.modifiers.splice(0,pool.modifiers.length,...base.modifiers);
  cast.rateOfFire = rof ? 2 : 1;
  if (rof) {
    const extra = Roll.fromData(base.rolls[0].toJSON());
    pool.rolls.splice(1,0,extra);
    pool.terms.splice(1,0,extra.formula);
    pool.modifiers.splice(0,pool.modifiers.length,`kh${Math.min(2,pool.rolls.length)}`);
  }
  roll.resetFormula();
}

export function maximumRange(item, choices) {
  const actor = item.actor;
  const ranges = parseTargetRange(item.system.range,rangeValues(actor));
  return ranges?.length===1 ? ranges[0]*(Number(choices["allods-range"])||1) : null;
}

function prepareNativeCast(app,cast) {
  const item = app.ctx.item;
  if (!isAllodsPower(item)) return;
  if (powerKey(item)==="bolt") doubleCastDice(app.ctx.roll,cast);
  cast.maximumRange = maximumRange(item,cast.modifierOptions);
  cast.limitedFreeAction = Boolean(cast.modifierOptions["allods-hasty"]);
  if (!cast.noPP && !item.system.innate && !separateCast.has(powerKey(item))) cast.pointsCost = app.sbsCastingTotal;
}

function validateTargets(item,cast) {
  if (!canvas.ready || !canvas.scene) return;
  const targets = [...game.user.targets].map(token=>token.document);
  const key = powerKey(item);
  if (key==="bolt" || key==="arcane-protection") {
    const more = key==="bolt" ? cast.modifierOptions["allods-additional-targets"] : cast.modifierOptions["allods-protection-recipients"];
    const limit = Math.max(cast.rateOfFire ?? 1,1+(Number(more)||0));
    if (targets.length>limit) return `${item.name} can affect up to ${limit} ${limit===1?"target":"targets"} with the selected modifiers.`;
  }
  if (!cast.maximumRange || key==="blast" || (key!=="bolt" && !cast.modifierOptions["allods-range"])) return;
  const source = item.actor.token ?? item.actor.getActiveTokens(false,true).find(token=>token.object?.controlled)
    ?? item.actor.getActiveTokens(false,true)[0];
  if (!source || !source.parent?.grid) return;
  const units = String(source.parent.grid.units ?? "").trim().toLowerCase();
  const scale = /^(yd|yds|yards?)$/.test(units) ? 2 : /^(ft|feet|foot)$/.test(units) ? 6 : /^(m|meters?|metres?)$/.test(units) ? 1.8288 : 1;
  const outside = targets.filter(target=>target.parent===source.parent && target.level===source.level &&
    source.parent.grid.measurePath([source.getCenterPoint(),target.getCenterPoint()]).distance>cast.maximumRange*scale);
  if (outside.length) return `${outside.map(target=>target.name).join(", ")} exceeds ${item.name}’s ${cast.maximumRange}″ maximum range.`;
}

function bindCastDialog(app,root) {
  const item = app.ctx?.item, roll = app.ctx?.roll;
  const cast = roll?.terms[0]?.options?.sbpPowerCast;
  if (!cast || !isAllodsPower(item)) return;
  const panel = root.querySelector(".sbs-casting-modifiers");
  if (panel && !panel.querySelector(".allods-cast-details")) {
    const hints = [cast.maximumRange && `Maximum range ${cast.maximumRange}″`,
      cast.rateOfFire===2 && "Two attack dice · no Recoil",cast.limitedFreeAction && "Limited free action"];
    const summary = document.createElement("p"); summary.className = "allods-cast-details hint";
    summary.textContent = hints.filter(Boolean).join(" · ");
    if (summary.textContent) panel.append(summary);
  }
  if (panel && cast.modifierOptions["allods-change-trapping"] && !panel.querySelector("input[name=allodsTrapping]")) {
    const label = document.createElement("label"); label.textContent = "Trapping for this cast ";
    const input = document.createElement("input"); input.name = "allodsTrapping"; input.maxLength = 60;
    input.value = cast.trapping ?? "";
    input.addEventListener("input",()=>{cast.trapping=slug(input.value);});
    label.append(input); panel.append(label);
  }
  if (listeners.has(root)) return;
  listeners.add(root);
  root.addEventListener("submit",event=>{
    const error = cast.pointsCost!=null && !item.canExpendResources(cast.pointsCost) ? "The casting pool cannot pay for the selected modifiers."
      : cast.modifierOptions["allods-change-trapping"] && !cast.trapping ? "Enter a trapping for this cast."
      : validateTargets(item,cast);
    if (!error) return;
    event.preventDefault(); event.stopImmediatePropagation(); ui.notifications.warn(error);
  },true);
}

async function payForCast(message,userId) {
  const cast = runtimeCast(message);
  if (userId!==game.user.id || !cast?.id || !Number.isFinite(cast.pointsCost)) return;
  const item = tokenDoc(cast.itemUuid), actor = item?.actor;
  if (!actor?.isOwner || actor.uuid!==cast.actorUuid || !isAllodsPower(item)) return;
  const pool = item.system.arcane || "general";
  await serial(actor.uuid,async()=>{
    const processed = flag(actor,"paidPowerCasts") ?? [];
    if (processed.includes(cast.id)) return;
    const source = actor._source.system.powerPoints[pool];
    if (!source) return;
    const cost = cast.successes ? cast.pointsCost : Math.min(1,cast.pointsCost);
    if (cost>source.value) ui.notifications.warn(`Review the Power Point expenditure for ${item.name}.`);
    await actor.update({[`system.powerPoints.${pool}.value`]:Math.max(0,source.value-cost),
      [`flags.${ID}.paidPowerCasts`]:[...processed.slice(-99),cast.id]});
  });
}

export function lingeringFormula(formula) {
  const sides = [4,6,8,10,12];
  const match = String(formula ?? "").trim().match(/^(\d+)d(4|6|8|10|12)x?$/i);
  if (!match) return;
  const [,count,die] = match;
  return Number(die)===4 ? `${count}d4x - 2` : `${count}d${sides[sides.indexOf(Number(die))-1]}x`;
}

async function rollFollowUp(actor,token,pending) {
  const source = tokenDoc(pending.caster);
  const item = tokenDoc(pending.item);
  const roll = new CONFIG.Dice.DamageRoll(pending.formula);
  roll.ap = pending.ap;
  roll.isHeavyWeapon = pending.heavy;
  roll.setRollType("damage");
  game.modules.get(EFFECTS).api.tagRoll(roll,["arcane","lingering-damage"],{actor:item?.actor ?? actor,item,token:source,targetUuids:token?[token.uuid]:[]});
  await roll.evaluate();
  return roll.toMessage({speaker:ChatMessage.getSpeaker({actor:item?.actor ?? actor,token:source}),
    flavor:`${item?.name ?? "Power"} · Lingering Damage`,whisper:pending.whisper,blind:pending.blind});
}

const actions = {
  fatigue:"Apply Fatigue", "lingering-damage":"Schedule Lingering Damage", disintegrate:"Request Disintegrate Vigor",push:"Roll Push Distance"
};

async function disintegrateObject(message,item,cast) {
  if (!game.user.isGM) return;
  const actors = [item.actor,...Array.from(game.user.targets,token=>token.actor)];
  const objects = [...new Set([...game.items,...actors.flatMap(actor=>actor?.items.contents ?? [])])]
    .filter(object=>object.isOwner && flag(object,"integrity")?.value>0);
  if (!objects.length) throw new Error("Set up Object Integrity on a world item or an item belonging to a targeted actor.");
  const form = await dialog().prompt({window:{title:"Disintegrate Object"},content:`<label>Object <select name="object">${objects.map(object=>
    `<option value="${object.uuid}">${escape(object.name)}${object.actor?` · ${escape(object.actor.name)}`:""}</option>`).join("")}</select></label>
    <label><input name="enchanted" type="checkbox"> Enchanted object · double Hardness</label>
    <label><input name="raised" type="checkbox" ${cast.raises>0?"checked":""}> Include bonus damage for the chosen bolt’s raise</label>`,
    ok:{label:"Roll and record damage",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
  if (!form) return;
  const object = objects.find(entry=>entry.uuid===form.get("object"));
  if (!object) return;
  await serial(`${message.uuid}:${object.uuid}`,async()=>{
    if (flag(message,"disintegratedObjects")?.includes(object.uuid) || !flag(object,"integrity")?.value) return;
    const base = game.modules.get(POWERS).api.getPowerDamageOptions(message)?.formula;
    if (!base) throw new Error("This cast has no damage formula.");
    const acing = base.replace(/\b(\d*d\d+)(?![\dx])/gi,"$1x");
    const roll = await new Roll(acing+(form.has("raised")?" + 1d6x":""),item.actor.getRollData()).evaluate();
    await changeIntegrity(object,roll.total,{hardnessMultiplier:form.has("enchanted")?2:1});
    const broken = !flag(object,"integrity").value;
    await message.setFlag(ID,"disintegratedObjects",[...flag(message,"disintegratedObjects") ?? [],object.uuid]);
    await roll.toMessage({speaker:message.speaker,whisper:message.whisper,blind:message.blind,
      flavor:`Disintegrate · ${escape(object.name)}${broken?" · disintegrated":""}`});
  });
}

async function applyFollowUp({messageId,tokenUuid,action},user) {
  const message = game.messages.get(messageId), token = tokenDoc(tokenUuid), actor = token?.actor;
  const cast = message && runtimeCast(message);
  const item = tokenDoc(cast?.itemUuid);
  if (!cast || !isAllodsPower(item) || !actor?.isOwner || (!user.isGM && !item.actor?.testUserPermission(user,"OWNER")) ||
      (!user.isGM && (token.hidden || token.parent.id!==user.viewedScene || message.blind ||
        message.whisper.length && !message.whisper.includes(user.id) && user.id!==message.author.id)) ||
      !Object.hasOwn(actions,action) || !cast.modifierOptions?.[`allods-${action}`] || !cast.successes) throw new Error("This power modifier is unavailable.");
  const targetPath = `${action}.${token.id}`;
  await serial(`${message.uuid}:${token.uuid}`,async()=>{
    if (flag(message,"powerFollowUps")?.[action]?.[token.id]) return;
    if (action==="fatigue") {
      const fatigue = actor.system.fatigue;
      if (fatigue.value<fatigue.max) await actor.update({"system.fatigue.value":fatigue.value+1});
    }
    if (action==="disintegrate") {
      if (!actor.statuses.has("incapacitated")) throw new Error("Resolve the Bolt damage and confirm Incapacitation first.");
      const api = game.modules.get(EFFECTS).api;
      await api.postApplicationRequest(api.buildRollRequest({trait:"vigor",tn:4,flags:["disintegrate","power-resistance"]}),
        {actor,token,name:"Disintegrate · failure turns the target to dust",whisper:message.whisper});
    }
    if (action==="lingering-damage") {
      const formula = lingeringFormula(item.system.damage);
      if (!formula) throw new Error("The GM must specify a follow-up formula for this damage expression.");
      const {ap,heavy} = attackOptions(cast.modifierOptions);
      const pending = {formula,ap,heavy,item:item.uuid,caster:message.speaker.scene && game.scenes.get(message.speaker.scene)?.tokens.get(message.speaker.token)?.uuid,
        whisper:[...message.whisper],blind:message.blind,target:token.uuid};
      const combat = game.combats.find(combat=>combat.started && combat.combatants.some(entry=>entry.token?.uuid===token.uuid));
      if (combat) {
        await actor.createEmbeddedDocuments("ActiveEffect",[{...effectData(`${item.name} · Lingering Damage`,{
          metadata:{powerLingering:{...pending,combat:combat.uuid,round:combat.round,turn:combat.turn}}}),img:item.img}]);
      } else await rollFollowUp(actor,token,pending);
    }
    if (action==="push") {
      const formula = (actor.system.stats.size ?? 0)>=4 ? "1d4" : "2d6";
      const roll = await new Roll(formula).evaluate();
      await roll.toMessage({speaker:message.speaker,whisper:message.whisper,blind:message.blind,flavor:`Burst · Push ${escape(token.name)} (inches)`});
    }
    if (message.isOwner) await message.setFlag(ID,`powerFollowUps.${targetPath}`,true);
  });
}

function renderFollowUps(message,root) {
  const cast = runtimeCast(message), item = tokenDoc(cast?.itemUuid);
  if (!message.isContentVisible || !isAllodsPower(item) || !item.actor?.isOwner || !cast.successes) return;
  const choices = Object.entries(actions).filter(([action])=>cast.modifierOptions?.[`allods-${action}`]);
  const content = root.querySelector(".message-content");
  if (!choices.length || !content || content.querySelector(".allods-power-follow-ups")) return;
  const group = document.createElement("div"); group.className = "card-buttons allods-power-follow-ups";
  for (const [action,label] of choices) {
    const button = document.createElement("button"); button.type = "button"; button.textContent = label;
    group.append(button);
    button.addEventListener("click",async()=>{
      button.disabled = true;
      try {
        const targets = new Set([...message.flags[EFFECTS]?.context?.targetUuids ?? [],...game.user.targets].map(target=>typeof target==="string"?target:target.document.uuid));
        const tokens = [...targets].map(tokenDoc).filter(token=>token?.actor && (!token.hidden || game.user.isGM || token.isOwner));
        if (!tokens.length) throw new Error("Target a recipient confirmed to be affected by this power.");
        const picked = await dialog().prompt({window:{title:label},content:`<p>Confirm this recipient was affected. Outside combat, roll lingering damage when its next turn would start.</p>
          <label>Recipient <select name="recipient">${tokens.map(token=>`<option value="${token.uuid}">${escape(token.name)}</option>`).join("")}</select></label>`,
          ok:{label,callback:(_event,button)=>button.form.elements.recipient.value},rejectClose:false});
        if (!picked) return;
        const data = {messageId:message.id,tokenUuid:picked,action};
        if (game.user.isGM) await applyFollowUp(data,game.user);
        else if (game.users.activeGM) await game.users.activeGM.query(requestKey,data);
        else throw new Error("An active GM is required to resolve power follow-ups.");
      } catch (error) { report(error); }
      finally { button.disabled = false; }
    });
  }
  if (game.user.isGM && cast.modifierOptions?.["allods-disintegrate"]) {
    const button = document.createElement("button"); button.type = "button"; button.textContent = "Disintegrate Object";
    group.append(button);
    button.addEventListener("click",()=>{
      button.disabled = true;
      void disintegrateObject(message,item,cast).catch(report).finally(()=>{button.disabled=false;});
    });
  }
  content.append(group);
}

export function installPowerModifiers() {
  Hooks.on("swadeBetterPowersCollectModifiers",addAllodsModifiers);
  Hooks.on("swadeBetterPowersPrepareCast",prepareNativeCast);
  Hooks.on("renderApplicationV2",bindCastDialog);
  Hooks.on("swadeBetterTemplatesFilterPlacementTargets",(item,message,selection)=>{
    if (!message || !isAllodsPower(item) || !["blast","burst"].includes(powerKey(item)) ||
        !runtimeCast(message)?.modifierOptions?.["allods-selective"]) return;
    const targets = message.flags[EFFECTS]?.context?.targetUuids ?? message.getFlag("swade","targets")?.map(target=>target.uuid) ?? [];
    selection.targets = selection.targets.filter(token=>targets.includes(token.uuid));
  });
  Hooks.on("createChatMessage",(message,_options,userId)=>void payForCast(message,userId).catch(report));
  Hooks.on("swadeBetterPowersCheckEffectApplication",(item,_cast,successes,guard)=>{
    if (isAllodsPower(item) && !successes) Object.assign(guard,{allowed:false,reason:"Resolve a successful cast before applying its effects."});
  });
  Hooks.on("swadeBetterPowersAdjustArcaneProtection",(item,cast,effect)=>{
    if (isAllodsPower(item) && cast.modifierOptions?.["allods-greater-arcane-protection"]) effect.flags[POWERS].arcaneProtection += 2;
  });
  Hooks.on("preCreateActiveEffect",effect=>{
    const key = flag(effect,"powerModifier");
    if (key && effect.actor?.effects.some(active=>active.active && flag(active,"powerModifier")===key)) return false;
    const combat = game.combat;
    if (!flag(effect,"untilNextTurn") || !effect.actor || !combat?.started) return;
    const target = combat.getCombatantsByActor(effect.actor)[0];
    if (!target) return;
    const start = CONFIG.ActiveEffect.documentClass.getEffectStart(combat);
    // Start the duration now. Expire at the end of the recipient's turn, even when it began on the caster's turn.
    effect.updateSource({start:{...start,combatant:target.id,initiative:target.initiative},
      duration:{value:1,units:"turns",expiry:"turnEnd",expired:false}});
  });
  Hooks.on("swadeBetterPowersDamageProperties",(item,message,properties,{action,preview})=>{
    const cast = runtimeCast(message);
    if (!isAllodsPower(item) || !cast || !preview && !cast.successes) return;
    const {ap,heavy,flags} = attackOptions(cast.modifierOptions);
    if (ap) properties.ap = Number(item.system.actions?.additional?.[action]?.ap ?? item.system.ap ?? 0)+ap;
    if (heavy) properties.isHeavyWeapon = true;
    const trapping = cast.modifierOptions?.["allods-change-trapping"] && cast.trapping;
    if (trapping) flags.push(trapping);
    if (flags.length) properties.effectFlags = flags;
  });
  Hooks.on("renderChatMessageHTML",renderFollowUps);
  CONFIG.queries[requestKey] = (data,{user})=>game.user.isGM && applyFollowUp(data,user);
  Hooks.on("combatTurnChange",(combat,_previous,current)=>{
    if (!game.user.isActiveGM || current.combatantId!==combat.combatant?.id) return;
    const token = combat.combatant?.token, actor = token?.actor;
    if (!actor) return;
    for (const effect of activeEffects(actor)) {
      const saved = flag(effect,"powerLingering");
      if (saved?.target!==token.uuid || saved.combat!==combat.uuid || saved.round===current.round && saved.turn===current.turn) continue;
      void serial(effect.uuid,async()=>{
        if (!actor.effects.has(effect.id) || !effect.active) return;
        await rollFollowUp(actor,token,saved);
        await effect.delete();
      }).catch(report);
    }
  });
}
