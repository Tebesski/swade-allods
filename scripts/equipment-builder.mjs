import {EFFECTS, ID, escape, report} from "./shared.mjs";
import {accessories, weaponForms} from "./weapon-accessory-data.mjs";
import {
  availableAbilities, buildEquipmentSource, coverName, defaultDraft, deriveEquipment, enchantments, icons, kinds, money,
  qualities, rechargeCosts, recharges, technologies, tiers
} from "./equipment-rules.mjs";

const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api;
const supportedActors = new Set(["character","npc","vehicle"]);
let singleton;
let catalogRequest;
const readCatalog = () => catalogRequest ??= fetch(`modules/${ID}/content/equipment-abilities.json`)
  .then(response=>{
    if (!response.ok) throw new Error("Could not load the equipment ability catalog.");
    return response.json();
  }).catch(error=>{ catalogRequest = undefined; throw error; });

const signed = n => n > 0 ? `+${n}` : n<0 ? `−${-n}` : "0";
const title = text => text[0].toUpperCase()+text.slice(1);
const tierLabel = ([name,price]) => `${name} · ${money(price)}`;
const automaticTierLabel = tech => `Automatic · ${tierLabel(tiers[technologies[tech].tier-1])}`;
const itemIcon = draft => draft.img || (draft.kind==="accessory" ? accessories[draft.accessory].img : icons[draft.kind][0][1]);
const glyphicon = (icon) => `<i class="fa-solid fa-${icon}" aria-hidden="true"></i>`;
const option = ([value,label],current) => `<option value="${escape(value)}" ${String(value)===String(current)?"selected":""}>${escape(label)}</option>`;
const select = (key,label,choices,draft) => `<label class="allods-field"><span>${label}</span><select name="${key}">${choices.map(entry=>option(entry,draft[key])).join("")}</select></label>`;
const field = (key,label,draft,{type = "text", extra = "", className = ""} = {}) =>
  `<label class="allods-field ${className}"><span>${label}</span><input name="${key}" type="${type}" value="${escape(draft[key])}" ${extra}></label>`;
const area = (key,label,draft,placeholder) => `<label class="allods-field"><span>${label}</span><textarea name="${key}" rows="2"
  placeholder="${escape(placeholder)}">${escape(draft[key])}</textarea></label>`;
const check = (key,label,checked) => `<label class="allods-check"><input type="checkbox" name="${key}" ${checked?"checked":""}><span>${label}</span></label>`;
const actionButton = (action,icon,label,extra="") => `<button type="button" data-action="${action}" ${extra}>${icon?glyphicon(icon):""}${label}</button>`;
const selectedTokens = () => Array.from(canvas?.tokens?.controlled ?? [], token=>{
  const actor = token.actor;
  return {uuid:token.document.uuid,name:token.name,actor,img:token.document.texture.src,
    reason:!actor ? "Missing actor" : !supportedActors.has(actor.type) ? "Inventory unavailable" : !actor.isOwner ? "Actor ownership required" : ""};
});

function itemFolders() {
  const folders = game.folders.filter(folder=>folder.type==="Item");
  const folderMap = new Map(folders.map(folder=>[folder.id,folder]));
  const path = folder => {
    const names = [folder.name];
    const seen = new Set([folder.id]);
    for (let parent=folder.folder; parent && folderMap.has(parent.id) && !seen.has(parent.id); parent=parent.folder) {
      seen.add(parent.id);
      names.unshift(parent.name);
    }
    return names.join(" / ");
  };
  return [["","No folder"],...folders.map(folder=>[folder.id,path(folder)]).sort((a,b)=>a[1].localeCompare(b[1]))];
}

function iconFields(draft) {
  const img = itemIcon(draft);
  return `<div class="allods-icon-row"><img class="allods-icon-preview" data-icon-preview src="${escape(img)}" alt="">
    <div class="allods-icon-fields">${field("img","Icon path",draft,{extra:'placeholder="Use default artwork"'})}
      <div class="allods-icon-choices">${icons[draft.kind].map(([name,path])=>
      actionButton("chooseIcon","",escape(name),`data-path="${escape(path)}"`)).join("")}
      ${actionButton("browseIcon","image","Browse…")}</div>
    </div></div>`;
}

