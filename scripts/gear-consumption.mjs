import {updateUsable} from "../../swade-better-usables/scripts/data.mjs";
import {chargeUpdates} from "../../swade-better-usables/scripts/pools.mjs";
import {gearOwner} from "./gear-state.mjs";

export async function expendGear(item) {
  gearOwner(item);
  const use = item.system.charges?.default;
  if (!use) return item.update({"system.quantity":item.system.quantity-1});
  const result = chargeUpdates(item,use,1);
  if (!result) throw new Error("This item has no uses remaining.");
  return updateUsable(item,result.itemUpdates);
}
