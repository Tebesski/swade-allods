# Allods gear automation

Restart Foundry after updating. Open **Allods → Allods Gear** and drag an item onto its actor. Example weapons, armour, helmets, and shields are in **Allods Equipment**. Scope and Weapon Gimble are in **Allods Weapon Accessories**.

In **SWADE HUD → Inventory**, click the play triangle on a supported item's row to open its **Gear Controls**. You can also use the owned item sheet or select your token and run **Gear Controls** from **Allods Gear Tools**. Move powered apparel into a worn Grid Inventory slot before activating it. Timers use Foundry world time.

Active owned generators on the viewed scene have a small canvas widget. Drag the widget by its icon or bar to move it. The right-hand button opens that device’s Gear Controls. The shield bar shows Integrity and the field bar shows battery time. Your position is saved on this client.

Use **Toggle Power** from a generator’s item actions to switch it on or off. For a hotbar shortcut, drag **Toggle Mana Generator** from **Allods Gear Tools** and select the owner’s token before running it. If the actor owns several generators, choose the one to toggle.

With Better Combat enabled, **Toggle** for the Cargo Loader and Spec Ops Visor appears in their item actions. The lightning-bolt action in HUD Inventory invokes it. The adjacent play button opens **Gear Controls**.

## Personal Mana Shield Generator

1. Choose a Civilian, Standard, Military, or Heavy-Duty generator from the **Specialised equipment · Mana-Tech** folder. Wear it and choose **Power on**. Count the activation as an action. The panel shows the model’s Armour, Integrity and mana supply.
2. Use **Calculate Wounds** on the incoming damage card for the wearer. With the standard resolver, control the receiving token. With Targeted Damage, target it. The shield’s Armour counts when AP is calculated. Applying the result or starting a Soak records the Integrity loss once and preserves the Armour for that hit, including the one that burns the shield out. Use **Record a hit manually** for a hit resolved outside that workflow. Enter Toughness and Armour as they stood for that hit, resolve it with those values, and record it only once.
3. Power off to preserve the remaining mana. **Refill mana** records a Well-Made refill and restores the 24-hour supply. A burned-out shield needs **Record repair** and a full refill before it can power on. Record payment and successful repairs at the table.

Disable or remove the generated shield Active Effect to suspend its protection. Use **Restore protection** in the panel to resume it with the remaining mana. The shield can be worn alongside ordinary armour, with one personal shield active per wearer.

## Personal Mana Field Generator

1. Choose **Power on**, then **Place field marker** and click on the scene. Players need the Foundry permission to create regions. The marker shows the Small Burst footprint. The table judges how the sphere conforms to the ground, walls, and objects, and which attacks cross it.
2. Enter the damage for one qualifying attack and choose **Resolve attack**. The panel posts how much it blocked and what gets through. Apply any overflow to the intended target through the normal damage workflow. An attack above 20 collapses the field, removes its marker, and halves remaining power.
3. **Restart · Engineering** prompts for the roll after a breach. The device runs for up to one hour before charging. **Begin five-hour recharge** tracks the full recharge in world time. Powering off, collapse, or battery depletion takes the marker down.

## Other controls

| Gear | What happens |
| --- | --- |
| Hooligan tool, bolt cutter, Safecracker Kit, handcuffs | Open the corresponding checks with their listed modifiers. The Hooligan tool also has a native weapon profile. |
| Breathing mask and rebreather | Use the tagged airborne-hazard roll to pick up the worn item’s bonus. The rebreather panel tracks 12 hours of tank use. Leave the tank off while filtering a breathable atmosphere. |
| Glide suit and Crawler Rig | The glide suit provides Armour and can roll Athletics and hard-landing damage. The crawler panel rolls Athletics for climbing. Determine the climbing surface and climbing Pace at the table. |
| Cargo Loader | Wear it and choose **Start operation**. It sets Strength to d12+6 and base ground Pace to 2. SWADE's normal encumbrance rules can reduce effective Pace. Both pincers appear in the HUD **Actions → Attacks** list and count as natural weapons in Grid Inventory. Each uses Fighting at −2 and deals Str + d6. Stop operating, disable or remove the operation effect, or unequip the loader to withdraw its attacks and stat changes. Choose **Start operation** or **Restore operation** to resume. |
| Goggles of Night and Spec Ops Visor | Equip the goggles for Darkvision at 10 tabletop inches on inch-based scenes. Better Effects Sense uses scene distance units. For scenes measured in yards, set the effect range to 20. Equip the visor and use **Toggle** or **Switch visor on** to grant Darkvision and remove illumination penalties. Use **Scan** to add +2 Notice for the chosen signature. The GM handles false readings and obstacles. |
| Belts of Physical Might or Perfection, Headband of Mental Prowess, Ring of the Skillful | Open **Gear Controls → Choose trait** and enter the attribute or skill assigned to the item. The new effect only applies while equipped. For the ring, confirm any custom skill’s eligibility with the GM. |
| Periapt of Health and Slippers of Spider Climbing | Equip the periapt to gain immunity against effects and damage tagged `disease`. Equip the slippers for +4 Athletics on checks tagged `spider-climbing`. Confirm safe surfaces and apply half Pace at the table. |
| Mana potions | Select a PP-using entry. Rapid-onset restores 3 immediately. Combat potions restore PP at the end of the current and next turns. Choose the slow-acting bonus for an eligible regeneration hour. The source gives no duration for that dose. |
| Healing salve | Target the patient and use **Mundane Healing with salve** for the normal treatment workflow with +2, or roll to stabilize at +2. Each attempted treatment spends a use from the ten-use tube. |
| Grenades, mines, and dissolution spray | Roll a throw at 5/10/20 and choose the impact point. Placing the Medium Burst through Gear Controls spends the grenade. Smoke and riot gas roll for dispersal at the end of combat rounds. Mines have their own damage rolls. Dissolution Spray lets the GM remove a riot-foam marker. The GM applies the affected targets’ checks and conditions from the item description. |
| Signal flares and glowsticks | Place the light and spend one of the pack’s six uses. With an active GM, the scene lighting switches off at 30 minutes for a flare and six hours for a glowstick. |
| Utility belt, tactical and security harnesses, concealed sheath | Grid Inventory provides separate pouches and weapon slots. Check pouch weight, concealment, retention, and free draws at the table. |

Rings, rods, staves and wondrous items use the Purchase Tier and Bulk in the Setting Rules. For a staff, roll its listed activation trait first, then use its Better Usables **Use** menu to spend the spell’s cost or one charge for a failed activation. Recharge one charge at sunrise using its daily recharge. Gear with an unspecified tier retains the source notation for table adjudication.

For augments, drug doses, ammunition and magical-item exceptions, see the [automation audit](AUTOMATION-AUDIT.md).