function designFields(draft) {
  if (draft.kind==="accessory") return `<div class="allods-form-stack">
    ${select("accessory","Accessory",Object.entries(accessories).map(([id,entry])=>[id,entry.name]),draft)}
    ${field("name","Item name",draft,{extra:`maxlength="100" placeholder="${accessories[draft.accessory].name}"`})}
    ${iconFields(draft)}
    ${area("description","Additional description",draft,"Optional details")}
  </div>`;
  const availableTech = Object.entries(technologies).filter(([,tech])=>!tech.firearm || draft.kind==="weapon")
    .map(([id,{label,tier,points}])=>[id,`${label} · ${tiers[tier-1][0]} · ${points} pts`]);
  return `<div class="allods-form-stack">
    ${field("name","Item name",draft,{extra:'required maxlength="100" placeholder="e.g. Imperial sabre"'})}
    ${iconFields(draft)}
    <fieldset><legend>Design rules</legend><div class="allods-fields">
      ${select("tech","Manufacture",availableTech,draft)}
      ${select("enchantment","Enchantment",enchantments.map((name,i)=>[i,i?`${name} · +${i} pts · +${i} tiers`:name]),draft)}
      ${select("tier","Base purchase tier override",[["",automaticTierLabel(draft.tech)],...tiers.map((tier,i)=>[i+1,tierLabel(tier)])],draft)}
      ${select("quality","Quality",Object.entries(qualities).map(([name,n])=>[name,n?`${title(name)} · ${signed(n)} pts · ${signed(n)} tiers`:title(name)]),draft)}
      <div data-luxury hidden>${field("luxuryPrice","Luxury price override",draft,{type:"number",extra:'min="250000" step="1" placeholder="250000"'})}</div>
    </div></fieldset>
    ${area("description","Description",draft,"Appearance, origin, and trappings")}
  </div>`;
}

function deliveryFields(draft) {
  return `<div class="allods-form-stack">
    <fieldset><legend>Items directory</legend>${select("folder","World item folder",itemFolders(),draft)}</fieldset>
    <fieldset><legend>Better Effects flags</legend><div class="allods-form-stack">
      <div class="allods-inline">${field("tags","Custom flags",draft,{extra:'placeholder="e.g. silver, imperial-issue"'})}
        ${actionButton("pickFlag","tags","Browse flags")}</div>
      ${select("activation","Flags apply while",[["equipped","Equipped"],["carried","Carried"]],draft)}
      <div class="allods-tags" data-tags></div>
    </div></fieldset>
    ${area("notes","Item notes",draft,"Situational rulings or additional instructions")}
    </div>`;
}

function optionFields(draft,plan,catalog) {
  const {has} = plan;
  const titled = rows=>[["","Choose…"],...rows.map(entry=>[entry.id,entry.name])];
  return [
    has("two-handed") && select("handed","Two-Handed benefit",titled(catalog.handed),draft),
    has("elemental") && select("element","Elemental benefit",titled(catalog.elemental),draft),
    plan.shield && plan.shield.size!=="small" && check("viewport","Viewport",draft.viewport),
    has("area-effect") && select("area","Template",[["small","Small burst (4 pts)"],["medium","Medium burst (8 pts)"],
      ["large","Large burst (12 pts)"],["cone","Cone (4 pts)"]],draft),
    has("very-low-powered") && select("lowerDamage","Ranged damage",[["2d4","2d4"],["1d10","1d10"]],draft),
    plan.missile && field("shots","Ammunition capacity",draft,{type:"number",extra:'min="1" step="1"'}),
    plan.missile && field("ammo","Ammunition name",draft,{extra:'placeholder="e.g. arrows"'}),
    plan.ranged && select("weaponForm","Weapon form",Object.entries(weaponForms),draft),
    plan.armorVs>0 && field("protection","Protection damage type",draft),
    has("environmental") && field("hazard","Environmental hazard",draft),
    has("mystic-edge") && field("mystic","Granted Edge",draft),
    (has("minor-hindrance") || has("major-hindrance")) && field("curse","Hindrance",draft),
    plan.charged.length>0 && select("recharge","Recharge",[["","Choose…"],...recharges.map((label,index)=>
      [index,`${label} (${signed(-rechargeCosts[index])} pts)`])],draft),
    plan.charged.length>0 && field("capacity","Charge capacity",draft,{type:"number",extra:'min="1" step="1"'}),
    plan.charged.length>0 && select("chargeMode","Charge triggers on hit",[["chosen","At wielder’s discretion"],["automatic","Automatically"]],draft)
  ].filter(Boolean).join("");
}

