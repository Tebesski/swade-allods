import {effectApplicationData} from "../../swade-better-effects/scripts/effects.mjs";
import {effectTemplate} from "./effects.mjs";
import {rollResult} from "./healing.mjs";
import {ID, POWERS, activeEffects, dialog, escape, flag, post, queue, requireOwner, selectedTargets} from "./shared.mjs";

const serial = queue();
const prompt = (title,content,label) => dialog().prompt({window:{title},content,rejectClose:false,
  ok:{label,callback:(_event,button)=>new FormData(button.form)}});
const fromPower = (effect,item,key) => effect.origin===item.uuid && flag(effect,"family")===key;

export async function mindRidingInjury(item) {
  const caster = item?.actor;
  requireOwner(caster);
  if (flag(item,"key")!=="mind-riding") throw new Error("Use Resolve Subject Injury from the caster’s Mind Riding power.");
  const subjects = selectedTargets();
  if (subjects.length!==1 || subjects[0].uuid===caster.uuid) throw new Error("Target the subject of Mind Riding.");
  const [subject] = subjects;
  requireOwner(subject);
  const link = activeEffects(subject).find(effect=>fromPower(effect,item,"mind-riding"));
  if (!link) throw new Error("This subject has no active Mind Riding effect from this caster.");
  const data = await prompt("Mind Riding · Subject Injury",`<p>Confirm that ${escape(subject.name)} was hurt while linked. A physical hit that caused Shaken also qualifies.</p>
    <label>Wounds suffered in this injury <input name="wounds" type="number" min="0" step="1" value="0" required></label>
    <label><input type="checkbox" name="died"> The subject died</label>`,"Resolve Injury");
  if (!data) return;
  const wounds = Number(data.get("wounds"));
  if (!Number.isSafeInteger(wounds) || wounds<0) throw new Error("Enter the number of Wounds from this injury.");
  await serial(caster.uuid,async()=>{
    if (!activeEffects(subject).includes(link)) return;
    if (data.has("died")) {
      const source = await effectTemplate("mind-riding-shock");
      const delay = await new Roll("1d6").evaluate();
      const shock = effectApplicationData(source.effects.contents[0],source.uuid);
      shock.duration = {value:delay.total,units:"rounds",expiry:"turnStart"};
      await caster.createEmbeddedDocuments("ActiveEffect",[shock]);
      await caster.toggleStatusEffect("shaken",{active:true});
      await link.delete();
      await delay.toMessage({speaker:ChatMessage.getSpeaker({actor:caster}),flavor:"Mind Riding · Rounds before attempting to recover from Shaken"});
      return;
    }
    const roll = await caster.rollAttribute("spirit",{flavour:"Mind Riding · Resist Subject Injury",
      additionalMods:wounds ? [{label:"Subject’s Wounds",value:-wounds}] : [],effectFlags:["mental","mind-riding-injury"]});
    if (!roll || (await rollResult(roll)).success) return;
    await caster.toggleStatusEffect("shaken",{active:true});
    await link.delete();
  });
}

export async function manageForceField(item) {
  const caster = item?.actor;
  requireOwner(caster);
  if (flag(item,"key")!=="force-field") throw new Error("Open the caster’s Force Field power.");
  const markers = () => activeEffects(caster).filter(effect=>fromPower(effect,item,"force-field"));
  if (!markers().length) throw new Error("Apply the Force Field effect from the cast card to the caster first.");
  const pool = item.system.arcane || "general";
  const readPool = () => caster.system.powerPoints?.[pool];
  const noPP = game.modules.get(POWERS).api.usesNoPowerPoints(item);
  const showPool = !noPP && readPool();
  const data = await prompt("Force Field · Sustain or End",`<p>Confirm the Power Point cost for this damage, environmental exposure or repelling event. Check geometry and overflow at the table.</p>
    ${showPool?`<p>${escape(pool)} · <strong>${readPool().value} PP</strong></p><label>Power Points to spend <input name="cost" type="number" min="0" step="1" value="1" required></label>`
      : "<p>This casting entry has no usable PP pool. Resolve its cost at the table.</p>"}
    <label><input type="checkbox" name="end"> End the field</label>`,"Resolve Field");
  if (!data) return;
  const ending = data.has("end");
  if (!ending && !showPool) return;
  const cost = Number(data.get("cost") ?? 0);
  if (!Number.isSafeInteger(cost) || cost<0) throw new Error("Enter a whole Power Point cost.");
  await serial(caster.uuid,async()=>{
    const current = markers();
    if (!current.length) return;
    const available = Number(readPool()?.value ?? 0);
    const spent = ending?0:Math.min(cost,available);
    const remaining = available-spent;
    const collapsed = ending || remaining===0;
    if (spent) await caster.update({[`system.powerPoints.${pool}.value`]:remaining});
    if (collapsed) await caster.deleteEmbeddedDocuments("ActiveEffect",current.map(effect=>effect.id));
    return post(caster,`<p><strong>Force Field</strong> · ${spent} PP spent.${collapsed?" Field ended. Remove any field template.":` ${remaining} PP remain.`}${cost>spent&&!ending?" Confirm any unblocked damage or other consequences.":""}</p>`);
  });
}

export function installMindRidingRecovery() {
  Hooks.on("swadePreRollAttribute",(actor,attribute,_roll,_mods,options)=>{
    if (attribute!=="spirit" || !activeEffects(actor).some(effect=>flag(effect,"family")==="mind-riding-shock")) return;
    const recovery = game.i18n.localize("SWADE.EffectCallbacks.Shaken.Flavor");
    if (options?.flavour!==recovery && !options?.effectFlags?.includes("unshake")) return;
    ui.notifications.warn("Mind Riding shock is active. Wait for it to expire before rolling to recover from Shaken.");
    return false;
  });
}
