import {ID, effectData, flag, queue, report, slug} from "./shared.mjs";

export const faithsFavoured = {
  key:"faith-s-favoured",
  name:"Faith's Favoured",
  img:"icons/magic/control/buff-luck-fortune-gold.webp"
};

const serial = queue();
const buttonClass = "allods-faith-reroll";
const hasEdge = actor => actor.itemTypes.edge.some(edge =>
  [edge.system.swid,slug(edge.name)].includes(faithsFavoured.key));
const isFaceCard = (value,joker) => !joker && [11,12,13].includes(value);

function credit(actor,combat) {
  const effect = actor.effects.get(combat.id);
  return flag(effect,"faithEncounter")===combat.uuid ? effect : null;
}

function participant(message,combat) {
  const actor = message.speakerActor;
  if (!actor || !combat?.started) return null;
  const entries = combat.combatants.filter(entry=>entry.actor?.uuid===actor.uuid);
  const entry = message.speaker.token
    ? entries.find(candidate=>candidate.tokenId===message.speaker.token && candidate.sceneId===message.speaker.scene)
    : entries[0];
  return entry ? actor : null;
}

async function grant(actor,combat) {
  return serial(actor.uuid,async()=>{
    if (!game.combats.has(combat.id) || !hasEdge(actor) || credit(actor,combat)) return;
    const source = effectData(faithsFavoured.name,{
      description:"<p>One free reroll is available until you spend it or the encounter ends.</p>",
      metadata:{faithEncounter:combat.uuid}
    });
    await actor.createEmbeddedDocuments("ActiveEffect",[{...source,_id:combat.id,img:faithsFavoured.img}],{keepId:true});
  });
}

function rerollContext(message) {
  if (!message?.isContentVisible || !(message.isAuthor || game.user.isGM) || !message.significantRoll?.isRerollable) return null;
  if (message.isCritfail && !game.settings.get("swade","dumbLuck")) return null;
  const combat = game.combat;
  if (!combat?.started || flag(message,"faithEncounter")!==combat.uuid) return null;
  const actor = participant(message,combat);
  return actor?.isOwner && hasEdge(actor) ? {actor,combat} : null;
}

async function spend(message) {
  const context = rerollContext(message);
  if (!context) return;
  const {actor,combat} = context;
  await serial(actor.uuid,async()=>{
    const effect = credit(actor,combat);
    if (!effect?.active || !rerollContext(message)) return;
    const roll = Roll.fromData(message.significantRoll.toJSON());
    roll.rerollMode = "free";
    const rerolled = await roll.reroll();
    if (!rerollContext(message) || !credit(actor,combat)?.active) return;
    const [spent] = await actor.deleteEmbeddedDocuments("ActiveEffect",[effect.id]);
    if (!spent) return;
    try {
      await rerolled.toMessage({
        speaker:message.speaker,flavor:message.flavor,flags:foundry.utils.deepClone(message.flags),
        whisper:message.whisper,blind:message.blind
      },{
        messageMode:message.getFlag("swade","messageMode") ?? message.getFlag("swade","rollMode") ?? game.settings.get("core","messageMode")
      });
    } catch (error) {
      if (game.combats.get(combat.id)?.started && !credit(actor,combat)) {
        await actor.createEmbeddedDocuments("ActiveEffect",[spent.toObject()],{keepId:true});
      }
      throw error;
    }
  });
}

function syncButton(button,message) {
  const context = rerollContext(message);
  button.hidden = !context || !credit(context.actor,context.combat)?.active;
}

function refreshButtons() {
  for (const button of document.querySelectorAll(`.${buttonClass}`)) {
    syncButton(button,game.messages.get(button.dataset.messageId));
  }
}

export function installFaithsFavoured() {
  Hooks.on("updateCombatant",(combatant,changes,_options,userId)=>{
    const {system = {}} = foundry.utils.expandObject(changes);
    if (userId!==game.user.id || !(Object.hasOwn(system,"cardValue") || Object.hasOwn(system,"suitValue")) ||
        !isFaceCard(combatant.cardValue,combatant.hasJoker) || !combatant.actor?.isOwner) return;
    void grant(combatant.actor,combatant.combat).catch(report);
  });
  Hooks.on("deleteCombatant",(combatant,_options,userId)=>{
    refreshButtons();
    const {actor,combat} = combatant;
    if (userId!==game.user.id || !actor || !credit(actor,combat) ||
        combat.combatants.some(entry=>entry.actor?.uuid===actor.uuid)) return;
    void serial(actor.uuid,()=>credit(actor,combat)?.delete()).catch(report);
  });
  Hooks.on("deleteCombat",(combat,_options,userId)=>{
    refreshButtons();
    if (userId!==game.user.id) return;
    const actors = new Set(combat.combatants.map(entry=>entry.actor).filter(Boolean));
    for (const actor of actors) if (credit(actor,combat)) {
      void serial(actor.uuid,()=>credit(actor,combat)?.delete()).catch(report);
    }
  });
  Hooks.on("updateCombat",refreshButtons);
  for (const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"]) {
    Hooks.on(event,effect=>{if (flag(effect,"faithEncounter")) refreshButtons();});
  }
  Hooks.on("preCreateChatMessage",message=>{
    const combat = game.combat;
    if (message.significantRoll?.isRerollable && participant(message,combat)) {
      message.updateSource({[`flags.${ID}.faithEncounter`]:combat.uuid});
    }
  });
  Hooks.on("renderChatMessageHTML",(message,html)=>{
    if (!rerollContext(message)) return;
    const footer = html.querySelector(".swade-roll-message .roll-interaction");
    if (!footer) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = buttonClass;
    button.dataset.messageId = message.id;
    button.textContent = `Free Reroll · ${faithsFavoured.name}`;
    button.style.width = "100%";
    syncButton(button,message);
    button.addEventListener("click",()=>void spend(message).catch(report));
    footer.after(button);
  });
}
