import {EFFECTS, GRID, ID} from "../scripts/shared.mjs";
import {BATTERY, BATTERY_CAPACITY, BATTERY_CHARGE, CHARGER, COMBAT, DISCHARGES, GAUNTLET, poweredGauntlet} from "../scripts/power-gauntlet-data.mjs";
import {add, html, id, item, raw} from "./source.mjs";

const batteryIcon = "icons/commodities/tech/battery-arcane-crystal-green.webp";
const workflow = `<p>Use the Power Gauntlet · Mana Batteries macro to install cells and the Power Gauntlet · Amplification macro to activate the amplifiers. Better Combat’s Manage Charges panel shows the shared pool and pays for Stun Strike, Repulse Strike and Combined Discharge. The GM resolves Stun from the final attack card and applies damage through Better Effects for Repulse.</p>`;

export function buildGauntletMacros() {
  return [["power-gauntlet-batteries","Power Gauntlet · Mana Batteries","batteries"],
    ["power-gauntlet-amplification","Power Gauntlet · Amplification","amplify"]].map(([key,name,mode])=>add("gear-tools",{
      _id:id("gear-tools",key),name,type:"script",scope:"global",img:batteryIcon,
      command:`if (!game.modules.get("${ID}")?.active) return ui.notifications.warn("Enable the updated SWADE Allods module first.");\nconst {runGauntletMacro} = await import("/modules/${ID}/scripts/power-gauntlet-macros.mjs");\ntry { await runGauntletMacro("${mode}", typeof item !== "undefined" && item ? item : typeof actor !== "undefined" ? actor : undefined); } catch (error) { ui.notifications.error(error.message); }`
    }));
}

export function buildPowerGauntlet() {
  const gauntlet = item("equipment", "Power Gauntlet", "weapon", {
    description:html(raw("Power Gauntlet").replace(/^# Power Gauntlet\s+/, "")) + workflow,
    notes:"Mana-Tech (Adept) · Toughness 10 · 20 charges (two 10-charge batteries)",
    damage:"@str", ap:0, price:40000, minStr:"d4", quantity:1, rangeType:0,
    actions:{trait:"Fighting", additional:Object.fromEntries(Object.entries(DISCHARGES).map(([id, mode])=>
      [id, {name:`${mode.name} (${mode.cost} ${mode.cost === 1 ? "charge" : "charges"})`,type:"trait",override:"Fighting",dice:1,resourcesUsed:0}]))}
  }, {
    key:GAUNTLET, group:"Mana-Tech", meta:{device:GAUNTLET,purchaseTier:"Investment",objectToughness:10,manaTech:"Adept"},
    flags:{[GRID]:{item:{bulk:{value:"1"}}},[EFFECTS]:{tags:["mana-tech","power-gauntlet"]},[COMBAT]:{equipment:poweredGauntlet()}}
  });
  gauntlet.img = "icons/equipment/hand/gauntlet-armored-heavy-steel.webp";

  const batteries = [
    ["empty-mana-battery","Empty Mana Battery",0,420,"Everyday"],
    ["charged-mana-battery","Charged Mana Battery (10 charges)",10,2000,"Nice"]
  ].map(([key,name,value,price,purchaseTier])=>{
    const cell = item("gear",name,"gear",{
      description:"<p>Interchangeable 10-charge Mana Battery for the Power Gauntlet. Keep each cell as an individual item. Use the Mana Batteries macro to install, remove or recharge it. Better Combat tracks the live charge pool while installed.</p>",
      price,quantity:1,charges:{hasCharges:true,charges:[{id:BATTERY_CHARGE,sort:0,name:"Mana",value,max:BATTERY_CAPACITY,rechargeType:"finite"}]}
    },{key,group:"Mana-Tech",meta:{device:BATTERY,purchaseTier}});
    cell.img = value ? batteryIcon : "icons/commodities/tech/battery-cell-square.webp";
    return cell;
  });

  const charge = item("gear","Single Charge (via charger)","gear",{
    description:"<p>A purchased charger service. Each unit restores one charge to a Mana Battery through the Mana Batteries macro. This item represents the service purchased at the table.</p>",
    price:170,quantity:1
  },{key:CHARGER,group:"Mana-Tech",meta:{purchaseTier:"Pocket Change"},flags:{[GRID]:{item:{bulk:{value:"0"}}}}});
  charge.img = "icons/commodities/tech/battery-coil-tesla.webp";
  return [gauntlet,...batteries,charge];
}
