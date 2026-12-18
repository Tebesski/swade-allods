import {AMPLIFIED_DAMAGE, COMBAT, DISCHARGES, GAUNTLET} from "./power-gauntlet-data.mjs";
import {amplification, guardGauntletPack} from "./power-gauntlet-macros.mjs";
import {EFFECTS, ID, escape, flag, queue, report} from "./shared.mjs";

const tag = "allods-gauntlet-push-";
const serialize = queue();
const combatAPI = () => game.modules.get(COMBAT)?.api;
const effectsAPI = () => game.modules.get(EFFECTS)?.api;
const gauntlet = item => flag(item,"device")===GAUNTLET && item.actor;
const resolve = uuid => uuid && foundry.utils.fromUuidSync(uuid);
const modeFor = action => Object.hasOwn(DISCHARGES,action) ? DISCHARGES[action] : null;
const attackData = message => message.flags?.[COMBAT]?.attack;
const isDischarge = attack => attack?.gauntlet?.id && modeFor(attack.gauntlet.action);

function validateDischarge(_actor,_skill,_roll,_mods,options) {
  const item = options.item;
  if (!gauntlet(item) || options.suppressChat) return;
  const action = options.sbsTargetingAction ?? Object.keys(DISCHARGES).find(id=>
    options.flavour && options.flavour===item.system.actions.additional?.[id]?.name) ?? "formula";
  const target = [...game.user.targets][0]?.document;
  if (!modeFor(action)) return;
  if (!item.flags?.[COMBAT]?.equipment?.powered) {
    ui.notifications.warn("Run Power Gauntlet · Mana Batteries to configure this older gauntlet for Better Combat.");
    return false;
  }
  if (!combatAPI() || game.user.targets.size!==1 || !target?.actor || target.actor===item.actor) {
    ui.notifications.warn("Enable Better Combat and target one other combatant before choosing a discharge.");
    return false;
  }
}

function snapshotAttack(message) {
  const attack = attackData(message);
  const item = resolve(attack?.itemUuid);
  if (!gauntlet(item) || attack.gauntlet || !attack.id) return;
  const discharge = modeFor(attack.action);
  const paid = discharge && attack.powerCost===discharge.cost && attack.targets?.length===1;
  const stamp = {id:attack.id.toLowerCase(),action:paid ? attack.action : "formula",
    targetUuid:attack.targets?.[0]?.uuid,amplified:!!amplification(item)};
  message.updateSource({[`flags.${COMBAT}.attack.gauntlet`]:stamp});
}

function attackMessage(stamp) {
  return game.messages.contents.findLast(message=>attackData(message)?.gauntlet?.id===stamp.id);
}

function attackOutcome(message,target) {
  if (!target || !message || !combatAPI()) return null;
  const called = message.flags?.["swade-better-called-shots"]?.shot;
  const context = effectsAPI()?.getRollContext(message);
  const conditional = !called && context ? effectsAPI().traitAdjustment(context,target).value-(context.traitApplied ?? 0) : 0;
  return combatAPI().attackOutcome(message,target,conditional,called?.targetNumber);
}

function damageOptions(item, options) {
  const attack = options.betterCombatAttack, snapshot = attack?.gauntlet;
  const extra = {};
  if (snapshot?.amplified ?? !!amplification(item)) extra.dmgOverride = AMPLIFIED_DAMAGE;
  if (isDischarge(attack)?.repulse) {
    const target = resolve(snapshot.targetUuid);
    const requested = options.sbeInlineTargetUuid ?? options.betterCombatTargets?.[0]?.uuid;
    const message = game.messages.get(options.allodsGauntletAttackMessageId) ?? attackMessage(snapshot);
    const outcome = (!requested || requested===snapshot.targetUuid) && attackOutcome(message,target);
    if (outcome?.hit) extra.effectFlags = [...options.effectFlags ?? [],`${tag}${snapshot.id}-${outcome.raise ? "raise" : "hit"}`];
  }
  return {...options,...extra};
}

function whisperFor(message,...tokens) {
  return message.blind || tokens.some(token=>token?.hidden) ? game.users.filter(user=>user.isGM).map(user=>user.id) : message.whisper;
}

function button(html,label,action) {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "allods-gauntlet-follow-up";
  row.textContent = label;
  row.addEventListener("click",async()=>{
    row.disabled = true;
    try { await action(); }
    catch (error) { report(error); }
    finally { row.disabled = false; }
  });
  (html.querySelector(".message-content") ?? html).append(row);
}

async function requestStun(message,attack,target) {
  const stamp = attack.gauntlet;
  await serialize(stamp.id,async()=>{
    if (game.messages.some(entry=>flag(entry,"gauntletStun")?.id===stamp.id)) return;
    const outcome = attackOutcome(message,target);
    if (!outcome?.hit) return;
    const api = effectsAPI();
    const request = api.buildRollRequest({trait:"vigor",tn:4,penalty:outcome.raise ? -2 : 0,flags:["power-gauntlet","stun"],
      description:"On failure, the target becomes Stunned. Resolve any rerolls before applying Stunned."});
    const posted = await api.postApplicationRequest(request,{actor:target.actor,token:target,name:"Power Gauntlet · Stun",
      whisper:whisperFor(message,resolve(attack.sourceTokenUuid),target)});
    await posted.setFlag(ID,"gauntletStun",{id:stamp.id,targetUuid:target.uuid});
    await message.setFlag(ID,"gauntletStunRequested",true);
  });
}

