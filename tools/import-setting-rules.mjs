import {readFileSync, writeFileSync} from "node:fs";
import {root} from "./source.mjs";

const file = process.argv[2];
if (!file) throw new Error("Pass the path to the Setting rules Markdown export.");
const source = readFileSync(file, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const headings = [...source.matchAll(/^# (.+)$/gm)];
const pages = new Map(headings.map((heading, index) => [heading[1], source.slice(heading.index, headings[index+1]?.index).trim()]));
const get = name => {
  const page = pages.get(name);
  if (!page) throw new Error(`Missing setting page ${name}.`);
  return page;
};
const copy = (name, content = get(name)) => writeFileSync(new URL(`content/${name}.md`, root), `${content.trim()}\n`);
const combine = names => names.map(get).join("\n\n");
for (const name of ["New Actions and Rules", "New Hindrances", "Mana-radiation and Mutations", "Races", "Armour & Weapon Builder",
  "Crafting", "Economy", "Skills", "Character Creation"]) copy(name);
copy("Patron Martyrs", combine(["List of Patron Martyrs", ...[...pages.keys()].filter(name=>name.startsWith("Great Martyr "))]));
copy("Edges", combine(["Edges", ...[...pages.keys()].filter(name=>name.endsWith(" Edges"))]));
copy("Powers", combine(["Imbuing", "Arcane Schools", "Blood Magic", "Powers", "Arcane Backgrounds", "Battle Magic",
  "Cantrips", "New Modifiers", "Reworked Powers", "New Powers"]));
copy("Gear & Money", `# Gear & Money\n\n${combine(["Augments", "Specialised equipment", "Magical items", "Food", "Accessories",
  "Weaponry", "Mana-tech", "Alchemical creations"])}`);
