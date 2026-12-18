import {mkdirSync, writeFileSync} from "node:fs";
import {buildGauntletMacros, buildPowerGauntlet} from "./power-gauntlet.mjs";
import {root} from "./source.mjs";

const output = new URL("imports/power-gauntlet/",root);
mkdirSync(output,{recursive:true});
for (const {folder, ...source} of buildPowerGauntlet()) {
  writeFileSync(new URL(`${source.system.swid}.json`,output),`${JSON.stringify(source,null,2)}\n`,"utf8");
}
for (const [index,source] of buildGauntletMacros().entries()) {
  const file = ["mana-batteries-macro.json","amplification-macro.json"][index];
  writeFileSync(new URL(file,output),`${JSON.stringify(source,null,2)}\n`,"utf8");
}
