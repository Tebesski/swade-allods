import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {ID, EFFECTS, effectData, slug} from "../scripts/shared.mjs";

export const root = new URL("../", import.meta.url);
export const read = path => readFileSync(new URL(path, root), "utf8").replace(/^\uFEFF/, "");
const app = process.env.FOUNDRY_APP ?? "C:/Program Files/Foundry Virtual Tabletop/resources/app";
export const requireFoundry = createRequire(resolve(app, "package.json"));
const showdown = requireFoundry("showdown");
const markdown = new showdown.Converter({tables: true, simpleLineBreaks: false, strikethrough: true});
export const raw = name => read(`content/${name}.md`).replace(/\r\n/g, "\n");
export const clean = text => text.replace(/^<div data-node-type="extension"[^\n]*\n?/gm, "")
  .replace(/^\s*,\s*$/gm, "\n").replace(/^!\s*$/gm, "").trim();
export const html = text => markdown.makeHtml(clean(text));
export function field(text, name) {
  const label = name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const prefix = `(?:\\*\\*${label}(?::\\*\\*|\\*\\*:?)|${label}:)`;
  const value = text.match(new RegExp(`^[ \\t]*${prefix}[ \\t]+([^\\n]+)`, "im"))?.[1] ?? "";
  return value.replace(/\*\*|_/g,"").replace(/\\(?=\*)/g,"").trim();
}

export function sections(text) {
  const headings = [...text.matchAll(/^(#{1,6}) +(.+)$|^([^\n]+)\n(={3,}|-{3,})[ \t]*$/gm)];
  return headings.map((match, i) => ({
    name: match[2] ?? match[3], style: match[1] ?? match[4][0],
    body: text.slice(match.index + match[0].length, headings[i + 1]?.index).trim(),
    index: match.index
  }));
}

export const id = (pack, key) => createHash("sha256").update(`allods/${pack}/${key}`).digest("hex").slice(0, 16);
export const uuid = (pack, key, type = "Item") => `Compendium.${ID}.${pack}.${type}.${id(pack, key)}`;
export const link = (pack, key, label, type) => `@UUID[${uuid(pack, key, type)}]{${label}}`;
export const packs = {};
const icons = {power: "power", skill: "skill", action: "action", armor: "armor", shield: "shield",
  gear: "gear", weapon: "weapon", ancestry: "ancestry", ability: "ability", edge: "edge",
  hindrance: "hindrance", [`${EFFECTS}.effect`]: "active-effect"};
export const icon = type => `systems/swade/assets/icons/${icons[type] ?? "item"}.svg`;

export function add(pack, doc) {
  const docs = packs[pack] ??= [];
  if (docs.some(existing => existing._id === doc._id)) throw new Error(`Duplicate document ${pack}: ${doc.name}`);
  docs.push(doc);
  return doc;
}
export function folder(pack, name) {
  const _id = id(pack, `folder/${name}`);
  if (!packs[pack]?.some(doc => doc._id === _id)) add(pack, {_id, name, type: "Item", documentName: "Folder", sorting: "a"});
  return _id;
}
export function item(pack, name, type, system, {key = slug(name), group, effects = [], flags = {}, meta = {}} = {}) {
  return add(pack, {
    _id: id(pack, key), name, type, img: icon(type), folder: group ? folder(pack, group) : null,
    system: {swid: key, source: "Allods", ...system}, flags: {[ID]: {key, ...meta}, ...flags},
    effects: effects.map((effect, i) => ({...effect, _id: id(pack, `${key}/effect/${i}`)}))
  });
}
export function template(name, options = {}, {key = slug(name), group = "Situational"} = {}) {
  return item("effects", name, `${EFFECTS}.effect`, {description: options.description ?? ""},
    {key, group, effects: [effectData(name, options)]});
}
export const ranks = ["Novice", "Seasoned", "Veteran", "Heroic", "Legendary"];
const attributes = {agility:"agility", smarts:"smarts", spirit:"spirit", strength:"strength", vigor:"vigor", vigour:"vigor"};
export function requirements(text) {
  const original = text.replace(/[_*]/g, "");
  const rankPattern = /(?:^|[,;]\s*)(Novice|Seasoned|Veteran|Heroic|Legendary)(?=\s*(?:[,;]|$))/i;
  const rank = original.match(rankPattern)?.[1];
  const source = rank ? original.replace(rankPattern,"").replace(/^[,;]\s*/,"").trim() : original;
  const req = (type, selector, value, label) => ({type, selector, value, label, combinator:"and"});
  const initial = req("rank", "", Math.max(0, ranks.findIndex(r => slug(r) === slug(rank))));
  if (!source) return [initial];
  if (/^or\b| and |\([^)]*,/.test(source)) return [initial, req("other", "", "", original)];
  const parts = source.split(/,\s*/).flatMap(group => group.split(/\s+or\s+/).map((part, index, all) => {
    const die = part.match(/^(.+?)\s+d(\d+)(?:\+\d*)?$/i);
    let entry;
    if (!die) entry = req("other", "", "", part);
    else {
      const name = die[1];
      const attribute = attributes[slug(name)];
      entry = req(attribute ? "attribute" : "skill", attribute ?? slug(name), Number(die[2]), name);
    }
    if (index !== all.length - 1) entry.combinator = "or";
    return entry;
  }));
  return [initial, ...parts];
}