async function applyStun(request,target) {
  return serialize(request.id,async()=>{
    if (flag(request,"gauntletStunResolved")) return;
    if (!target.actor.statuses.has("stunned")) await target.actor.toggleActiveEffect("stunned",{active:true});
    await request.setFlag(ID,"gauntletStunResolved",true);
  });
}

function renderStun(message,html) {
  const attack = attackData(message);
  if (isDischarge(attack)?.stun && !flag(message,"gauntletStunRequested")) {
    const target = resolve(attack.gauntlet.targetUuid);
    if (target?.actor && attackOutcome(message,target)?.hit)
      button(html,"Request Vigour for Stun",()=>requestStun(message,attack,target));
  }
  const context = effectsAPI()?.getRollContext(message);
  const request = context?.request?.messageUuid && resolve(context.request.messageUuid);
  const target = resolve(flag(request,"gauntletStun")?.targetUuid), roll = message.significantRoll;
  if (!target?.actor || context.actorUuid!==target.actor.uuid || !roll || flag(request,"gauntletStunResolved")) return;
  const total = roll.total + (combatAPI()?.rollAdjustment(message) ?? 0);
  if (roll.isCritfail || total < context.request.targetNumber) button(html,"Apply Stunned",()=>applyStun(request,target));
}

function onDamage(_actor,context) {
  if (!game.user.isGM || !(context.shakenAfterDamage || context.wounds?.taken>0)) return;
  const marker = context.flags?.find(value=>value.startsWith(tag));
  const match = marker?.slice(tag.length).match(/^([a-z0-9]+)-(hit|raise)$/);
  if (!match) return;
  const [,id,result] = match;
  void serialize(id,async()=>{
    const message = attackMessage({id}), attack = attackData(message);
    const target = resolve(context.tokenUuid), source = resolve(attack?.sourceTokenUuid);
    if (!isDischarge(attack)?.repulse || target?.uuid!==attack.gauntlet.targetUuid || flag(message,"gauntletRepulse")) return;
    const size = Number(target.actor.system.stats?.size ?? 0), raised = result==="raise";
    const roll = await new Roll(raised ? "1d6" : "1d4").evaluate({allowInteractive:false});
    const distance = Math.max(0,roll.total-size);
    const speaker = ChatMessage.getSpeaker({actor:target.actor,token:target});
    const whisper = whisperFor(message,source,target);
    const posted = await roll.toMessage({speaker,flavor:`Power Gauntlet · Repulse · ${escape(target.name)} moves ${distance}″ directly away (Size ${size}).`,
      whisper,flags:{[ID]:{gauntletPush:{distance,targetUuid:target.uuid,sourceUuid:source?.uuid,x:target.x,y:target.y,
        sourceX:source?.x,sourceY:source?.y}}}}, {messageMode:whisper.length ? "gm" : "public"});
    await message.setFlag(ID,"gauntletRepulse",posted.id);
  }).catch(report);
}

async function pushToken(message,data) {
  return serialize(message.id,async()=>{
    if (flag(message,"gauntletPushMoved")) return;
    const source = resolve(data.sourceUuid), target = resolve(data.targetUuid);
    const token = target?.object, origin = source?.object;
    if (!token || !origin || !canvas.ready || target.parent!==canvas.scene || source.parent!==canvas.scene ||
      target.x!==data.x || target.y!==data.y || source.x!==data.sourceX || source.y!==data.sourceY)
      throw new Error("Place the target manually using the rolled distance. The tokens must be in their original positions to apply the push.");
    const dx = token.center.x-origin.center.x, dy = token.center.y-origin.center.y;
    const length = Math.hypot(dx,dy);
    if (!length) throw new Error("Place the target manually. The tokens occupy the same position.");
    const scale = data.distance*canvas.scene.grid.size/length;
    const x = Math.round(target.x+dx*scale), y = Math.round(target.y+dy*scale);
    const destination = {x:token.center.x+x-target.x,y:token.center.y+y-target.y};
    const bounds = canvas.dimensions.sceneRect;
    if (!bounds.contains(x,y) || !bounds.contains(x+token.w-1,y+token.h-1) || token.checkCollision(destination,{type:"move",mode:"any"}))
      throw new Error("Place the target manually. The push reaches a wall or the edge of the scene.");
    if (!await target.move({x,y,action:"displace"},{constrainOptions:{ignoreCost:true}})) return;
    await message.setFlag(ID,"gauntletPushMoved",true);
  });
}

export function installPowerGauntlet() {
  Hooks.on("swadePreRollSkill",validateDischarge);
  Hooks.on("preUpdateItem",guardGauntletPack);
  Hooks.on("preCreateChatMessage",snapshotAttack);
  Hooks.on("swadeBetterEffectsInlineDamageOptions",(message,projection)=>{
    const snapshot = attackData(message)?.gauntlet;
    if (!snapshot) return;
    if (snapshot.amplified) projection.formula = projection.options.dmgOverride = AMPLIFIED_DAMAGE;
    projection.options.allodsGauntletAttackMessageId = message.id;
  });
  Hooks.on("swadeTakeDamage",onDamage);
  Hooks.on("renderChatMessageHTML",(message,html)=>{
    if (!game.user.isGM || !message.isContentVisible) return;
    renderStun(message,html);
    const push = flag(message,"gauntletPush");
    if (push?.distance>0 && !flag(message,"gauntletPushMoved")) button(html,`Push target ${push.distance}″`,()=>pushToken(message,push));
  });
  const prototype = CONFIG.Item.documentClass.prototype;
  const rollDamage = prototype.rollDamage;
  prototype.rollDamage = function(options = {},...args) {
    return rollDamage.call(this,gauntlet(this) ? damageOptions(this,options) : options,...args);
  };
}