function customAbilities(draft) {
  return draft.custom.map((ability,i)=>`<div class="allods-custom">
    <div class="allods-custom-inputs">
      ${field(`custom-${i}-name`,"Ability name",{[`custom-${i}-name`]:ability.name})}
      ${field(`custom-${i}-points`,"Points",{[`custom-${i}-points`]:ability.points},{type:"number",extra:'step="1"'})}
      ${actionButton("removeCustom","trash","",`data-index="${i}" aria-label="Remove custom ability"`)}
    </div>
    ${area(`custom-${i}-text`,"Rule",{[`custom-${i}-text`]:ability.text},"Describe how the ability works")}
    ${Number(draft.enchantment)?check(`custom-${i}-magic`,"Magical property",ability.magic):""}
  </div>`).join("");
}

function abilitiesFields(draft,plan,catalog,{query,filter,catalogFocus}) {
  const {has} = plan;
  const options = optionFields(draft,plan,catalog);
  const selected = plan.selected.map(ability=>`<article class="allods-chosen">
    <div class="allods-chosen-head"><span class="allods-points ${ability.points<0?"is-offset":""}">${signed(ability.points)}</span><strong>${escape(ability.name)}</strong>
      ${actionButton("toggleAbility","xmark","",`data-id="${ability.id}" aria-label="Remove ${escape(ability.name)}"`)}</div>
    <p>${escape(ability.text)}</p>
    ${ability.points>0 ? `<div class="allods-checks">
      ${Number(draft.enchantment)?check(`ability-${ability.id}-magic`,"Magical property",ability.magic):""}
      ${draft.kind==="weapon"?check(`ability-${ability.id}-charged`,"Uses a charge",ability.charged):""}</div>`:""}
  </article>`).join("");
  const catalogControls = catalogFocus ? `<div class="allods-catalog-focus">
    <strong>${glyphicon("filter")} ${escape(catalogFocus.label)}</strong>
    ${actionButton("clearCatalogFocus","arrow-left","Back to catalog")}
  </div>` : `<div class="allods-inline">
      ${field("query","Search abilities",{query},{type:"search",extra:'placeholder="Search name or rule" autocomplete="off"'})}
      ${select("filter","Point value",[["all","All values"],["benefit","Positive"],["drawback","Drawbacks"],["free","Zero"]],{filter})}
    </div>`;
  return `<div class="allods-form-stack">
    ${catalogControls}
    <div class="allods-catalog" data-catalog aria-label="${escape(catalogFocus?.label ?? "Ability results")}" tabindex="0"></div>
    <section class="allods-selection" data-chosen tabindex="-1"><div class="allods-section-title"><h3>Chosen abilities</h3>
      ${actionButton("addCustom","plus","Custom ability")}</div>
      ${selected || draft.custom.length ? `<div class="allods-chosen-list">${selected}${customAbilities(draft)}</div>`
        : '<p class="allods-muted">Choose abilities to spend points or add drawbacks.</p>'}
    </section>
    ${options ? `<fieldset><legend>Ability options</legend><div class="allods-fields">${options}</div></fieldset>` : ""}
    ${draft.kind==="weapon"?`<fieldset><legend>Weapon trappings</legend><div class="allods-checks">
      ${check("natural","Natural weapon",draft.natural)}
      ${check("nonlethal","Nonlethal only",draft.nonlethal)}
      ${has("entangling")?check("entangleOnly","Entangle only",draft.entangleOnly):""}
    </div></fieldset>`:draft.kind==="shield"?`<fieldset><legend>Shield trappings</legend>
      ${check("nonlethal","Nonlethal only",draft.nonlethal)}
    </fieldset>`:""}
  </div>`;
}

