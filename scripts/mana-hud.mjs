import {ID, flag, report} from "./shared.mjs";
import {model} from "./gear-state.mjs";
import {activeFieldMeter} from "./mana-field.mjs";
import {activeShieldMeter} from "./mana-shield.mjs";

const setting = "manaHudPositions";
const readers = new Map([["shield",activeShieldMeter],["field",activeFieldMeter]]);
const widgets = new Map();
const margin = 8;
let layer;
let frame;

function ownedDevices(scene) {
  const items = new Map();
  const add = item => {
    if (item?.isOwner && item.actor?.isOwner && readers.has(model(item))) items.set(item.uuid,item);
  };
  const actors = new Set(Array.from(scene.tokens,token=>token.actor));
  actors.add(game.user.character);
  for (const actor of actors) if (actor?.isOwner) actor.items.forEach(add);
  for (const region of scene.regions) {
    const field = flag(region,"fieldDevice");
    if (field) add(foundry.utils.fromUuidSync(field));
  }
  return items;
}

const preferenceKey = uuid => `${game.world.id}/${game.user.id}/${uuid}`;

function keepPosition(uuid,position) {
  const positions = {...game.settings.get(ID,setting),[preferenceKey(uuid)]:position};
  void game.settings.set(ID,setting,positions).catch(report);
}

function place(element,position) {
  const between = (value,limit) => Math.max(margin,Math.min(value,limit-margin));
  const x = between(position.x,innerWidth-element.offsetWidth);
  const y = between(position.y,innerHeight-element.offsetHeight);
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  return {x,y};
}

function dragWidget(element,handle,uuid) {
  let drag;
  element.addEventListener("pointerdown",event=>{
    if (event.button!==0 || drag || event.target.closest("button")) return;
    event.preventDefault();
    handle.focus({preventScroll:true});
    const {left:x,top:y} = element.getBoundingClientRect();
    drag = {id:event.pointerId, x,y,startX:event.clientX,startY:event.clientY,position:null};
    element.setPointerCapture(event.pointerId);
    element.classList.add("is-dragging");
  });
  element.addEventListener("pointermove",event=>{
    if (drag?.id!==event.pointerId) return;
    drag.position = place(element,{x:drag.x+event.clientX-drag.startX,y:drag.y+event.clientY-drag.startY});
  });
  const finish = event=>{
    if (drag?.id!==event.pointerId) return;
    if (drag.position) keepPosition(uuid,drag.position);
    drag = null;
    element.classList.remove("is-dragging");
  };
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) element.addEventListener(event,finish);
  handle.addEventListener("keydown",event=>{
    const delta = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
    if (!delta) return;
    event.preventDefault();
    const {left,top} = element.getBoundingClientRect();
    keepPosition(uuid,place(element,{x:left+delta[0],y:top+delta[1]}));
  });
}

function createWidget(item,openControls) {
  const element = document.createElement("div");
  element.className = "allods-mana-widget";
  element.dataset.itemUuid = item.uuid;
  element.dataset.device = model(item);
  element.innerHTML = `<div class="allods-mana-grip" tabindex="0">
    <img alt="" draggable="false">
    <div class="allods-mana-meter" role="meter"><span class="allods-mana-fill"></span><span class="allods-mana-value"></span></div>
  </div>
  <button class="allods-mana-open" type="button"><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>`;
  const handle = element.querySelector(".allods-mana-grip");
  handle.setAttribute("aria-label",`Move ${item.name}. Drag or use the arrow keys.`);
  const button = element.querySelector("button");
  button.setAttribute("aria-label",`Open Gear Controls for ${item.name}`);
  button.dataset.tooltip = `Gear Controls · ${item.actor.name}`;
  button.addEventListener("click",()=>void openControls(item.uuid).catch(report));
  dragWidget(element,handle,item.uuid);
  layer.append(element);
  return {element,image:element.querySelector("img"),meter:element.querySelector(".allods-mana-meter"),
    fill:element.querySelector(".allods-mana-fill"),value:element.querySelector(".allods-mana-value")};
}

function updateWidget(widget,item,reading) {
  const {image,meter,fill,value} = widget;
  if (image.getAttribute("src")!==item.img) image.src = item.img;
  const fraction = Math.min(1,Math.max(0,reading.value/reading.max));
  meter.setAttribute("aria-label",reading.name);
  meter.setAttribute("aria-valuemin","0");
  meter.setAttribute("aria-valuemax",reading.max);
  meter.setAttribute("aria-valuenow",reading.value);
  meter.setAttribute("aria-valuetext",reading.label);
  meter.title = `${item.actor.name} · ${reading.name} ${reading.label}`;
  meter.dataset.low = String(fraction<=.25);
  fill.style.width = `${fraction*100}%`;
  value.textContent = reading.label;
}

function clearLayer() {
  if (frame!=null) cancelAnimationFrame(frame);
  frame = null;
  layer?.remove();
  layer = null;
  widgets.clear();
}

function refresh(openControls) {
  const scene = canvas?.ready && canvas.scene;
  const active = [];
  if (scene) for (const [uuid,item] of ownedDevices(scene)) {
    const reading = readers.get(model(item))(item);
    if (reading) active.push([uuid,item,reading]);
  }
  if (!active.length) return clearLayer();
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "allods-mana-hud";
    layer.setAttribute("role","region");
    layer.setAttribute("aria-label","Active mana generators");
    document.body.append(layer);
  }
  const visible = new Set(active.map(([uuid])=>uuid));
  for (const [uuid,widget] of widgets) if (!visible.has(uuid)) {
    widget.element.remove();
    widgets.delete(uuid);
  }
  const positions = game.settings.get(ID,setting);
  const occupied = new Set(Array.from(widgets.values(),widget=>parseFloat(widget.element.style.top)));
  for (const [uuid,item,reading] of active) {
    let widget = widgets.get(uuid);
    if (!widget) {
      widget = createWidget(item,openControls);
      widgets.set(uuid,widget);
      let y = 66;
      while (occupied.has(y)) y += 44;
      const {element} = widget, saved = positions[preferenceKey(uuid)];
      const position = Number.isFinite(saved?.x) && Number.isFinite(saved?.y) ? saved : {x:(innerWidth-element.offsetWidth)/2,y};
      occupied.add(place(element,position).y);
    }
    updateWidget(widget,item,reading);
  }
}

export function installManaHud(openControls) {
  game.settings.register(ID,setting,{scope:"client",config:false,type:Object,default:{}});
  const schedule = ()=>{
    if (frame!=null) return;
    frame = requestAnimationFrame(()=>{
      frame = null;
      refresh(openControls);
    });
  };
  for (const event of ["ready","canvasReady","createToken","updateToken","deleteToken","updateActor","updateUser","updateWorldTime"]) {
    Hooks.on(event,schedule);
  }
  Hooks.on("canvasTearDown",clearLayer);
  for (const event of ["createItem","updateItem","deleteItem"]) Hooks.on(event,item=>{
    if (readers.has(model(item))) schedule();
  });
  for (const event of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"]) Hooks.on(event,effect=>{
    if (flag(effect,"shieldGenerator")) schedule();
  });
  for (const event of ["createRegion","updateRegion","deleteRegion"]) Hooks.on(event,region=>{
    if (flag(region,"fieldDevice")) schedule();
  });
  window.addEventListener("resize",()=>{
    for (const {element} of widgets.values()) {
      place(element,{x:parseFloat(element.style.left),y:parseFloat(element.style.top)});
    }
  });
}
