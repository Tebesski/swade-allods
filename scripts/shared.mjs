export const ID = "swade-allods";
export const POWERS = "swade-better-powers";
export const EFFECTS = "swade-better-effects";
export const TEMPLATES = "swade-better-templates";
export const GRID = "swade-grid-inventory";
export const USABLES = "swade-better-usables";
export const flag = (doc, key) => doc?.flags?.[ID]?.[key];
export const slug = text => String(text ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const escape = text => String(text ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
export function skill(actor, name) {
  const key = slug(name);
  const skills = actor.itemTypes.skill ?? [];
  const find = match => skills.find(item=>[item.name,item.system.swid].some(label=>slug(label)===match));
  const equivalent = {healing:"medicine",medicine:"healing"}[key];
  return find(key) ?? (equivalent ? find(equivalent) : undefined);
}
export const selectedActor = () => canvas.tokens?.controlled[0]?.actor ?? game.user.character;
export const selectedTargets = () => Array.from(game.user.targets, token => token.actor).filter(Boolean);
export const dialog = () => foundry.applications.api.DialogV2;
export const activeEffects = actor => Array.from(actor.allApplicableEffects()).filter(effect => effect.active &&
  (!effect.isTemporary || effect.duration.secondsRemaining > 0));

export function requireOwner(actor) {
  if (!actor?.isOwner) throw new Error("Select an actor you own.");
}

export function report(error) {
  console.error(ID, error);
  ui.notifications.error(error.message ?? String(error));
}

export function queue() {
  const pending = new Map();
  return (key, operation) => {
    const result = (pending.get(key) ?? Promise.resolve()).then(operation);
    const tail = result.catch(() => {}).finally(() => {
      if (pending.get(key) === tail) pending.delete(key);
    });
    pending.set(key, tail);
    return result;
  };
}

export function post(actor, content, data = {}) {
  return ChatMessage.create({speaker: ChatMessage.getSpeaker({actor}), content, ...data});
}

export function effectData(name, {description = "", rules = [], tags = [], statuses = [],
  transfer = false, disabled = false, duration = null, metadata = {}} = {}) {
  const changes = rules.map(({key, type = "add", value, phase = "initial"}) =>
    ({key, type, value: typeof value === "object" ? JSON.stringify(value) : String(value), phase, priority: null}));
  return {
    name, type: "base", img: "icons/svg/aura.svg", description, transfer,
    disabled, showIcon: transfer ? 0 : 2, statuses, system: {changes},
    ...(duration ? {duration: {...duration, expiry: duration.expiry ?? "turnStart", expired: false}} : {}),
    flags: {[ID]: metadata, [EFFECTS]: {tags, ...(transfer ? {itemEffect: true} : {}),
      conditions: rules.map(({predicate}, index) => predicate ? {
        signature: JSON.stringify(Object.values(changes[index])), predicate
      } : null)}}
  };
}

export const row = (key, value, type, predicate) => ({key, value, type, predicate});
export const has = (source, flag) => ({op: "flag", source, flag});
export const any = (...children) => ({op: "any", children});
export const all = (...children) => ({op: "all", children});
export const not = child => ({op: "not", child});
export const rollFlag = tag => has("roll", tag);
export const linked = rollFlag;