class EquipmentBuilder extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id:"allods-equipment-builder",classes:["allods-equipment-builder"],tag:"form",
    window:{title:"Allods Armour & Weapon Builder",icon:"fa-solid fa-hammer",resizable:true},
    position:{width:980,height:790},
    actions:{
      chooseKind(_event,button){ this.changeKind(button.dataset.kind); },
      chooseView(_event,button){ this.changeView(button.dataset.view); },
      chooseIcon(_event,button){ this.setIcon(button.dataset.path); },
      browseIcon(){ this.browseIcon(); },
      pickFlag(){ this.pickFlag(); },
      toggleAbility(_event,button){ this.toggleAbility(button.dataset.id); },
      followTip(_event,button){ this.followTip(Number(button.dataset.issue),Number(button.dataset.fix)); },
      clearCatalogFocus(){
        this.catalogFocus = null;
        this.replacePanel({reset:true});
        this.find('[name="query"]')?.focus({preventScroll:true});
      },
      addCustom(){ this.draft.custom.push({name:"",points:0,text:"",magic:false}); this.replacePanel(); },
      removeCustom(_event,button){ this.draft.custom.splice(Number(button.dataset.index),1); this.replacePanel(); },
      create(){ return this.commit(false); },
      give(){ return this.commit(true); },
      exportItem(){ this.exportItem(); }
    }
  };
  static PARTS = {builder:{template:`modules/${ID}/templates/equipment-builder.hbs`}};

  constructor(catalog) {
    super();
    this.catalog = catalog;
    this.draft = defaultDraft();
    this.view = "design";
    this.query = "";
    this.filter = "all";
    this.catalogFocus = null;
    this.kindStates = new Map();
    this.scrollPositions = new Map();
    this.busy = false;
    this.delivery = null;
  }

  async _onRender(context,options) {
    await super._onRender(context,options);
    this.element.addEventListener("input",event=>this.edit(event.target));
    this.element.addEventListener("submit",event=>event.preventDefault());
    this.refreshHook ??= Hooks.on("controlToken",()=>queueMicrotask(()=>{if (this.rendered) this.updateSidebar();}));
    this.replacePanel();
  }

  async _onClose(options) {
    if (this.refreshHook) Hooks.off("controlToken",this.refreshHook);
    if (singleton===this) singleton = undefined;
    await super._onClose(options);
  }

  get plan() { return deriveEquipment(this.draft,this.catalog); }
  get recipients() { return this.delivery?.recipients ?? selectedTokens(); }
  find(selector) { return this.element.querySelector(selector); }

  get panelKey() { return `${this.draft.kind}:${this.view}`; }

  rememberScroll() {
    this.scrollPositions.set(this.panelKey,{
      top:this.find(".allods-builder-body").scrollTop,catalogTop:this.find("[data-catalog]")?.scrollTop ?? 0
    });
  }

  changeView(view) {
    if (view===this.view) return;
    this.rememberScroll();
    this.view = view;
    this.replacePanel({restore:true});
  }

  replacePanel({reset=false,restore=false}={}) {
    const {draft,catalog,query,filter,catalogFocus} = this;
    const panel = this.find("[data-panel]");
    const pane = this.find(".allods-builder-body");
    const saved = restore ? this.scrollPositions.get(this.panelKey) ?? {top:0,catalogTop:0}
      : {top:pane.scrollTop,catalogTop:this.find("[data-catalog]")?.scrollTop ?? 0};
    panel.innerHTML = this.view==="design" ? designFields(draft) :
      this.view==="abilities" ? abilitiesFields(draft,this.plan,catalog,{query,filter,catalogFocus}) : deliveryFields(draft);
    for (const button of this.element.querySelectorAll("[data-view],[data-kind]")) {
      button.setAttribute("aria-pressed",String((button.dataset.view ?? button.dataset.kind)===(button.dataset.view?this.view:this.draft.kind)));
      if (button.dataset.view==="abilities") button.hidden = draft.kind==="accessory";
    }
    this.updateCatalog();
    const newCatalog = this.find("[data-catalog]");
    if (newCatalog) newCatalog.scrollTop = reset?0:saved.catalogTop;
    pane.scrollTop = reset?0:saved.top;
    this.updateSidebar();
  }

  changeKind(kind) {
    if (this.busy || this.delivery || kind===this.draft.kind) return;
    this.rememberScroll();
    const {draft,view,query,filter,catalogFocus} = this;
    this.kindStates.set(draft.kind,{draft,view,query,filter,catalogFocus});
    Object.assign(this,this.kindStates.get(kind) ?? {
      draft:{...defaultDraft(),kind},view:"design",query:"",filter:"all",catalogFocus:null
    });
    this.replacePanel({restore:true});
  }

  edit(input) {
    if (!input.name || this.busy || this.delivery) return;
    const name = input.name;
    const value = input.type==="checkbox" ? input.checked : input.value;
    if (name==="query" || name==="filter") {
      this[name] = value;
      this.updateCatalog();
      return;
    }
    const ability = name.match(/^ability-(.+)-(magic|charged)$/);
    const custom = name.match(/^custom-(\d+)-(name|points|text|magic)$/);
    if (ability) {
      const choice = this.draft.choices.find(a=>a.id===ability[1]);
      if (choice) choice[ability[2]] = value;
      if (ability[2]==="charged") {
        if (!this.draft.choices.some(a=>a.charged)) this.draft.recharge = "";
        this.replacePanel();
        this.find(`[name="${name}"]`)?.focus({preventScroll:true});
        return;
      }
    } else if (custom) {
      this.draft.custom[Number(custom[1])][custom[2]] = value;
    } else if (Object.hasOwn(this.draft,name)) this.draft[name] = value;
    if (name==="img") this.updateIcon();
    if (name==="area" || name==="accessory") this.replacePanel();
    else this.updateSidebar();
  }

  updateIcon() {
    const image = this.find("[data-icon-preview]");
    if (image) image.src = itemIcon(this.draft);
  }

  setIcon(path) {
    if (!this.rendered || this.delivery) return;
    this.draft.img = path;
    const input = this.find('[name="img"]');
    if (input) input.value = path;
    this.updateIcon();
    this.updateSidebar();
  }

  browseIcon() {
    return new foundry.applications.apps.FilePicker.implementation({type:"image",current:this.draft.img,
      callback:path=>this.setIcon(path)}).render({force:true});
  }

  pickFlag() {
    const flags = game.modules.get(EFFECTS)?.api?.catalogFlags?.() ?? [];
    return game.modules.get("swade-better-setting")?.api?.openChoicePicker?.({choices:flags.map(flag=>({key:flag,name:flag})),window:{title:"Add Better Effects Flag"},onSelect:key=>{
      if (this.delivery || !this.rendered) return;
      const list = this.draft.tags.split(",").map(tag=>tag.trim()).filter(Boolean);
      if (!list.includes(key)) list.push(key);
      this.draft.tags = list.join(", ");
      const input = this.find('[name="tags"]');
      if (input) input.value = this.draft.tags;
      this.updateSidebar();
    }});
  }

  toggleAbility(id) {
    if (this.busy || this.delivery) return;
    const list = this.draft.choices;
    const index = list.findIndex(pick=>pick.id===id);
    if (index<0) {
      const definition = this.catalog[this.draft.kind].find(ability=>ability.id===id);
      const magical = ["indestructible","mystic-edge","returning","weightless"].includes(id);
      list.push({id,magic:magical,charged:id==="stun-charge"});
    } else {
      list.splice(index,1);
      if (!list.some(pick=>pick.charged)) this.draft.recharge="";
      if (id==="entangling") this.draft.entangleOnly=false;
    }
    this.replacePanel();
    this.find(`[data-catalog] [data-id="${id}"]`)?.focus({preventScroll:true});
  }

  followTip(issue,fix) {
    if (this.busy || this.delivery) return;
    const action = this.plan.issues[issue]?.actions[fix];
    if (!action) return;
    this.rememberScroll();
    this.view = action.view;
    this.catalogFocus = action.ids ? action : null;
    this.replacePanel({reset:true});
    const destination = action.field ? this.find(`[name="${action.field}"]`)
      : this.find(action.chosen ? "[data-chosen]" : "[data-catalog]");
    destination?.focus({preventScroll:true});
    destination?.scrollIntoView({block:"nearest"});
  }

  updateCatalog() {
    const host = this.find("[data-catalog]");
    if (!host) return;
    const typed = this.query.trim().toLowerCase();
    const entries = availableAbilities(this.catalog,this.draft.kind).filter(ability=>this.catalogFocus
      ? this.catalogFocus.ids.includes(ability.id)
      : (!typed || `${ability.name} ${ability.text}`.toLowerCase().includes(typed)) &&
        (this.filter==="all" || this.filter===(ability.points>0?"benefit":ability.points<0?"drawback":"free")));
    host.innerHTML = entries.map(ability=>{
      const selected = this.draft.choices.some(choice=>choice.id===ability.id);
      return `<button type="button" class="allods-catalog-choice" data-action="toggleAbility" data-id="${ability.id}" aria-pressed="${selected}" data-tooltip-text="${escape(ability.text)}">
        <span class="allods-points ${ability.points<0?"is-offset":""}">${signed(ability.points)}</span>
        <span class="allods-catalog-copy"><strong>${escape(ability.name)}</strong><span>${escape(ability.text)}</span></span>
        ${glyphicon(selected?"check":"plus")}</button>`;
    }).join("") || '<p class="allods-muted">No abilities match this search.</p>';
  }

  updateSidebar() {
    const p = this.plan;
    const d = this.draft;
    const titleText = d.name.trim() || p.accessory?.name || `New ${kinds[d.kind].toLowerCase()}`;
    const typeName = p.shield ? `${title(p.shield.size)} Shield` : kinds[d.kind];
    const budget = p.accessory ? `<p class="allods-muted">${escape(p.accessory.description)}</p>` : `<div class="allods-budget ${p.remaining<0?"is-over":""}">
      <div><strong>${p.spent} / ${p.budget}</strong> ability points</div>
      ${p.budget>0?`<progress value="${Math.max(0,Math.min(p.spent,p.budget))}" max="${p.budget}" aria-label="Ability points spent"></progress>`:""}
      <span>${p.remaining<0?`${-p.remaining} over budget`:`${p.remaining} remaining`}</span></div>`;
    this.find("[data-summary]").innerHTML = `<div class="allods-summary-item">
      <img src="${escape(itemIcon(d))}" alt=""><div><h3>${escape(titleText)}</h3>
      <p>${escape(typeName)} · ${escape(tiers[p.tier-1][0])}</p></div>
    </div>${budget}<dl class="allods-stats">${this.summaryStats(p).map(([label,value])=>`<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>`;
    const automaticTier = this.find('[name="tier"] option[value=""]');
    if (automaticTier) automaticTier.textContent = automaticTierLabel(d.tech);
    const tags = this.find("[data-tags]");
    if (tags) tags.innerHTML = p.tags.map(tag=>`<span>${escape(tag)}</span>`).join("");
    const luxury = this.find("[data-luxury]");
    if (luxury) luxury.hidden = p.tier!==11;
    const recipients = this.recipients;
    this.updateRecipients(recipients);
    const errors = this.find("[data-errors]");
    errors.hidden = !p.errors.length;
    errors.innerHTML = p.issues.length ? `<ul>${p.issues.map(({message,actions},issue)=>`<li><span>${escape(message)}</span>
      ${actions.length ? `<div class="allods-tip-actions">${actions.map(({label,ids},fix)=>
        actionButton("followTip",ids?"filter":"arrow-up-right-from-square",escape(label),`data-issue="${issue}" data-fix="${fix}"`)).join("")}</div>` : ""}
      </li>`).join("")}</ul>`:"";
    const disabled = this.busy || (!d.name.trim() && !p.accessory) || p.errors.length>0;
    this.find('[data-action="create"]').disabled = disabled || Boolean(this.delivery);
    this.find('[data-action="exportItem"]').disabled = disabled;
    const give = this.find('[data-action="give"]');
    give.disabled = disabled || !recipients.length || recipients.some(recipient=>recipient.reason);
    give.lastElementChild.textContent = this.delivery ? "Retry remaining copies" : recipients.length ? `Create & give to ${recipients.length}` : "Create & give";
    for (const input of this.element.querySelectorAll("[data-panel] input,[data-panel] select,[data-panel] textarea,[data-panel] button,[data-kind]"))
      input.disabled = this.busy || Boolean(this.delivery);
    this.find("[data-status]").textContent = this.delivery?.message ?? (this.busy?"Saving…":"");
  }

  summaryStats(plan) {
    const stats = [["Price",money(plan.price)],["Bulk",plan.bulk]];
    if (plan.accessory) return stats;
    const baseTier = tiers[plan.effectiveTier-1]?.[0] ?? "Above Luxury";
    const adjustments = [
      plan.quality && `${signed(plan.quality)} ${title(this.draft.quality)}`,
      plan.unused && `${signed(-plan.unused)} unused points`
    ].filter(Boolean);
    stats.push(["Base purchase tier",baseTier]);
    if (adjustments.length) stats.push(["Tier adjustments",adjustments.join(" · ")]);
    stats.push(["Min. Strength",plan.str?`d${plan.str}`:"—"]);
    if (plan.shield) {
      stats.push(["Parry",signed(plan.parry)],["Bash",plan.damage.replace("@str","Str")],
        ["Raise",plan.raiseDice?`d${plan.raiseDie}`:"—"],["Bash AP",plan.ap],
        ["Cover",coverName(plan.shield.cover)],["Crouched or prone",coverName(plan.shield.crouchedCover)],
        ["Shield Armour",plan.shield.armour ?? "—"],["Toughness",plan.structure==="Indestructible"?"Infinite":plan.structure]);
    } else if (this.draft.kind==="weapon") {
      stats.push(["Damage",plan.damage.replace("@str","Str") || "—"],["Raise",plan.raiseDice?`d${plan.raiseDie}`:"—"],["Range",plan.range || "Melee"],
        ["AP",plan.ap],["Parry",signed(plan.parry)],["Toughness",plan.structure]);
      if (plan.rof>1) stats.push(["RoF",plan.rof]);
      if (plan.reach) stats.push(["Reach",`${plan.reach}″`]);
    } else {
      stats.push(["Armour",`${plan.armour}${plan.extraArmor?` + ${plan.extraArmor} reinforced`:""}`],
        ["Coverage",Object.keys(plan.locations).filter(key=>plan.locations[key]).map(title).join(", ")]);
      if (plan.soak) stats.push(["Ablative",plan.soak]);
    }
    return stats;
  }

  updateRecipients(recipients) {
    this.find("[data-recipient-count]").textContent = String(recipients.length);
    const host = this.find("[data-recipients]");
    const completed = this.delivery?.completed ?? new Set();
    if (!recipients.length) {
      host.innerHTML = '<p class="allods-muted">Select tokens on the scene to give each one a copy.</p>';
      return;
    }
    const shared = recipients.some((recipient,i)=>recipient.actor && recipients.slice(0,i).some(other=>other.actor?.uuid===recipient.actor.uuid));
    host.innerHTML = `<ul>${recipients.map(recipient=>`<li><img src="${escape(recipient.img || "icons/svg/mystery-man.svg")}" alt="">
      <div><strong>${escape(recipient.name)}</strong>${recipient.reason ? `<small class="allods-problem">${escape(recipient.reason)}</small>`
        : completed.has(recipient.uuid)?'<small>Copy delivered</small>':""}</div></li>`).join("")}</ul>
      ${shared?'<p class="allods-muted">Linked tokens share an inventory. Each selected token adds one copy.</p>':""}`;
  }

  validatedSource() {
    const plan = this.plan;
    const source = buildEquipmentSource(this.draft,plan,this.catalog);
    if (!source.name || plan.errors.length) throw new Error(plan.errors[0] ?? "Enter an item name.");
    return source;
  }

  exportItem() {
    if (this.busy) return;
    try {
      const source = this.validatedSource();
      const item = new CONFIG.Item.documentClass({...source,folder:null});
      item.validate({strict:true});
      item.exportToJSON();
    } catch (error) { report(error); }
  }

  async commit(give) {
    if (this.busy || this.delivery && !give) return;
    this.busy = true;
    this.updateSidebar();
    try {
      const recipients = give ? this.recipients : [];
      if (give && !recipients.length) throw new Error("Select at least one token to give copies.");
      const blocked = recipients.find(recipient=>recipient.reason);
      if (blocked) throw new Error(`${blocked.name} · ${blocked.reason}`);
      if (!this.delivery) {
        const source = this.validatedSource();
        if (source.folder && game.folders.get(source.folder)?.type!=="Item") throw new Error("Choose an existing Items folder.");
        const cls = CONFIG.Item.documentClass;
        if (!cls.canUserCreate(game.user)) throw new Error("Creating a world item requires Items creation permission.");
        new cls(source).validate({strict:true});
        const single = await cls.create(source,{renderSheet:false});
        if (!single) throw new Error("Foundry did not create the item.");
        this.delivery = {item:single,source,recipients,completed:new Set(),message:""};
      }
      const {item,source,completed} = this.delivery;
      for (const recipient of recipients) {
        if (completed.has(recipient.uuid)) continue;
        const token = await foundry.utils.fromUuid(recipient.uuid);
        const actor = token?.actor;
        if (!actor?.isOwner || !supportedActors.has(actor.type)) throw new Error(`Cannot deliver to ${recipient.name}.`);
        const copy = foundry.utils.deepClone({...source,folder:null});
        const [embedded] = await actor.createEmbeddedDocuments("Item",[copy],{renderSheet:false});
        if (!embedded) throw new Error(`Foundry did not add the item to ${recipient.name}.`);
        completed.add(recipient.uuid);
      }
      ui.notifications.info(give ? `Created ${item.name} and delivered ${completed.size} ${completed.size===1?"copy":"copies"}.` : `Created ${item.name}.`);
      await this.close();
      await item.sheet.render({force:true});
    } catch (error) {
      if (this.delivery) this.delivery.message = `World item saved. ${this.delivery.completed.size} of ${this.delivery.recipients.length} copies delivered. ${error.message}`;
      report(error);
    } finally {
      this.busy = false;
      if (this.rendered) this.updateSidebar();
    }
  }
}

export async function openEquipmentBuilder() {
  const catalog = await readCatalog();
  const style = `/modules/${ID}/styles/equipment-builder.css`;
  if (!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>new URL(link.href).pathname===style)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = style;
    document.head.append(link);
  }
  singleton ??= new EquipmentBuilder(catalog);
  if (!singleton.rendered) await singleton.render({force:true});
  singleton.bringToFront();
  return singleton;
}
