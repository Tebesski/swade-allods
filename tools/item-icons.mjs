import {readdirSync} from "node:fs";
import {resolve} from "node:path";
import {slug} from "../scripts/shared.mjs";

export const publicRoot = resolve(process.env.FOUNDRY_APP ?? "C:/Program Files/Foundry Virtual Tabletop/resources/app","public");
const assets = readdirSync(resolve(publicRoot,"icons"),{recursive:true}).map(path=>`icons/${path.replaceAll("\\","/")}`)
  .filter(path=>/\.(webp|svg|png)$/i.test(path)).sort();
export const isBuiltInIcon = path => assets.includes(path);

// Each line pairs a subject with the paths that depict it. Earlier subjects take precedence.
const themes = [
  [/crafting|fabricator|workshop|artisa|reverse-engineer|integrity/,/tools\/(smithing|hand)\//],
  [/knuckleduster|rejuve|heartstopper|berserkit|doping|magistim|painkiller|mindbooster|detox|truth-serum|potion|shine|relax|snake-eyes|sparkle/,/consumables\/(potions|medicine)\//],
  [/(?:hotline|rubberized|bull-shot|ammunition|^sleep-slp)/,/weapons\/ammunition\//],
  [/cannibaliser|thrusters|injector|buffering|proximity-sensor|climbing-hooks|powerlegs|detachable-sensor|chest-spikes|fortified-flesh/,/commodities\/tech\//],
  [/armour-weapon-builder|gear-controls/,/tools\/smithing\/.*(anvil|hammer)|icons\/anvil.png/],
  [/toggle-mana/,/commodities\/tech\/detonator-radio/],
  [/enable-grid-inventory-bulk/,/containers\/bags\//],
  [/check-touch|^touch-attack$/, /skills\/melee\/.*(unarmed|punch)|weapons\/fist\//],
  [/desperate-attack|physical-endowment|standing-under-fire/,/skills\/melee\/.*(strike|fist|unarmed)/],
  [/^(tests-and-support-with-spells|arcane-test-or-support)$/, /magic\/symbols\//],
  [/^light-shaping$/, /magic\/light\//],
  [/^academic-shaping$/, /skills\/trades\/academics-book-study-runes/],
  [/^(intuitive-shaping-vigour|anima-shaping)$/, /magic\/life\/heart-cross/],
  [/^leap$/, /skills\/movement\/.*(leap|ball|feet-winged|arrow-up)/],
  [/^drain-life$|^drink-life$/, /magic\/death\/.*(energy|hand|skull)/],
  [/^dowsing$/, /weapons\/wands\/.*wood|magic\/water\/.*drop/],
  [/^chameleon-skin$/, /creatures\/reptiles\/chameleon-camouflage/],
  [/^spider-limbs$/, /creatures\/(webs|invertebrates)\/.*spider/],
  [/^lizardfolk$/, /creatures\/reptiles\/.*(lizard|iguana)/],
  [/^lizardfolk-fangs$|^ogre-jaws$|^orc-tusks$/, /commodities\/bones\/.*(fang|tusk|tooth|jaw)|creatures\/abilities\/.*(bite|mouth)/],
  [/^lizardfolk-claws$|^kobold-claws$/, /creatures\/claws\//],
  [/^minotaur$/, /creatures\/abilities\/bull-head/],
  [/^goblin$|^kobold$|^ogre$|^half-orc$|^orc$/, /creatures\/magical\/.*(ogre|orc|goblin|troll|gremlin)|magic\/control\/fear-fright-monster-grin-green/],
  [/^allogene$|^human$|^hadaganian$/, /environment\/people\/.*(portrait|infantry|bandit|commoner)/],
  [/^hazmat-suit$/, /equipment\/head\/helm-gas-mask-hood-yellow/],
  [/^military-steel-helmet$/, /equipment\/head\/helmet-military-green/],
  [/^manablade$/, /weapons\/swords\/.*(sword-energy|lightsaber|sword-runed-glowing)/],
  [/^cargo-loader-.*-pincer$/, /commodities\/claws\/claw-pincer-grey/],
  [/^manablade-accumulator$/, /commodities\/tech\/.*(energy|battery)|commodities\/treasure\/stone-cracked-lightning-blue/],
  [/^healing-salve$/, /tools\/medical\/.*(bandage|ointment)|consumables\/potions\/.*green/],
  [/^xenophobic|^bigot|^jingoistic/, /skills\/social\/.*(intimidat|thumbs-down|threat)|magic\/control\/fear-fright-mask/],
  [/personal-mana-field|force-field|repelling-ground/,/magic\/defensive\/barrier-shield-dome-deflect-teal/],
  [/mana-shield.*civilian/,/magic\/defensive\/shield-barrier-glowing-blue/],
  [/mana-shield.*military/,/magic\/defensive\/shield-barrier-flaming-pentagon-blue/],
  [/mana-shield.*heavy-duty/,/magic\/defensive\/shield-hex-blue/],
  [/mana-shield|shield-generator/,/magic\/defensive\/shield-barrier-glowing-triangle-teal\.webp/],
  [/^buckler/,/equipment\/shield\/buckler-boss-iron/],
  [/round-shield|target-shield/,/equipment\/shield\/oval-wooden-boss-steel/],
  [/kite-shield/,/equipment\/shield\/kite-wooden-boss-steel-brown/],
  [/tower-shield|breach-shield/,/equipment\/shield\/pavise-wooden/],
  [/assault-shield|militia-shield/,/equipment\/shield\/heater-steel-worn/],
  [/frostguard/,/magic\/water\/.*(ice|frost)/],
  [/ring-of-protection/,/equipment\/finger\/ring-/],
  [/^bracers-of-armor$/, /equipment\/wrist\/.*(bracer|bracelet)/],
  [/armor|armour|hauberk|brigandine|chainmail-vest|corselet|cuirass/,/equipment\/chest\/.*(plate|armor|armour)/],
  [/chainmail-coif|pot-helm|full-helm|steel-helmet|enclosed.*helmet/,/equipment\/head\/.*(helm-viking-iron|helmet-military-green)/],
  [/leather-(cap|jacket)|trenchcoat|camouflage-suit|glide-suit|hazmat-suit/,/equipment\/(chest|head)\/.*(coat|leather)/],
  [/binocular/,/tools\/navigation\/spyglass-telescope-blue/],
  [/rebreather/,/equipment\/head\/gas-mask-hose-rugged/],
  [/breathing-mask|airborne|bottle-of-air/,/equipment\/head\/gas-mask\.webp/],
  [/vis.or|goggles/,/equipment\/head\/.*(goggles|helmet-tech)/],
  [/transceiver|beacon|telecom/,/commodities\/tech\/detonator-radio/],
  [/signal-flares|signal-lamp|glowsticks|midnight-oil/,/sundries\/lights\/.*(lantern|candle-lit-yellow)/],
  [/mineral-detector|skripachev-counter/,/commodities\/tech\/electronics-sensor-eye/],
  [/handcuffs|paralysis|planar-binding/,/sundries\/survival\/cuffs-hand/],
  [/safecracker|glass-cutter|bolt-cutter|break-restraint|lockpicking/,/tools\/hand\/lockpicks-steel-grey/],
  [/hooligan|tool|fabricator|tinker|jury-rigger|artisan|workshop|foreman|engineer/,/tools\/hand\/.*(wrench|hammer-construction)/],
  [/mana-injection|transfusion/,/tools\/laboratory\/injector-needle/],
  [/mana-(jet|tabs)|mana-potion|dissolution-spray|elixir|drug-fiend|addictive|flower-child/,/consumables\/potions\/.*(vial|bottle)/],
  [/^esup$|mre|sustenance|fatty-reservoir|metabolism/,/consumables\/food\//],
  [/grenade|magical-mine|mana-tech-mine|trap-sense/,/weapons\/ammunition\/explosive-/],
  [/ring-of/,/equipment\/finger\/ring-/],
  [/amulet|periapt|talisman|fetish|pearl-of-power|magical-heirloom|scarab/,/equipment\/neck\/.*(amulet|pendant)/],
  [/belt|harness|sheath/,/equipment\/waist\/belt-/],
  [/boots|slippers/,/equipment\/feet\/.*boot/],
  [/gloves|bracers|bracelet/,/equipment\/(hand|wrist)\/.*(glove|bracer|bracelet)/],
  [/robe|cloak|cape/,/equipment\/(back|chest)\/.*(cloak|cape|robe)/],
  [/headband|helm|leather-cap/,/equipment\/head\/.*(headband|hood-leather|helmet)/],
  [/staff-of|^staff$|immovable-rod|rod-of/,/weapons\/staves\//],
  [/quiver/,/containers\/ammunition\/.*quiver/],
  [/hunting-carbine|^carbine$|freimann|artillerist/,/weapons\/guns\/rifle-assault-carbine/],
  [/scattergun/,/weapons\/guns\/shotgun/],
  [/holdout|fulminent-draw|speed-load|ranged-contact|standing-under-fire/,/weapons\/guns\/pistol-handgun/],
  [/crossbow/,/weapons\/crossbows\//],
  [/shortbow/,/weapons\/bows\//],
  [/rapier|longsword|shortsword|greatsword|bastard-sword|sword-and-sorcery|spellsword|retributor|riposte/,/weapons\/swords\//],
  [/main-gauche|dagger|assassin|sneak-attack/,/weapons\/daggers\//],
  [/lance|^spear$/, /weapons\/polearms\/.*(spear|lance)/],
  [/throwing-axe/,/weapons\/axes\//],
  [/maul|breaching-sledge/,/weapons\/hammers\//],
  [/morning-star|^mace$/, /weapons\/maces\//],
  [/cudgel/,/weapons\/clubs\//],
  [/whip/,/weapons\/misc\/.*whip/],
  [/goblin|kobold|ogre|half-orc|^orc$|minotaur|lizardfolk/,/creatures\/(magical|reptiles|abilities)\/.*(goblin|lizard|orc|bull|monster|dinosaur)/],
  [/allogene|human|hadaganian/,/environment\/people\//],
  [/arisen|bone-juju|grave-speak|seance|necromanc|doomed|fear-of-death|deathrattle|no-vital-organs/,/magic\/death\/.*(skull|skeleton)/],
  [/horns|tusks|fangs|no-teeth|jaws|bite|mandibles|tooth-and-nail/,/creatures\/abilities\/bull-head|commodities\/bones\/.*(teeth|jaw)/],
  [/claws|ankle-spurs|one-arm|enormous-hands|spider-limbs|crawler-rig/,/creatures\/claws\//],
  [/aquatic|gills|icthylan|dowsing|water-walking|swimming/,/creatures\/fish\//],
  [/reptilian|serpent|python|toad|frogger|forked-tongue/,/creatures\/(reptiles|amphibians)\//],
  [/earbug|langbug|pheromones|insect/,/creatures\/invertebrates\//],
  [/wings|feather-falling|avian|patagium|raptor|owl|eagle/,/commodities\/materials\/feather-white/],
  [/canine|feline|ursine|fur|familiar|animal|roar|ranger/,/creatures\/mammals\//],
  [/camouflage|chameleon|stealth|conceal|fast-and-silent|elvenkind|invisibility|dust-of-disappearance/,/magic\/perception\/shadow-stealth-eyes/],
  [/electric|lightning|stun|mana-conduit|power-points|mana-techie|accumulator|toggle-mana/,/magic\/lightning\/orb-ball-blue/],
  [/fire|cold|elemental|weather|storm/,/magic\/(fire|water|lightning)\//],
  [/radiation|mana-sick|astral-(mutant|intolerant|tolerant)|walking-source|mutant-surge/,/svg\/radiation|magic\/unholy\/.*(orb|energy)/],
  [/poison|acidic|allerg|terminal|corruption|toxin|numb|drink-life|drain-life|sanguimancy/,/skills\/toxins\//],
  [/heal|recovery|regeneration|rejuvenation|relief|hedge-doctor|biokinesis|blood-flow/,/magic\/life\/heart-cross/],
  [/as.tral-projection|teleport|planar|portable-hole|cape-of-the-mountebank|ethereal|spatio-temporal/,/magic\/movement\/portal-vortex/],
  [/time-loop|timestop|age|short-lived|slow-mo|extended-cast|heavy-sleeper/,/magic\/time\/hourglass/],
  [/premonition|precognition|postcognition|clairvoyance|prophe|locate|sixth-sense|psycho|divin|darksight|sight|detect|sense-beings|eye|vision|scan|senses|blind/,/magic\/perception\/(orb-eye|eye-ringed|third-eye)/],
  [/mind|psioni|esper|mental|telepath|brain|memory|empath|monomania|body-control|domina|suggest|hypno|shaping/,/magic\/perception\/(third-eye|hand-eye)|commodities\/biological\/organ-brain/],
  [/evasi|leap|agilit|reflex|scamper|pace|stride|levitation|maglev|charge|speed|run/,/skills\/movement\//],
  [/nightmare|fear|jumpy|claustro|anathema|grim/,/magic\/control\/fear-fright/],
  [/illusion|mirror-image|confuse|trickster|displacement|projector|decept/,/magic\/(perception|control)\/.*(mask|hypnosis|shadow)/],
  [/bless|servant-of-light|sacred|templar|holy|courage|sanctuary|ward|protect|barrier|shield|bodyguard|take-the-hit|deflect|parry|resist/,/magic\/(holy|defensive)\/.*(shield|barrier)/],
  [/light|phosphor|flare/,/magic\/light\//],
  [/glyph|seal|cryptomancy|scribe|spellbook|book|shaping|academ|knowledge|unified|memory|meticulous|lore|manual|arcane|archmage|wizard/,/sundries\/books\/book-symbol/],
  [/scream|screecher|sonic|mute|hearing|ears|clairaudience/,/magic\/sonic\//],
  [/tremor|ground|earth|burrow|digging|toughness/,/magic\/earth\//],
  [/nature|wilderness|survival|plant|terrain|drows|droai|shelter/,/magic\/nature\//],
  [/conjur|summon|potent|new-powers|warlock|eldritch/,/magic\/symbols\//],
  [/wound|skin|flesh|bones|blood|decay|body|frail|physical|organs|mutation/,/skills\/wounds\//],
  [/bully|prejudice|xenophob|bigot|persuasion|selfless|empath|leader|social|class|friend|idealis|humour|jingo|amorous|law-enforcement|rebellious|duty|branded|cocky|bounty/,/skills\/social\//],
  [/mend|rust|m-e-c-h|mana-tech|cargo-loader|specialisation|augment|vehicle|vessel|one-man-crew/,/commodities\/tech\//],
  [/luck|fortune|favou?red|loophole|wish/,/magic\/control\/buff-luck/],
  [/brand|cursed|superstitious|evil|corrupt|spirit|sin/,/magic\/unholy\//],
  [/brawl|strike|fighter|fighting|martial|rage|anger|savagery|charge|relentless|scrapper|close-contact/,/skills\/melee\//],
  [/calm|repel|attract|impede|backlash|retr[ib]|touch|desperate|opportunistic/,/magic\/control\//]
];

const categories = {
  gear:/icons\/(tools|equipment|sundries|commodities\/tech)\//,
  equipment:/icons\/(equipment|weapons|creatures\/claws)\//,
  backgrounds:/icons\/(magic|sundries\/books)\//,
  powers:/icons\/magic\//, edges:/icons\/(skills|magic|sundries\/books)\//,
  hindrances:/icons\/(skills\/wounds|skills\/social|magic\/control|magic\/unholy)\//,
  mutations:/icons\/(creatures|skills\/wounds|commodities\/biological)\//,
  effects:/icons\/(magic|skills\/wounds)\//,
  ancestries:/icons\/(environment\/people|creatures\/magical)\//,
  skills:/icons\/skills\//, actions:/icons\/skills\//, macros:/icons\/(skills|tools|magic)\//
};

function pick(list,key,description="") {
  if (!list.length) return;
  const words = new Set(key.split("-").filter(word=>word.length>2));
  const details = new Set(slug(description.replace(/<[^>]+>/g," ")).split("-").filter(word=>word.length>3));
  let best = -1, choices = [];
  for (const path of list) {
    const wordsInPath = new Set(path.split("/").at(-1).split(/[.-]/));
    let score = 0;
    for (const word of wordsInPath) score += words.has(word) ? 10 : details.has(word) ? 1 : 0;
    if (score>best) { best=score; choices=[]; }
    if (score===best) choices.push(path);
  }
  // Stable variants let related entries use related art without always sharing the same image.
  let hash = 0;
  for (const char of key) hash = (Math.imul(31,hash)+char.charCodeAt(0)) >>> 0;
  return choices[hash%choices.length];
}

export function itemIcon(pack,document) {
  const name = slug(document.name);
  const description = document.system?.description ?? document.description ?? "";
  if (/faith-s-favoured|^scope$|weapon-gimble|^power-gauntlet$|mana-battery|^single-charge-via-charger$/.test(name) && isBuiltInIcon(document.img)) return document.img;
  for (const [subject,pattern] of themes) if (subject.test(name)) {
    const icon = pick(assets.filter(path=>pattern.test(path)),name,description);
    if (icon) return icon;
  }
  if (isBuiltInIcon(document.img) && !/^(icons\/svg\/(aura|lightning|shield|dice-target)\.svg|icons\/anvil\.png)$/.test(document.img)) return document.img;
  return pick(assets.filter(path=>(categories[pack] ?? /icons\/tools\//).test(path)),name,description);
}
