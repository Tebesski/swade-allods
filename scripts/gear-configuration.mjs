import {POWERS, dialog, effectData, escape, flag, row, slug} from "./shared.mjs";

const physical = ["agility","strength","vigor"];
const choices = {
  "belt-of-physical-might":{attributes:physical,count:1},
  "belt-of-physical-perfection":{attributes:physical,count:2},
  "headband-of-mental-prowess":{attributes:["smarts","spirit"],count:1},
  "ring-of-the-skillful":{count:1}
};

export function gearConfiguration(key) {
  const base = key?.replace(/-major$/, "");
  if (!Object.hasOwn(choices,base)) return;
  return {...choices[base],steps:key.endsWith("-major")?2:1};
}

const configuredEffect = item => item.effects.find(effect=>flag(effect,"gearSelection"));

export function gearConfigurationView(item) {
  const selection = flag(configuredEffect(item),"gearSelection");
  if (!selection) return "Choose the trait fixed at creation or when the item was found. Equip the item to apply the bonus.";
  const label = selection.attributes ? selection.attributes.map(attribute=>game.i18n.localize(CONFIG.SWADE.attributes[attribute].long)).join(", ")
    : item.actor.items.get(selection.skill)?.name;
  return label ? `Configured for ${label}. Equip the item to apply the bonus.` : "The configured skill was removed. Choose its replacement to restore the bonus.";
}

export async function configureGear(item) {
  const config = gearConfiguration(flag(item,"key"));
  const prior = configuredEffect(item);
  const previous = flag(prior,"gearSelection");
  const arcane = new Set(Object.values(item.actor.flags[POWERS]?.spellcastingEntries ?? {}).map(entry=>slug(entry.trait)));
  const skills = config.attributes ? [] : item.actor.itemTypes.skill.filter(skill=>{
    const names = [skill.name,skill.system.swid].map(slug);
    return !names.some(name=>arcane.has(name) || /^(fighting|shooting|spellcasting|faith|focus|psionics|weird-science|mana-tech)$|shaping/.test(name));
  }).sort((a,b)=>a.name.localeCompare(b.name));
  if (!config.attributes && !skills.length) throw new Error("Add an eligible non-arcane, non-combat skill to the actor first.");
  const list = config.attributes?.map(attribute=>{
    const checked = previous?.attributes?.includes(attribute) ? "checked" : "";
    const label = game.i18n.localize(CONFIG.SWADE.attributes[attribute].long);
    return `<label><input type="checkbox" name="attribute" value="${attribute}" ${checked}> ${escape(label)}</label>`;
  }).join("") ?? `<label>Skill <select name="skill">${skills.map(skill=>
    `<option value="${skill.id}" ${previous?.skill===skill.id?"selected":""}>${escape(skill.name)}</option>`).join("")}</select></label>`;
  const instruction = config.attributes ? `Choose ${config.count} ${config.count===1?"attribute":"different attributes"} as established for this item.`
    : "Choose the skill established for this ring. Confirm eligibility with your GM for custom skills.";
  const form = await dialog().prompt({window:{title:item.name},content:`<p>${instruction}</p><div class="standard-form">${list}</div>`,
    ok:{label:"Save gear configuration",callback:(_event,button)=>new FormData(button.form)},rejectClose:false});
  if (!form || !item.actor.items.has(item.id)) return;
  const attributes = [...new Set(form.getAll("attribute"))];
  if (config.attributes && (attributes.length!==config.count || attributes.some(attribute=>!config.attributes.includes(attribute)))) {
    throw new Error(instruction);
  }
  const skill = skills.find(entry=>entry.id===form.get("skill"));
  if (!config.attributes && !skill) throw new Error("Choose an eligible skill.");
  const rules = config.attributes ? attributes.map(attribute=>row(`system.attributes.${attribute}.die.sides`,config.steps*2))
    : [row(`@Skill{${skill.id}}[system.die.modifier]`,1)];
  const metadata = {gearSelection:config.attributes?{attributes}:{skill:skill.id}};
  const effect = {...effectData(item.name,{rules,metadata,transfer:true,disabled:prior?.disabled}),img:item.img};
  if (prior) await prior.update(effect);
  else await item.createEmbeddedDocuments("ActiveEffect",[effect]);
}
