import {EFFECTS, GRID, ID, POWERS, dialog, escape, flag, post, queue, report, requireOwner, selectedActor,
  selectedTargets, skill, slug} from "./shared.mjs";
import {replaceEffect} from "./effects.mjs";
import {rollResult} from "./healing.mjs";

const serial = queue();
const rollFrom = message => message?.rolls.find(roll=>!roll.isCritFailConfirmationRoll);
const select = (key, label, picks) => `<div class="form-group"><label>${label}</label><select name="${key}">${picks.map(([value,name])=>
  `<option value="${escape(value)}">${escape(name)}</option>`).join("")}</select></div>`;
const ask = (title, content, label = "Continue") => dialog().prompt({window:{title},content,
  ok:{label,callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
const messageFrom = roll => game.messages.get(roll?.messageId ?? roll?.options?.messageId);
const recent = (actor, filter) => game.messages.contents.filter(message =>
  message.isContentVisible && (message.isAuthor || game.user.isGM) && message.speakerActor?.uuid===actor.uuid && filter(message)).slice(-12).reverse();
const pickMessage = async (title, messages, extra = "") => {
  if (!messages.length) throw new Error("No eligible recent roll was found.");
  const form = await ask(title,select("message","Chat Roll",messages.map(message=>[message.id,
    `${message.flavor?.replace(/<[^>]+>/g,"").slice(0,100) || "Trait roll"} (${rollFrom(message)?.total})`]))+extra);
  return messages.find(message=>message.id===form?.get("message"));
};

export async function dumbLuck(actor = selectedActor()) {
  requireOwner(actor);
  const messages = recent(actor, message=>{
    const roll = rollFrom(message);
    return roll && typeof roll.reroll==="function" && (roll.isCritfail || message.rolls.some(check=>check.isCritFailConfirmationRoll && check.total===1))
      && !flag(message,"dumbLuckSpent");
  });
  const message = await pickMessage("Dumb Luck",messages,"<p>Spend one Benny for exactly one more roll. Resolve the original critical failure’s consequences at the table.</p>");
  if (!message) return;
  await serial(actor.uuid,async()=>{
    if (flag(message,"dumbLuckSpent")) throw new Error("Dumb Luck was already used on this roll.");
    if (!(await rollResult(rollFrom(message),message)).critical) throw new Error("Choose a confirmed critical failure.");
    if (!await actor.spendBenny()) throw new Error("This actor has no Bennies.");
    await message.setFlag(ID,"dumbLuckSpent",true);
    const source = rollFrom(message);
    source.rerollMode = "benny";
    source.applyReroll?.(actor);
    const next = await source.reroll();
    const nextFlags = foundry.utils.deepClone(message.flags);
    nextFlags[ID] = {...nextFlags[ID], dumbLuckSpent:true};
    await next.toMessage({speaker:message.speaker, flavor:`Dumb Luck · ${message.flavor ?? ""}`,
      flags:nextFlags, whisper:message.whisper, blind:message.blind});
  });
}

export async function desperateAttack(actor = selectedActor()) {
  requireOwner(actor);
  const weapons = (actor.itemTypes.weapon ?? []).filter(weapon=>weapon.system.isMelee && weapon.system.isReadied);
  const form = await ask("Desperate Attack",select("weapon","Weapon",[["","Unarmed"],...weapons.map(item=>[item.id,item.name])]) +
    select("bonus","Fighting Bonus and Damage Penalty",[[2,"+2 Fighting, −2 Damage"],[4,"+4 Fighting, −4 Damage"]]) +
    "<p>Use this in place of Wild Attack for the chosen attack.</p>","Roll Fighting");
  if (!form) return;
  const weapon = weapons.find(weapon=>weapon.id===form.get("weapon"));
  const amount = Number(form.get("bonus"));
  const roll = await actor.rollSkill(skill(actor,"Fighting")?.id,{item:weapon,flavour:"Desperate Attack",
    additionalMods:[...(weapon?.traitModifiers ?? []),{label:"Desperate Attack",value:amount}],effectFlags:["desperate-attack","melee","attack"]});
  if (!roll || !weapon) {
    if (roll) await post(actor,`<p>Apply −${amount} when rolling the unarmed attack’s damage.</p>`);
    return;
  }
  const message = messageFrom(roll);
  const tn = Number(message?.flags?.["swade-better-effects"]?.context?.targetNumber
    ?? game.user.targets.first()?.actor?.system.stats.parry.value ?? roll.targetNumber ?? 4);
  const result = await rollResult(roll,message);
  if (result.critical || result.total<tn) return;
  if (await dialog().confirm({window:{title:"Desperate Attack Damage"},content:`<p>Confirm the attack hit. Roll damage with −${amount}.</p>`,
    yes:{label:"Roll Damage"},no:{label:"Cancel"},rejectClose:false})) {
    await weapon.rollDamage({flavour:"Desperate Attack",additionalMods:[{label:"Desperate Attack",value:-amount}],
      effectFlags:["desperate-attack"]});
  }
}

export async function touchDelivery(actor = selectedActor()) {
  requireOwner(actor);
  const [target,...extra] = selectedTargets();
  if (!target || extra.length) throw new Error("Target one actor for the Touch delivery check.");
  const lookup = game.modules.get(POWERS).api.getCastContext;
  const messages = recent(actor,message=>{
    const cast = lookup(message);
    return cast && actor.items.some(power=>power.uuid===cast.itemUuid && /\btouch\b/i.test(power.system.range));
  });
  const message = await pickMessage("Check Touch Spell Delivery",messages,
    `<p>Confirm the caster can reach ${escape(target.name)}. The +2 delivery bonus applies only against Parry.</p>`);
  if (!message) return;
  const result = await rollResult(rollFrom(message),message);
  const parry = target.system.stats.parry.value;
  const delivery = result.total+2;
  const text = !result.success ? "The spell failed activation." : delivery>parry ? "Touch delivery succeeds." : "Touch delivery fails.";
  await post(actor,`<p><strong>${text}</strong> Activation ${result.total}, delivery ${delivery}, Parry ${parry}.</p>`);
}

export async function arcaneCheck(actor = selectedActor()) {
  requireOwner(actor);
  const entries = Object.values(actor.flags[POWERS]?.spellcastingEntries ?? {}).filter(entry=>
    (actor.system.powerPoints[entry.arcane]?.value ?? 0)>=1 && skill(actor,entry.trait));
  if (!entries.length) throw new Error("Arcane Tests and Support require a trained casting skill and at least one available Power Point.");
  const form = await ask("Arcane Test or Support",select("entry","Spellcasting Entry",entries.map(entry=>[entry.id,entry.name]))+
    select("action","Action",[["test","Test"],["support","Support"]]) +
    '<div class="form-group"><label>Trapping or Description</label><input name="trapping" type="text" required></div>',"Review Range");
  if (!form) return;
  const entry = entries.find(entry=>entry.id===form.get("entry"));
  const castingSkill = skill(actor,entry.trait);
  const range = castingSkill.system.die.sides/2;
  if (!await dialog().confirm({window:{title:"Confirm Arcane Range"},
    content:`<p>Confirm a fitting trapping and a target within ${range} inches. Resolve the Test or Support outcome using the normal procedure.</p>`,
    yes:{label:"Roll Arcane Skill"},no:{label:"Cancel"},rejectClose:false})) return;
  const action = form.get("action")==="test" ? "Test":"Support";
  await actor.rollSkill(castingSkill.id,{flavour:`Arcane ${action} · ${escape(form.get("trapping"))}`,
    effectFlags:[`arcane-${action.toLowerCase()}`,action.toLowerCase()]});
}

export async function relief(actor = selectedActor()) {
  requireOwner(actor);
  const targets = selectedTargets();
  if (!targets.length) throw new Error("Target the recipients of Relief.");
  targets.forEach(requireOwner);
  const getCast = game.modules.get(POWERS).api.getCastContext;
  const messages = recent(actor,message=>{
    const cast = getCast(message);
    return cast && actor.items.some(item=>item.uuid===cast.itemUuid && (flag(item,"key")==="relief" || slug(item.name)==="relief"));
  });
  const message = await pickMessage("Relief",messages);
  if (!message) return;
  const outcome = await rollResult(rollFrom(message),message);
  if (!outcome.success) throw new Error("Relief requires a successful casting roll.");
  const cast = getCast(message);
  const allowed = ["shaken","distracted","vulnerable",...(cast.modifierOptions?.stunned ? ["stunned"] : [])];
  for (const target of targets) await serial(target.uuid,async()=>{
    const resolved = flag(message,"reliefResolved") ?? [];
    if (resolved.includes(target.uuid)) return;
    const options = allowed.filter(status=>target.statuses.has(status));
    const form = await ask(`Relief · ${target.name}`,
      '<label><input type="checkbox" name="numb"> Numb Wound and Fatigue penalties for one hour.</label>' +
      "<p>For Recover, choose conditions after checking their source.</p>" +
      options.map(status=>`<label><input type="checkbox" name="condition" value="${status}"> ${status}</label>`).join(" "), "Apply Relief");
    if (!form) return;
    if (form.has("numb")) {
      await replaceEffect(target,outcome.raise?"relief-numb-raise":"relief-numb",effect=>["relief-numb","relief-numb-raise"].includes(flag(effect,"family")));
    } else {
      const conditions = form.getAll("condition").filter(status=>options.includes(status));
      if (conditions.filter(status=>status!=="stunned").length>(outcome.raise?2:1)) throw new Error("Recover removes one condition, or two on a raise.");
      for (const status of conditions) await target.toggleActiveEffect(status,{active:false});
    }
    await message.setFlag(ID,"reliefResolved",[...new Set([...(flag(message,"reliefResolved") ?? []),target.uuid])]);
  });
}

export async function enableBulk() {
  if (!game.user.isGM) throw new Error("A GM can enable the world’s Bulk setting.");
  if (game.settings.get(GRID,"bulkEnabled")) return ui.notifications.info("Grid Inventory Bulk is enabled.");
  await game.settings.set(GRID,"bulkEnabled",true);
  ui.notifications.info("Grid Inventory Bulk is enabled for this world.");
}

export function quakeDamageFormula(cast) {
  if (!cast?.modifierOptions?.quake) return null;
  return `${cast.raises>0 ? 3 : 2}d${cast.modifierOptions.strong ? 10 : 6}`;
}

async function rollQuake(message,cast,formula) {
  await serial(`quake:${cast.id}`,async()=>{
    if (flag(message,"quakeRoll")) return;
    const result = await rollResult(rollFrom(message),message);
    if (!result.success) throw new Error("Quake requires a successful Tremor cast.");
    const roll = await new Roll(formula).evaluate();
    const card = await roll.toMessage({speaker:message.speaker,whisper:message.whisper,blind:message.blind,
      flavor:"Tremor · Quake Heavy Damage to structures (no Aces)"},
    {messageMode:message.getFlag("swade","messageMode") ?? game.settings.get("core","messageMode")});
    if (card) await message.setFlag(ID,"quakeRoll",card.uuid);
  });
}

export function installPowerCardHooks() {
  Hooks.on("renderChatMessageHTML",(message,html)=>{
    if (!message.isContentVisible || !message.rolls.length) return;
    const cast = game.modules.get(POWERS).api.getCastContext(message);
    const item = cast?.itemUuid ? foundry.utils.fromUuidSync(cast.itemUuid) : null;
    const content = html.querySelector(".message-content");
    if (!content || item?.type!=="power") return;
    const key = flag(item,"key");
    const quake = key==="tremor" && quakeDamageFormula(cast);
    if (quake && !flag(message,"quakeRoll") && (message.isAuthor || game.user.isGM) && !message.isCritfail &&
        (message.significantRoll?.total ?? 0)>=(cast.targetNumber ?? 4)) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `Roll Quake · ${quake}`;
      button.addEventListener("click",()=>{
        button.disabled = true;
        void rollQuake(message,cast,quake).catch(error=>{button.disabled=false;report(error);});
      });
      content.append(button);
    }
    const resistance = key==="attract" && cast.modifierOptions?.hook ? "Strength" : flag(item,"resistance");
    if (!resistance) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `Review Resistance · ${resistance}`;
    button.addEventListener("click",()=>{
      void game.modules.get(EFFECTS).api.openOpposedRoll(message).catch(report);
    });
    content.append(button);
  });
}
