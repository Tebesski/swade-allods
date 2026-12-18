import {arcaneCheck, desperateAttack, dumbLuck, enableBulk, installPowerCardHooks, relief, touchDelivery} from "./actions.mjs";
import {installCharacterHooks, installVisionHooks, restore} from "./character.mjs";
import {applyEffect, expose, manaCheck, manaDamage} from "./effects.mjs";
import {openEquipmentBuilder} from "./equipment-builder.mjs";
import {installFaithsFavoured} from "./faiths-favoured.mjs";
import {hasGearControls, installGear, openGearControls} from "./gear-console.mjs";
import {heal, installHealingHooks} from "./healing.mjs";
import {installManaPower,toggleManaPower} from "./mana-power.mjs";
import {ID, report} from "./shared.mjs";
import {installWeaponAccessories} from "./weapon-accessories.mjs";
import {configureFetish, installSettingAutomation, resolveMirrorImage, useItemRule} from "./setting-automation.mjs";
import {installMindRidingRecovery, manageForceField, mindRidingInjury} from "./power-follow-ups.mjs";
import {crafting, installObjectIntegrity} from "./crafting.mjs";
import {installAugments} from "./augment.mjs";
import {installPowerModifiers} from "./power-modifier-runtime.mjs";
import {installAncestryChoices} from "./ancestry-choices.mjs";
import {installPowerEdgeRules} from "./power-edge-rules.mjs";
import {installPowerAdvancement} from "./power-advancement.mjs";
import {installPowerGauntlet} from "./power-gauntlet-combat.mjs";

Hooks.once("init",installCharacterHooks);
Hooks.once("ready",()=>{
  installHealingHooks();
  installVisionHooks();
  installWeaponAccessories();
  installPowerGauntlet();
});
Hooks.once("setup",()=>{
  installFaithsFavoured();
  installGear();
  installManaPower(report);
  installPowerCardHooks();
  installSettingAutomation();
  installMindRidingRecovery();
  installObjectIntegrity();
  installAugments();
  installPowerModifiers();
  if (game.modules.get("swade-better-combat")?.active) {
    void import("./combat-edges.mjs").then(({installCombatEdges})=>installCombatEdges()).catch(report);
  }
  installAncestryChoices();
  installPowerEdgeRules();
  installPowerAdvancement();
  game.modules.get(ID).api = Object.freeze({applyEffect, arcaneCheck, desperateAttack, dumbLuck, enableBulk,
    configureFetish, crafting, expose, hasGearControls, heal, manaCheck, manaDamage, openEquipmentBuilder, openGearControls, relief,
    manageForceField, mindRidingInjury, report, resolveMirrorImage, restore, toggleManaPower, touchDelivery, useItemRule});
});
