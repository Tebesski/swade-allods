import {ID, dialog, flag, queue, report} from "./shared.mjs";

export const HOUR = 3600;
export const gearQueue = queue();
export const now = () => game.time.worldTime;
export const model = item => flag(item,"device");
export const authority = actor => (game.users.activeGM ??
  game.users.getDesignatedUser(user=>user.active && actor.testUserPermission(user,"OWNER")))?.id === game.user.id;

export function runningSeconds(state,time) {
  const elapsed = state.activeSince == null ? 0 : Math.max(0,time-state.activeSince);
  return Math.max(0,Math.floor(state.remaining-elapsed));
}

export const writeGear = (item,state) => item.setFlag(ID,"gearState",state);
export function gearState(item,defaults) {
  return {...defaults,...flag(item,"gearState")};
}

export function gearOwner(item) {
  const actor = item?.actor;
  if (!item?.isOwner || !actor?.isOwner) throw new Error("Open a gear item on an actor you own.");
  if (Number(item.system.quantity ?? 1)<1) throw new Error("This item is used up.");
  return actor;
}

export function clock(seconds) {
  if (seconds===0) return "Empty";
  const hours = Math.floor(seconds/HOUR);
  const minutes = Math.floor(seconds%HOUR/60);
  const remainder = seconds%60;
  return [hours && `${hours}h`,minutes && `${minutes}m`,!hours && !minutes && `${remainder}s`].filter(Boolean).join(" ");
}

export function amount(value,label) {
  const number = Number(value);
  if (value==null || String(value).trim()==="" || !Number.isFinite(number) || number<0) {
    throw new Error(`Enter a non-negative number for ${label}.`);
  }
  return number;
}

export const confirmGear = (title,content,label) => dialog().confirm({
  window:{title},content:`<p>${content}</p>`,yes:{label},no:{label:"Cancel"},rejectClose:false
});

export function trackedActors() {
  const actors = new Set(game.actors.contents);
  for (const scene of game.scenes) for (const token of scene.tokens) if (!token.actorLink && token.actor) actors.add(token.actor);
  return Array.from(actors).filter(authority);
}

function trackedItems() {
  return trackedActors().flatMap(actor=>actor.items.filter(item=>flag(item,"gearState")));
}

export function watchGear(callback) {
  const check = ()=>{for (const item of trackedItems()) void callback(item).catch(report);};
  Hooks.on("updateWorldTime",check);
  Hooks.once("ready",check);
}
