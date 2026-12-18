export const GAUNTLET = "power-gauntlet";
export const COMBAT = "swade-better-combat";
export const PACK_CODE = "allods-gauntlet-bays";
export const BATTERY = "mana-battery";
export const CHARGER = "single-charge-via-charger";
export const BATTERY_CAPACITY = 10;
export const BATTERY_CHARGE = "manaCell";
export const AMPLIFICATION_COST = 3;
export const AMPLIFIED_DAMAGE = "1d6x+4";
export const DISCHARGES = {
  stun: {name:"Stun Strike", cost:2, stun:true},
  repulse: {name:"Repulse Strike", cost:1, repulse:true},
  combined: {name:"Combined Discharge", cost:3, stun:true, repulse:true}
};

export function poweredGauntlet() {
  return {powered:true,requiresPower:false,burnout:false,packs:[{code:PACK_CODE}],
    poweredActions:Object.entries({...DISCHARGES,amplify:{name:"Amplification",cost:AMPLIFICATION_COST}}).map(([action,{name,cost}])=>({
      id:action,name,cost,action,trigger:"action",mode:"spend",automatic:true,burnout:false,pack:PACK_CODE,behaviors:[]
    }))};
}
