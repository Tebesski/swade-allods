import {writeFileSync} from "node:fs";
import {slug} from "../scripts/shared.mjs";
import {raw, root, sections} from "./source.mjs";

const catalogs = {weapon:[], armour:[], helmet:[], shield:[], handed:[], elemental:[]};
const headings = {
  "Making Weapons":"weapon", "Making Armour":"armour", "Making Helmets":"helmet",
  "Making Shields":"shield",
  "Two-Handed Abilities":"handed", "Elemental Abilities":"elemental"
};

let group;
for (const {name,style,body} of sections(raw("Armour & Weapon Builder"))) {
  if (style==="=" || style==="-" && !/Abilities$/.test(name)) group = headings[name] ?? null;
  if (headings[name]) group = headings[name];
  if (!group) continue;
  const points = name.match(/^([+−–-]?\d+) Abilities$/);
  if (!points && !["handed","elemental"].includes(group)) continue;
  for (const [,label,text] of body.matchAll(/^\* +\*\*([^*\n]+):\*\* +([^\n]+)/gm)) {
    catalogs[group].push({id:slug(label),name:label,points:Number(points?.[1].replace(/[−–]/g,"-") ?? 0),text:text.trim()});
  }
}
for (const [kind,rows] of Object.entries(catalogs)) {
  if (!rows.length || new Set(rows.map(row=>row.id)).size!==rows.length) throw new Error(`Review ${kind} abilities in the source.`);
}
writeFileSync(new URL("content/equipment-abilities.json",root),JSON.stringify(catalogs,null,2)+"\n");
console.log(Object.fromEntries(Object.entries(catalogs).map(([key,entries])=>[key,entries.length])));
