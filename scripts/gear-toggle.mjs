export const COMBAT = "swade-better-combat";
const action = "bc-gear-toggle";

export const toggleData = effectId => ({enabled:true,behaviors:[
  {id:"allods-operation",type:"effect",recipient:"item",uuid:`.ActiveEffect.${effectId}`}
]});

export const usesNativeToggle = item => Boolean(item?.system.actions?.additional?.[action]);
export const isSwitchedOn = item => Boolean(item.flags[COMBAT]?.gearToggleState?.id);
export const switchedEffect = item => item.effects.find(effect=>effect.flags[COMBAT]?.gearToggleEffect?.source===item.uuid);

export function switchGear(item) {
  return game.swade.itemChatCardHelper.handleAction(item,item.actor,action,{});
}
