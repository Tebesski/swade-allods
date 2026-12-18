# SWADE Allods automation report

Generated from the current authoring sources. The compendium databases were not rebuilt for this report.
Configured fields show what is present in the generated documents. The rule decisions record how the source rules are handled.

## Automated and assisted rules

| Rule | Status | Implementation | Source |
| --- | --- | --- | --- |
| Ancestries · Starting traits, natural weapons and fixed grants | automated | SWADE grants natural weapons and the Allods character workflow provisions fixed skills, starting attribute floors and mandatory Edges or Hindrances. The Arisen start with Smarts and Spirit d6, Allogenes get three d6 skills, and Ogres get Strength and Vigour d6, Intimidation d6 and doubled Brawny Size. Lizardfolk gain four Armour. Kobold Pace and running bonus, poison and disease resistance and vision are configured. | Setting rules.md, Races (1725–2156) |
| Ancestries · Versatility, optional traits and environment | assisted | Ancestry Setup grants the chosen Edge or trained skills, provisions male Orc Tusks, records Half-Orc Hadaganian heritage, grants the Goblin’s Outsider severity and toggles the chilled Lizardfolk effect. Arisen choose prosthetic limbs and either No Vital Organs or the Mana-tech Augmentation Edge. Goblin Adaptability gains or loses levels with elapsed world time, capped at +6. Better Called Shots reads the No Vital Organs ability when resolving bonus damage. | Setting rules.md, Races (1725–2156) |
| Salt Blood of Hadagan · Betrayal and Free of Influence | assisted | Ancestry Setup records qualifying Half-Orc heritage. The ancestry’s Betrayal Check rolls Spirit at −4, records the penalties or block, and applies them to tagged rolls. Free of Influence removes access to the check and suppresses its recorded penalty. | Setting rules.md, Salt Blood of Hadagan and Free of Influence |
| Close Fighting and Close-Quarters Combat · Automatic targeting and improvised weapons | automated | Better Combat checks the owned Edges during attacks. Close Fighting adjusts the defender’s Parry per adjacent attacker using the actual melee weapon and Reach. Close-Quarters Combat allows adjacent long-arm attacks, prevents exposure when shooting at a non-adjacent target while engaged and drops improvised penalties when the firearm is used in a Fighting action. | Setting rules.md, Combat Edges (3585–3602) |
| Street Fighter, Two Weapons Fighter and Scamper · Combat state | assisted | Better Combat uses held weapons, attack type, relative Size, Distracted and Stunned to calculate the bonuses. Street Fighter prevents Gang Up and adds unarmed Parry. Two Weapons Fighter adds Fighting and Parry for two held melee weapons and reduces Gang Up. Scamper raises the target number by 2 for attacks by bigger foes while the defender is eligible. | Setting rules.md, Combat Edges |
| Nature Bond · Attuned or Beast Master | assisted | Configure Nature Bond records one specialization. Attuned exposes one free reroll after a failed activation of either of two selected Anima Shaping powers. Beast Master prompts for the companion on an acquired Beast Master Edge and makes the linked NPC a Wild Card. | User revision to Nature Bond; Setting rules.md, Background Edges |
| New Powers, Power Points and Mana Conduit · Allods advancement | assisted | The owned Edges expose controls for adding three distinct rank-eligible spells to a Better Powers entry, granting +6 PP before Legendary or +2 at Legendary, and recovering up to 7 PP for a Benny. No PP characters get 1 point of casting penalty relief for a qualifying Power Points Edge. The grant is once per Rank before Legendary, and No PP relief cannot become a bonus. | Setting rules.md, Reworked Edges and Mana Conduit |
| Extended Cast and Short-Lived Magic · Power duration | assisted | Better Powers doubles the parsed base duration of non-instant spells from Extended Cast. Matching base durations on Applied Effects and Better Templates placements double. Short-Lived Magic caps Better Powers maintenance at 60 seconds for Major or one hour for Minor, and clears linked maintained effects when the timer expires. | Setting rules.md, Extended Cast and Short-Lived Magic |
| Penumbral Vision, Light Sensitive and Deep Kobold · Illumination | assisted | Better Combat adjusts the actual illumination penalty per target. Penumbral Vision ignores two points. Light Sensitive adjusts bright light, dim light and darkness. Deep Kobold marks blindness and bypasses illumination while echolocation is available. | Setting rules.md, Penumbral Vision, Light Sensitive and Deep Kobold |
| Mana-tech Augmentation, Terminally Ill, Bigot and reroll Edges | assisted | Mana-tech Augmentation selects and installs one eligible low-modifier augment through its owned Edge. Terminally Ill simulates a 54-card draw and manages symptoms or a permanent Benny loss. Bigot includes the separate Notice penalty. Courage uses allied tokens within Command Range, while Good Memory+ and Remember Your Duty! track free rerolls per encounter. | Setting rules.md, Mana-tech Augmentation, Terminally Ill, Bigot, Courage, Good Memory+ and Remember Your Duty! |
| Setting audit · Core and Companion overlap and active rules | assisted | Compared generated entries with the local source packs by name and checked the Allods automation flags, links and runtime for the mechanics recorded here. Found 3 exact Core Edge names, 18 distinct Fantasy Companion Edge names and 10 Fantasy Companion Hindrance names also in Allods. Reviewed existing gear, casting, crafting, mutation and condition workflows through the report and available regression suites. | December 11 Setting rules export, Allods compendiums and locally installed SWADE Core and Fantasy Companion packs |
| Armour & Weapon Builder · Drafts and JSON export | automated | The open builder keeps an independent draft for each equipment type and restores the section, catalog filters and scroll positions when switching tabs. Export validates the item and downloads Foundry JSON with its icon, effects and flags. | Armour & Weapon Builder macro |
| Impede · Difficult Ground and area sizes | automated | Better Templates places a timed Medium region with Difficult Ground. Better Powers and Better Templates expose paid Small and Large variants. | content/Powers.md, Impede |
| Impede · Selective | assisted | The casting workflow tracks the Selective modifier cost. | content/Powers.md, Impede |
| Gear · Bulk | automated | Equipment and gear generators set Grid Inventory Bulk for items with stated Bulk values. | content/Armour & Weapon Builder.md |
| Potent Fetish · Two selected powers | assisted | Configure the fetish and two owned Anima Shaping powers. The chat button offers one free reroll on the selected failed cast while the item is equipped. | Setting rules.md, Potent Fetish (3119–3128) |
| Gallows Humour · Eloquence Fear check | assisted | The owned Edge opens an Eloquence roll with the Fear flag and the entered modifier. A raise posts the +1 Support instruction. | Setting rules.md, Gallows Humour (3198–3206) |
| Healing · Steady Hands | automated | The power lists +1 PP per ignored Wound penalty. Treat Patient caps the cost and offset at the caster’s remaining Wound penalty so it cannot turn existing relief into a bonus. | Setting rules.md, Healing (8910–8935) |
| Mind Parry · Mental resistance and Armour | assisted | Better Powers offers the success and raise templates. Better Effects applies the trait modifier and conditional Armour through the damage resolver when the incoming attack carries the mental flag. | Setting rules.md, Mind Parry (9103–9117) |
| Mind Parry · Riposte | assisted | The casting menu offers the reduced-cost option and labels the normal 2d6 and increased 4d6 rolls. | Setting rules.md, Mind Parry (9103–9117) |
| Mind Riding · Injury and lost contact | assisted | Resolve Subject Injury verifies the active effect from the caster. It rolls Spirit with the entered Wound penalty. Failure applies Shaken and ends the link. Death ends the link and rolls a timed 1d6-round delay for ordinary Shaken recovery checks. | Setting rules.md, Mind Riding (9187–9198) |
| Conjure Item · Ordinary and Ethereal weight | assisted | Better Powers combines weight and Ethereal in one menu so the same weight is billed at 2 PP or 3 PP per pound. | Setting rules.md, Conjure Item (9297–9317) |
| The Evil Eye · Multiple Targets | assisted | Better Powers offers +2 PP per added target for up to six additional targets. | Setting rules.md, The Evil Eye (9437–9456) |
| Attract · Hook resistance trait | assisted | The review button advertises Spirit for the base power or Strength when Hook was selected on the cast. | Setting rules.md, Attract (9480–9504) |
| Tremor · Placement, Vulnerable and Agility check | assisted | Better Templates applies Vulnerable on placement and prompts affected tokens for Agility against TN 4. Strong applies −2 to that check. | Setting rules.md, Tremor (9722–9743) |
| Tremor · Quake damage to structures | assisted | Roll Quake posts the non-acing Heavy Damage roll after a successful paid cast. The dice depend on Strong and the casting raise. | Setting rules.md, Tremor (9722–9743) |
| Weakening Ground, Sanctuary, Repel and Nightmares · Flat resistance checks | assisted | The power cards retain region and effect aids and no longer offer the opposed-cast procedure for these independent checks. | Setting rules.md, Weakening Ground, Sanctuary, Repel, Nightmares |
| Force Field · Sustain, spend or end | assisted | After the caster applies the marker, Sustain or End Field spends the confirmed cost from the owning casting entry and removes the marker on depletion or dismissal. | Setting rules.md, Force Field (9872–9895) |
| Amulet of Natural Armour, Heartstopper and Mindbooster · Recovery benefits | automated | The amulet variants modify native Vigour Soak. Timed drug effects modify native Spirit recovery. Heartstopper reduces MAP through Better Effects. | Setting rules.md, Amulet of Natural Armour, Heartstopper and Mindbooster |
| Cargo Loader · Operation and pincer attacks | assisted | Better Combat Toggle and Gear Controls switch the Strength d12+6 and Pace 2 operation effect on or off. Better Effects Add Item grants and withdraws separate left and right pincer attacks. Each uses Fighting at −2 and deals Strength + d6. Grid Inventory treats them as natural weapons with zero additional Bulk. | Setting rules.md, Cargo loader, and SWADE Core Rules, Improvised Weapons |
| SWADE HUD · Gear Controls in Inventory | automated | Inventory shows a play button on owned gear with a compatible Allods control panel. It opens that item’s Gear Controls. The normal Use Item action remains available on charged gear. Panels follow effect and item updates, including shield burnout. | GEAR-GUIDE.md, Allods gear automation |
| Goggles of Night · Darkvision | assisted | The worn Better Effects Sense effect grants token Darkvision with a range of 10 scene units. Unequip the goggles or disable the effect to restore the token’s normal settings. | Setting rules.md, Goggles of Night |
| Spec Ops Visor · Passive vision and scan | assisted | Better Combat Toggle applies or removes the worn visor’s Better Effects Sense. While the visor is worn and switched on, the scan control adds +2 to Notice with the visor-scan tag and the visor suppresses illumination roll penalties. | Setting rules.md, Spec Ops Visor |
| Belt of Physical Might, Belt of Physical Perfection, Headband of Mental Prowess and Ring of the Skillful · Chosen trait | assisted | Choose Trait stores a transferable effect on the specific gear item. Lesser and greater variants increase selected attributes by one or two die types. The ring increases the selected skill by +1. Equipping activates the bonus and unequipping withdraws it. | Setting rules.md, Various and Rings |
| Periapt of Health · Disease immunity | assisted | The equipped periapt uses Better Effects Immunity against damage and effects identified by the disease flag. | Setting rules.md, Periapt of Health |
| Slippers of Spider Climbing · Wall Walker | assisted | Wearing the slippers applies +4 to Athletics checks tagged spider-climbing. | Setting rules.md, Slippers of Spider Climbing, and SWADE Core Rules, Wall Walker |
| Bolt · Damage, Greater Bolt, Rate of Fire and additional targets | assisted | The Allods Bolt has 1 PP base cost and 2d6 base damage. Better Powers offers Damage, Greater Bolt, Rate of Fire 2 and the additional-target tiers, with Epic Mastery gating the Epic choices. The native roll dialog adds a second arcane skill die without Recoil while keeping one Wild Die for a Wild Card. Per-shot results feed Better Combat, and Better Powers uses the best individual result when evaluating the cast. Damage and Greater Bolt share one choice and project 3d6 and 4d6 Heavy respectively before a raise. | Powers.lk, New Modifiers; Fantasy Companion v1.1 Alpha local reference, Bolt; Setting rules.md, Staff of Power |
| Bolt · Disintegrate | assisted | The paid Epic option adds a Vigor request for an Incapacitated creature. Disintegrate Object rolls acing damage with the selected raise and records Object Integrity, doubling Hardness when the GM marks the object enchanted. | Fantasy Companion v1.1 Alpha local reference, Bolt |
| Blast and Burst · Damage, templates and Push | assisted | Better Powers projects ordinary and Epic damage upgrades. Better Templates applies the selected Blast shape and Range multiplier, or Burst’s Cone and Stream. Placement collects targets. Selective uses the previously declared recipients. Burst’s Push rolls the distance for the confirmed recipient and adjusts the die for Large or greater Size. | Fantasy Companion v1.1 Alpha local reference, Blast and Burst; Powers.lk, New Modifiers |
| Arcane Protection · Recipients and Greater | automated | Better Powers prices added recipients and gates Greater Arcane Protection behind Epic Mastery. The native roll dialog checks the number of selected recipients. The targeted effect applies 2 or 4 protection normally and 4 or 6 with the Greater modifier. Better Effects uses the highest active ward on applicable hostile casts and damage. | Fantasy Companion v1.1 Alpha local reference, Arcane Protection |
| Shared Power Modifiers · Costs, effects and damage properties | assisted | Eligible Allods casts use Better Powers choices for Armor Piercing, Heavy Weapon, Range, Glow or Shroud, Hinder or Hurry, Hasty, Selective, Fatigue, Lingering Damage and Change Trapping. The native dialog prices and checks the total, spends it on success or up to 1 PP on failure, and keeps the No PP penalty workflow. Healing and Accelerated Recovery use their own treatment costs. The cast card projects AP and Heavy Weapon, records the changed trapping tag, exposes temporary target effects, caps Fatigue before Incapacitation and schedules approved lingering damage for the recipient’s next turn. | Powers.lk, New Modifiers (the two embedded pages omitted from the Markdown export) |
| Relief · Additional Recipients | assisted | Better Powers bundles the recipient count at +1 PP each, and the Relief workflow offers the chosen condition removal or Numb effect for each recipient. | Setting rules.md, Relief |
| Power Gauntlet · Batteries and Amplification | assisted | Better Combat owns the shared power pool and prices the named actions. The Mana Batteries macro manages the two cells within that pool, returns their remaining charge on removal and redeems one prepaid charger credit per charge. The Amplification macro uses Better Combat’s three-charge action and applies a five-round effect that can be ended early. Linked damage uses the Amplification state from the attack. | content/Power Gauntlet.md, Amplification, Charge and Power Supply |
| Power Gauntlet · Stun and Repulse | assisted | Better Combat binds the costs of 2, 1 and 3 charges to the named Fighting actions. It validates power before the roll and commits the charge before publishing the result, including on a miss. The GM can request Vigour from the final attack card with the raise penalty and apply Stunned from a failed result card. Linked damage that inflicts Shaken or Wounds rolls the Size-adjusted Repulse distance and offers the GM a forced displacement button. | content/Power Gauntlet.md, Stun, Repulse and Combined Discharge |
| Import audit · Coverage and representation | assisted | Compared the export’s named powers, Edges, Hindrances, gear, equipment, backgrounds and skills with the installed packs. Verified stable document IDs; Scope and Weapon Gimble are in the separate accessory pack, and shield damage is a native Bash action. | Setting rules.md, full export |

## Manual, partial and blocked rules

| Rule | Status | Remaining work and reason | Source |
| --- | --- | --- | --- |
| Ancestries · Versatility, optional traits and environment | assisted | Players confirm written Edge requirements, heritage, territory, temperature and which hazard or hit involves a chosen region or limb. Foundry has no temperature or left-versus-right limb classification for these rolls. The source calls the Arisen option Mana-tech Implant, which was mapped to the available Mana-tech Augmentation Edge. Confirm the Minotaur charge’s actual run and the Orc’s food or water needs at the table. | Setting rules.md, Races (1725–2156) |
| Salt Blood of Hadagan · Betrayal and Free of Influence | assisted | The player or GM identifies betrayal rolls and when the betrayal ends. Resistance to coercion against the Empire still needs a ruling because the action and political intent are not tracked. Apply the additional raise only after a successful resistance roll. | Setting rules.md, Salt Blood of Hadagan and Free of Influence |
| Street Fighter, Two Weapons Fighter and Scamper · Combat state | assisted | The extra draw and Disarm benefits outside the normal Fighting roll still need adjudication. Existing copies of Street Fighter’s old Gang Up effect are ignored by the new integration. | Setting rules.md, Combat Edges |
| Nature Bond · Attuned or Beast Master | assisted | Choose the powers or identify the owned NPC because Foundry does not inherently link a Beast Master Edge to a chosen companion. Link Companion is available on an existing Beast Master Edge. The saved specialization stays fixed to avoid retaining a granted Wild Card while also using Attuned. A critical failure cannot be rerolled. | User revision to Nature Bond; Setting rules.md, Background Edges |
| New Powers, Power Points and Mana Conduit · Allods advancement | assisted | Confirm the spell list for the chosen Arcane Background, including school and trapping restrictions. Choose the recipient entry for any grant or recovery. Permanent PP pool increases are advancement changes. | Setting rules.md, Reworked Edges and Mana Conduit |
| Extended Cast and Short-Lived Magic · Power duration | assisted | Special durations and manually maintained or imbued devices still need the applicable table limit because they lack a Better Powers maintenance timer. | Setting rules.md, Extended Cast and Short-Lived Magic |
| Penumbral Vision, Light Sensitive and Deep Kobold · Illumination | assisted | Silence and hearing loss need the applicable actor flags for echolocation. Foundry’s scene lighting and visibility data must reflect the current scene. Echolocation-based perception of invisible creatures still needs GM adjudication where the token’s detection mode does not model it. | Setting rules.md, Penumbral Vision, Light Sensitive and Deep Kobold |
| Mana-tech Augmentation, Terminally Ill, Bigot and reroll Edges | assisted | Confirm implant-specific requirements, begin a session draw explicitly, and decide the final moment if illness proves terminal. Identify the applicable Bigot group, psychological checks and Imperial duty through roll flags. The Good Memory spellbook and Explosive Backlash exceptions still require confirmation in workflows that do not track spellbook availability. | Setting rules.md, Mana-tech Augmentation, Terminally Ill, Bigot, Courage, Good Memory+ and Remember Your Duty! |
| Setting audit · Core and Companion overlap and active rules | assisted | A shared name does not establish rules equivalence. The two Allods reworked advancement Edges differ from the Core versions. Consult the linked audit for contextual choices, missing game-state inputs and the narrower implementation gaps that remain. | December 11 Setting rules export, Allods compendiums and locally installed SWADE Core and Fantasy Companion packs |
| Impede · Selective | assisted | The trapping controls whether Selective applies to people, and the caster must declare the intended selection. | content/Powers.md, Impede |
| Armor abilities · Ablative absorption and facing | manual | The builder preserves the rules in notes and flags. Resolution needs the attack direction or the state of the specific armor layer. | AUTOMATION-AUDIT.md, Equipment and gear that still need a ruling |
| Time Loop · Revert a turn | blocked | The rule can affect linked damage, inventory, combat and state owned by other modules. The existing workflows lack a transaction that can restore all of them. | AUTOMATION-AUDIT.md, Power adjudication still at the table |
| Potent Fetish · Two selected powers | assisted | The player chooses the two powers and represents holding or prominently displaying the fetish by equipping it. | Setting rules.md, Potent Fetish (3119–3128) |
| Gallows Humour · Eloquence Fear check | assisted | The GM declares the trigger and which allies are making the same Fear check, then applies their Support. | Setting rules.md, Gallows Humour (3198–3206) |
| Mind Parry · Mental resistance and Armour | assisted | The player declares the reaction and removes the effect when the spell finishes. Mind Parry does not stack with Arcane Resistance, so use the applicable bonus once. | Setting rules.md, Mind Parry (9103–9117) |
| Mind Parry · Riposte | assisted | Confirm the original mental spell and the required opposing Smarts roll. The 1 PP version describes a risk but does not specify its full outcome, so confirm it with the GM. | Setting rules.md, Mind Parry (9103–9117) |
| Mind Riding · Injury and lost contact | assisted | Confirm consent or opposition first, then identify the subject’s actual injuries, new Wounds or death. The action requires authority over both actors. Enforce the delay for alternative recovery workflows. | Setting rules.md, Mind Riding (9187–9198) |
| Conjure Item · Ordinary and Ethereal weight | assisted | The menu covers up to 12 pounds. The GM adjudicates larger items, eligible materials, Masterwork, reversion and applied weapon or encumbrance properties. | Setting rules.md, Conjure Item (9297–9317) |
| The Evil Eye · Multiple Targets | assisted | The 3 PP base cast covers the first target. Confirm eligible targets, each Spirit opposition, line of sight and Benny attempts. Enter any higher cost separately. | Setting rules.md, The Evil Eye (9437–9456) |
| Attract · Hook resistance trait | assisted | Choose that trait in the Better Effects opposed-roll dialog. Confirm displacement and whether targets collide. | Setting rules.md, Attract (9480–9504) |
| Tremor · Placement, Vulnerable and Agility check | assisted | The GM confirms failure and applies the Prone template, adding Shaken if the cast raised. The source does not give a Vulnerable duration, so the effect uses one round. | Setting rules.md, Tremor (9722–9743) |
| Tremor · Quake damage to structures | assisted | Identify which structures are affected and apply the result to their Integrity. The chat roll does not damage actors or objects. | Setting rules.md, Tremor (9722–9743) |
| Weakening Ground, Sanctuary, Repel and Nightmares · Flat resistance checks | assisted | Roll against TN 4 when the stated condition occurs. Apply any indicated penalty or state after identifying a matching creature, hostile action, move or sleep. | Setting rules.md, Weakening Ground, Sanctuary, Repel, Nightmares |
| Force Field · Sustain, spend or end | assisted | Judge what crosses the boundary, damage expressed as dice, overflow, elapsed exposure, Size and the cost for a No PP caster. Remove the region when the field ends. | Setting rules.md, Force Field (9872–9895) |
| Force Field · +6 and +8 area choices | blocked | The heading lists both prices but the prose describes only Medium for +2 and Large for +4. A GM ruling is needed to define the two additional options. | Setting rules.md, Force Field (9872–9895) |
| Cargo Loader · Operation and pincer attacks | assisted | The GM resolves actions with both arms and decides whether the pincers themselves are damaged. The setting does not give them separate durability. | Setting rules.md, Cargo loader, and SWADE Core Rules, Improvised Weapons |
| Goggles of Night · Darkvision | assisted | Foundry uses scene distance units. On a scene measured in yards, 10 tabletop inches correspond to 20 yards. For the roll dialog or play without token vision, confirm the applicable illumination and range at the table. | Setting rules.md, Goggles of Night |
| Spec Ops Visor · Passive vision and scan | assisted | The GM decides which sensor signature is being sought and whether dense materials conceal it or give a false reading. | Setting rules.md, Spec Ops Visor |
| Belt of Physical Might, Belt of Physical Perfection, Headband of Mental Prowess and Ring of the Skillful · Chosen trait | assisted | Choose or roll the attribute established at creation or when found before configuring the item. The GM confirms eligibility for custom skills, which Foundry does not universally classify as combat or arcane. | Setting rules.md, Various and Rings |
| Periapt of Health · Disease immunity | assisted | Tag disease damage or the effect as disease. Untagged hazards and diseases resolved outside Better Effects need a GM ruling. | Setting rules.md, Periapt of Health |
| Slippers of Spider Climbing · Wall Walker | assisted | The GM identifies eligible surface, confirms vertical or ceiling movement at half Pace, and judges surfaces too slippery for the item. Foundry has no climbing Pace or slippery-surface type in this workflow. | Setting rules.md, Slippers of Spider Climbing, and SWADE Core Rules, Wall Walker |
| Bolt · Damage, Greater Bolt, Rate of Fire and additional targets | assisted | The Staff of Power documents a 5 PP Bolt with two additional targets. The one-target tier uses the inferred +2 PP per extra target. Confirm the shot assignment when combining extra targets with Rate of Fire. Range and target checks need scene tokens. | Powers.lk, New Modifiers; Fantasy Companion v1.1 Alpha local reference, Bolt; Setting rules.md, Staff of Power |
| Bolt · Disintegrate | assisted | Confirm which target this Bolt Incapacitated, which shot raised, whether the object is enchanted, and whether a failed Vigor roll turns the creature to dust in the scene. Breaking an object records the result without deleting its document. | Fantasy Companion v1.1 Alpha local reference, Bolt |
| Blast and Burst · Damage, templates and Push | assisted | The GM confirms affected targets and movement against walls or terrain, and chooses whether a Burst deals nonlethal damage. Changed template geometry comes from the Allods compendium copies. | Fantasy Companion v1.1 Alpha local reference, Blast and Burst; Powers.lk, New Modifiers |
| Shared Power Modifiers · Costs, effects and damage properties | assisted | The caster or GM confirms that a target was affected before applying a modifier. Declare limited-free-action use, physical trapping interactions, and Selective exceptions for persistent terrain or objects at the table. Glow uses a preset color. For a power whose base damage is a complex expression or has no combat turn, confirm the follow-up damage and timing. Existing Allods-linked core powers receive eligible choices through the native casting integration. | Powers.lk, New Modifiers (the two embedded pages omitted from the Markdown export) |
| Relief · Additional Recipients | assisted | Confirm affected recipients and whether a condition is sustained by an ongoing effect. | Setting rules.md, Relief |
| Power Gauntlet · Batteries and Amplification | assisted | Better Combat supplies one installed pack slot, so the macro maps two individual cells to that slot and drains Bay 1 first. The gauntlet starts unloaded. Buy charger credits at the table and account for the battery change in normal action declarations. | content/Power Gauntlet.md, Amplification, Charge and Power Supply |
| Power Gauntlet · Stun and Repulse | assisted | The declaration locks in before Fighting. Better Combat commits charges after dice generation and before publishing the result. Use the final attack and resistance cards after rerolls. The GM handles obstructed displacement and can reverse the condition or movement separately from damage undo. | content/Power Gauntlet.md, Stun, Repulse and Combined Discharge |
| Import audit · Coverage and representation | assisted | Combat Specialty pricing depends on the approved Edge rank. The M.E.C.H. section contains a training gate, with no equipment profile. Source-book overlaps are limited to available references. | Setting rules.md, full export |

## Existing rule audits

- [Allods rules and prior automation decisions](AUTOMATION-AUDIT.md)
- [Gear automation and device workflows](GEAR-GUIDE.md)

### Where to use it

[Allods rules and prior automation decisions](AUTOMATION-AUDIT.md)

| Rule | Foundry control |
| --- | --- |
| Potent Fetish | Open **Configure Potent Fetish** in the owned Edge’s sheet menu. Choose an item and exactly two powers assigned to Anima Shaping. Equip the item when held or displayed. The eligible failed cast gets one free reroll button. |
| Nature Bond | Open **Configure Nature Bond** on the owned Edge. Attuned needs two Anima Shaping powers. With Beast Master, acquiring each Beast Master Edge prompts for the companion. Use **Link Companion** on an existing Edge. |
| Ancestries | Drop the Allods ancestry onto the sheet for its fixed benefits. Open **Ancestry Setup** for optional choices. Run **Restore Character Features** once on a character with an older owned Allods ancestry to refresh its rules and recover missing grants. |
| Goblins and the Hadaganian ancestry | Use **Record Climate Exposure** to set Goblin Adaptability’s starting state and **Roll Salt Blood Betrayal Check** to begin a Hadaganian betrayal. Use their roll flags when the recorded context applies. |
| Combat positioning | Close Fighting, Close-Quarters Combat, Street Fighter, Two Weapons Fighter and Scamper activate from ownership and the weapons, tokens and statuses in the current attack. |
| Allods casting advancement | Use **Learn Three Powers**, **Grant Power Points**, or **Recover PP with Benny** from the corresponding owned Edge. The controls use the selected Better Powers spellcasting entry. |
| Terminally Ill | Use **Draw Session Card** once at the start of the session. The Hindrance updates symptoms or the permanent Benny loss based on the result. |
| Faith’s Favoured | The combat card grants one non-stacking charge on Jack, Queen or King. Spend it on the chat roll’s **Free Reroll** button. |
| Situational Edges and Hindrances | Enter the roll flags shown in the item’s description in **Better Effects**. Use the linked effect for longer situations such as allergy exposure, a missing talisman or Armour Interference. Disable or remove the effect when its trigger ends. For allergy exposure, either use the roll flag or apply the effect once. |
| Radiation Healing, Blast and Broadcast | Use the owned Edge’s sheet menu. Confirm exposure time or contact when prompted. Healing and Blast roll using Vigour. Broadcast places a Better Templates region. Record exposure separately with **Mana-Radiation Exposure**. |
| Powers | Cast through the actor’s **Better Powers** spellcasting entry. Use the cast card to choose modifiers, place templates, review resistance and apply the appropriate success or raise effects. Confirm resistance before applying effects to an unwilling recipient. |
| Healing, Accelerated Recovery and Relief | Use **Treat Patient** on the healing powers or run the corresponding **Allods Macros**. Relief reviews each target’s selected conditions. The patient’s timed effect records treatment immunity. |
| Mirror Image | Apply the cast effect and run **Resolve Mirror Image** for each eligible attack. It rolls redirection, tracks remaining images, and reports whether to proceed with damage. |
| Mind Riding and Force Field | Apply the cast effect first. **Resolve Subject Injury** checks the targeted subject, handles the rider’s Spirit roll, and tracks the shock delay if the subject dies. **Sustain or End Field** spends the confirmed cost from the caster’s pool or clears the effect. |
| Tremor | Place the template for Vulnerable and the Agility check. **Roll Quake** on the cast card rolls structural damage when that modifier was selected. |
| Fortune | Apply the appropriate effect, then use **Free Reroll · Fortune** on a roll. Remove unspent Fortune effects when the scene ends and enforce the once-per-scene grant at the table. |
| Drug doses and charged equipment | Use the Better Usables action. For drugs use **Resolve dose at onset**, after the delivery delay has elapsed. Where supported, the action applies a timed effect and rolls its duration. Use the item’s description for delivery, aftereffects and tolerance. |
| Augments | Put the item in the patient’s inventory. Control the separate surgeon and open **Augment Surgery** in the item’s sheet menu. The workflow checks the Vigour limit, rolls Healing or Medicine, records rejection, and toggles linked passive effects on installation or removal. |
| Armour, weapons and object damage | **Armour & Weapon Builder** handles fabrication options and pricing. Open **Object Integrity** in an owned world or actor item’s sheet menu to assign a material, record damage, or restore Integrity. This updates Armour or shield Parry and applies an attack penalty to weapons through the native roll dialog. |
| Crafting | Run **Allods Crafting** to preview material cost and work hours, apply workshop and relevant Edge modifiers, and roll the project. The macro reports each roll for review. |

### Edges and Hindrances that still need a ruling

[Allods rules and prior automation decisions](AUTOMATION-AUDIT.md)

| Entries | What to do and why |
| --- | --- |
| Improvisational Fighter, Sneak Attack, Favored Enemy, Favored Terrain, Doomed, Grim, Armour Interference and other source-book entries | The locally installed Core and Fantasy Companion packs were checked for matching entries. Use their automation for shared rules. The Allods versions of New Powers and Power Points use separate controls for the setting’s three-power, +6 PP and No PP benefits. Matching names can have different rules. |
| Bigot, Rebellious, Jingoistic, Xenophobic, Sheep, Amorous, Low Class, Technophobia, Fear of Death, Addictive Personality, Arcane Sensitivity, Light Sensitive, Fearful, Astral-Intolerant | Their numeric effects use roll tags or tracked actor state. Decide which characters, tests, authority figures, technology, lighting, or dangers qualify. Leadership and advancement prohibitions remain table decisions. |
| Allergy, Talisman, Superstitious | Apply or end the linked effect when the situation changes. Talisman possession is a table decision until an item is linked to that background. |
| Spirit’s Fit, Cocky, Jumpy, Anathema, Corruption, Cursed, Short-Lived Magic, Astral Mutant | Trigger the session check for Spirit’s Fit at the table. The other rules need declared surprises, specific foes and origins, a session or maintenance boundary, permanent Hindrance selection, or the GM’s mutation ruling. Cursed also requires identifying which casts are beneficial before applying the penalty or Stunned. |
| Idée Fixe, Monomania, Heavy Sleeper, Idealistic, Selfless, Gallows Humour | Resolve the fiction that triggers the drawback or replacement skill. Gallows Humour’s **Roll Fear with Eloquence** control posts the Support instruction on a raise. Decide which allies are making the same check. |
| Niche Lore, Physical Endowment, Psionically Gifted, Shapeshifter, Elemental Focus, Mutation Mastery, Evolve Mutation, Supermutant, Mutant Surge | Select the particular skill, die, transformation or mutation. Mutation Advantage effects can be enabled from the owned item where provided. Advanced forms, matching Mutation cards and grant eligibility need a reference to the chosen Mutation. |
| Adaptable Shaper, Battle Theatre Magic, Metaconcert, Sword and Sorcery, Extended Biokinesis and Extended Biokinesis+, Good Memory and Good Memory+, Retributor’s Training and Edge, Templar Assassin and Templar Assassin+, Trickster, Calm Before the Storm, Premonition, Blood Transfusion, Eldritch Inspiration, Sixth Sense, Mind over Matter | Confirm alternate cast mode, sequence of actions, physical contact, spellbook availability, free starting spells, linked wounds, or the qualifying source of power. Good Memory+ tracks its encounter reroll. Blood Flow Control and the Contact Specialists have roll flags, with eligibility decided at the table. |
| Logan’s Loophole, Drug Fiend, Flower Child, Survivalist, Empath, Ranger, Law Enforcement, Jump to Conclusions, Remember Your Duty! | Drug duration and resistance modifiers are covered where defined. Track advancement cutoffs, comedown timing, special grants, fictional eligibility, or the situational reaction and once-per-encounter credit separately. Apply the item’s documented roll flags for the contextual bonuses. |
| Standing Under Fire, Gifted Leader, Courage, Favored Terrain, Bodyguard, Trademark Vehicle, Trademark Vessel, One Man Crew and One Man Crew+, Mana-tech Specialisation, M.E.C.H. Training | Determine command, formation, selected vehicle, pilot training, whether another character was protected, crew actions and terrain. Trademark bonuses are available with roll tags. The source supplies a M.E.C.H. training gate but no M.E.C.H. equipment stat block. |
| Martial Technique, Speed Load, Martial Flexibility, Assassinate, Relentless, Roar, Trick Attack, Missile Deflection, Riposte, Fulminent Draw, Deathrattle, Armour Master | Confirm attack outcome, reaction timing, the action spent and options for special attacks. Missile Deflection can use the Companion targeting integration for known physical attacks the defender can see. |
| Two Weapons Fighter, Savagery, Opportunistic, Take the Hit!, Fast and Silent, Tooth and Nail, Uncanny Reflexes, Tower of Will, Astral-Tolerant, Blessings o’ the Astral, Radiation Broadcast, Rage, Trap Sense, Detective, Artillerist and Artillerist+, Engineer, Bounty Hunter | Use the listed modifiers or reactive control. Table adjudication covers narrower predicates such as drawing two weapons, nonstandard Evasion, detective skill grants, artillery range eligibility, traps, fatigue after Rage, and overlapping radiation traits. Radiation Blast charge accumulation uses completed intervals. Broadcast marks the region for review. |
| Efficient Artisan, Master Artisan, Jury-Rigger, Meticulous, Field Fabricator, Scrapper, Workshop Maestro, Improvisational Tinkerer, Midnight Oil, Foreman, Reverse Engineer | **Allods Crafting** previews eligible time and material reductions and runs the rolls. Decide rush or blueprint eligibility, allocate support, track Meticulous per project, adjudicate Critical Failure salvage and double-shift fatigue, and combine project results. The source gives three project rolls but uses one roll in the batch example and does not say how to combine three results. The macro offers both roll counts and presents individual outcomes. For overlapping time Edge benefits it uses the strongest ordinary reduction and then applies an explicitly chosen rush. |

### Power adjudication still at the table

[Allods rules and prior automation decisions](AUTOMATION-AUDIT.md)

| Powers | What remains and why |
| --- | --- |
| Aura Sight, Mind Reading, Mind Probe, Telecom, Psychometry, Mental Link, Grave Speak, Locate, Sense Beings, Seance, Postcognition, Precognition | Choose the secrets, memories, directions, historical or future details. Handle speech quality, actual relay position and permissions. Mind Reading’s failed mental barrier and Mind Probe’s random brain damage need the applicable state applied after resolving the rolls. Precognition’s initiative swap remains under GM control. |
| Mind Riding, Mind Swap, Suggest, Calm, Confuse the Mind, Mind Shake, Paralysis, Drain Life, Drink Life, Nightmares | Confirm consent or resolve the specified opposition, then select the legal result. For Mind Riding, invoke **Resolve Subject Injury** after confirming the harm. Body transfer, memories, Elderly, maximum and minimum attributes, death, and severed powers require adjudication. Roll Nightmares resistance against TN 4 at the next sleep. |
| Ward, Mind Parry, Sanctuary, Repel, Repelling Ground, Weakening Ground, The Evil Eye, Dampen Backlash, Retribution, Time Loop, Timestop | Use the markers and available resistance or template controls. Resolve charge use, which attacks or creatures qualify, target sight, reaction order, bonus actions, the hostile-action cutoff and movement interference. Time Loop cannot reliably roll back all linked damage, inventory, combat, and other modules’ changes. |
| Blessing, Most Blessed, Fortune, Anger, Attract, Tremor, Leap, Impede, Shelter, Wilderness Stride | Apply effects or place the area as appropriate. Weapon Blessing reactions are separate. Most Blessed needs a declared automatic success. Adjust tokens and terrain as needed. For Tremor apply Prone or Prone and Shaken after a failed Agility check. Confirm which structures take the Quake roll. For Shelter tag the relevant Vigour hazard roll. |
| Conjure Item, Planar Binding, Long-Range Teleportation, Helpful Steps, Glyph, Seal, Gremlins, Weather Manipulation, Astral Projection, Feral Weapon | The GM specifies the constructed item, material, creature, scene destination, hidden condition, installed world document, movement, weather or natural weapon. Foundry cannot infer those choices or grant permissions to move or reveal other documents. |
| Mend, Rust, Rejuvenation, Healing, Accelerated Recovery, Relief | The linked treatment workflows cover the two healing systems. Decide what material or object qualifies, apply Rust damage without Aces via **Object Integrity**, and resolve Mend against the object or creature. Roll Rejuvenation’s natural healing when its hour elapses. For Relief, confirm that conditions did not come from an ongoing source. |
| Force Field, Heightened Senses, Mirror Image | Apply the available field and vision markers. Enter the Force Field drain after judging damage, exposure or contact, and remove any region when the field ends. The Force Field heading lists +6 and +8 but describes only +2 and +4 area options. Decide targeting and maintenance for special senses. Mirror Image takes the resolved attack outcome as input. |
| Bolt, Blast, Burst and Arcane Protection | Choose the paid modifiers in Better Powers before rolling. Target intended recipients before a Selective Blast or Burst, then place the region. Pick the shot when a Rate of Fire cast has several hits. Use the cast card to resolve follow-ups after confirming affected targets. Check Incapacitation before Disintegrate and mark enchanted objects before recording damage. |
| Shared Power Modifiers | Declare the trapping, spend a limited free action when using Hasty, and apply persistent-area exceptions at the table. The caster decides who qualifies for Glow, Shroud, Hinder, Hurry, Fatigue or Lingering Damage. |
| Detect/Conceal Arcana and Dispel | Use the source-book compendium versions for base casting. Identification, hidden powers, ongoing enchantment eligibility and anti-magic suppression need table decisions. The available documents cannot reliably identify permanent enchantments, summoned creatures or artifacts. |

### Equipment and gear that still need a ruling

[Allods rules and prior automation decisions](AUTOMATION-AUDIT.md)

| Entries | What remains and why |
| --- | --- |
| All example weapons, armour, helmets and shields | Native damage, attack actions, Armour, cover, Bulk and prices are filled where defined. Adjudicate facing, crouch cover, soft or rigid AP, ablative and conditional protection, object destruction, recoil not represented by a named modifier, and the build’s selected narrative abilities. |
| All augments | Review the surgical Injury on a trait die of 1 and set up implant-specific options. Body compartments, Internal Toolkit and Utility Arm depend on item size, chosen specialty and action economy. Select the affected Trait and equipment for Attribute Increase, Trait Bonus, Combat Specialty and implanted weapons. Relaying a sensor’s senses is a token/vision decision. For Mule with Brawny add the remaining +4 Bulk in Grid Inventory capacity if applicable. |
| Auto-injector, Mana Buffering System, Mana Cannibaliser, Personal Defense Aura, Superior Resistance Generator, Spell Resistance, Underwater Adaptation, Armour, Vision Enhancement, Enhanced Thrusters, Thrusters, Environmental Adaptation, Mana Proximity Sensors, Wall Walker, Reckoning | Charge pools or linked effects cover mechanical portions. Choose the loaded dose, PP pool, affected creatures, resistance to AP, contact, Soak, sensor/flight mode and environmental eligibility. For one-shot or ongoing charge benefits, confirm timing and clear the effect when it stops. Armour’s stacking exception requires comparison to current Heavy Armour. |
| All alchemical drugs and remedies | Better Usables tracks charges or doses. Determine administration method, onset, tolerance, overdose, addiction, withdrawal, first aid and contaminated or unrefined sources. For Doping choose the permitted Strength increase within the racial maximum. For Rejuve roll an eligible free Soak every five rounds. Shine, Relax/Relax+, Detox, Bormotukha and drug aftereffects need the relevant prior state or GM choices. Truth Serum’s answer and coma are adjudicated after its effect. The Painkiller family uses `physical-fatigue` on applicable rolls. |
| Hotline, Rubberized, Bull Shot, Sleep | Better Usables tracks spent rounds. The GM chooses compatible ammunition and applies the appropriate damage die, halved range, nonlethal wound treatment, or opposed check. Slumber uses the original attack total. Costs expressed outside the stated Purchase Tier table keep their source notation. |
| Mana shield and field generators, rebreather, visor, crawler rig, miners’ and tactical gear, flares and grenades | Follow **Gear Controls** or the relevant device action. Determine cover and targets, exposure from movement or a qualifying mine trigger, whether equipment fits a scene or climb, and manual lighting/region adjudication. Mana device controls keep battery, charge, integrity and consequences in the shared scene workflow. |
| Rings, rods, staves and other magic items that cast a power | Use the supplied shared charge pools, available uses and templates. Activate the associated Power through Better Powers or the source companion entry where the rules refer to it. Review who controls it, whether the wearer knows the shared spell, whether it is stored, its attached modifiers, its target and any failure cost before spending charges. Rod of Wonder rolls on its table. Ring of the Ram rolls damage for the selected charge expenditure, with eligibility and knockback resolved at the table. |
| Counterspells, Spell Storing, Absorption, Rulership, Negation, Pearl of Power, Buddy Stone, Robe of Bone, Ring of Regeneration, Ring of Sustenance | Match a stored cast or specific target, choose a power or actor to create, or determine the source and age of a Wound. The underlying rules identify facts the item or actor does not track. |
| Langbug, Earbug, Bottle of Air, Portable Hole, Efficient Quiver, Hand of Glory, Esup, Imperial MRE and appearance/utility gear | Use item storage, charge or roll controls where present. Language, relay range, air reserves, extradimensional contents, effective slots, consumption fiction and time do not always map to native token state. Choose or record those details before invoking the mechanical parts. |
| Attribute belts, Headband of Mental Prowess and Ring of the Skillful | Enter the fixed attribute or skill in **Gear Controls → Choose trait**. Equipping applies the bonus. The GM confirms the trait established at creation or rolled when found and decides whether a custom skill qualifies. |
| Goggles of Night, Periapt of Health and Slippers of Spider Climbing | Equip to apply the passive. Verify scene units and choose illumination on rolls that need it, tag supported effects and damage as `disease`, or tag an applicable check as `spider-climbing`. Determine slipper movement and exceptions at the table. |
| Manual of Attribute Increase, Energy Resistance gear and non-stacking Armour items | Confirm the affected attribute and downtime, qualifying energy or relative equipment protection. Use Better Effects on the owned copy for the chosen benefit. |


## Validation

Local compendium IDs, references, supported ancestry grants, and dependencies passed.

## Configured mechanics by document

A document without detected fields may still be handled by setting scripts. Rule decisions and the linked audits document those workflows.
| Compendium | Document | Configured mechanics |
| --- | --- | --- |
| rules | Getting Started | None detected |
| rules | New Actions and Rules | None detected |
| rules | Powers | None detected |
| rules | Edges | None detected |
| rules | New Hindrances | None detected |
| rules | Races | None detected |
| rules | Mana-radiation and Mutations | None detected |
| rules | Armour & Weapon Builder | None detected |
| rules | Crafting | None detected |
| rules | Economy | None detected |
| rules | Gear & Money | None detected |
| rules | Skills | None detected |
| rules | Patron Martyrs | None detected |
| rules | Character Creation | None detected |
| backgrounds | Spatio-Temporal Magic | None detected |
| backgrounds | Necromancy | None detected |
| backgrounds | Elementalism | None detected |
| backgrounds | Cryptomancy | None detected |
| backgrounds | Conjuration | None detected |
| backgrounds | Illusion | None detected |
| backgrounds | Unified Magical Theory | None detected |
| backgrounds | Intuitive Biokinesis | None detected |
| backgrounds | Academic Biokinesis | None detected |
| backgrounds | Intuitive Psionics | None detected |
| backgrounds | Academic Psionics | None detected |
| backgrounds | Applied Wizardry | None detected |
| backgrounds | Intuitive Shaping | None detected |
| backgrounds | Droai | None detected |
| backgrounds | Servant of Light | None detected |
| backgrounds | Sanguimancy | None detected |
| backgrounds | Bone Juju | None detected |
| backgrounds | Spellsword | None detected |
| backgrounds | Warlock | None detected |
| backgrounds | ESPer | Active Effect changes or statuses |
| backgrounds | Mana-Techie | None detected |
| powers | Healing | Native power stats, Additional actions, Power modifiers or raises, Better Effects flags |
| powers | Relief | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Accelerated Recovery | Native power stats, Additional actions, Power modifiers or raises, Better Effects flags |
| powers | Aura Sight | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Mind Reading | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Mind Probe | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Telecom | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Calm | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Ward | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Mind Parry | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Gremlins | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Psychometry | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Mental Link | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Confuse the Mind | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Mind Shake | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Mind Riding | Native power stats, Additional actions, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Mind Swap | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Paralysis | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Retribution | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Time Loop | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Blessing | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Repelling Ground | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags |
| powers | Weakening Ground | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Most Blessed | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Conjure Item | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Planar Binding | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Long-Range Teleportation | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Sanctuary | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Repel | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Timestop | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Helpful Steps | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Dampen Backlash | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Grave Speak | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | The Evil Eye | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Anger | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags |
| powers | Feral Weapon | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Attract | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Fortune | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Glyph | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Impede | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags |
| powers | Leap | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Locate | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Mend | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Rejuvenation | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Rust | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Seal | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Sense Beings | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Shelter | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Suggest | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags |
| powers | Tremor | Native power stats, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Weather Manipulation | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Wilderness Stride | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Drain Life | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Drink Life | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Nightmares | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Seance | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Astral Projection | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Postcognition | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Precognition | Native power stats, Power modifiers or raises, Better Effects flags |
| powers | Force Field | Native power stats, Additional actions, Power modifiers or raises, Base or raised power effects, Template placement and region automation, Better Effects flags |
| powers | Heightened Senses | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Mirror Image | Native power stats, Power modifiers or raises, Base or raised power effects, Better Effects flags |
| powers | Bolt | Native power stats, Power modifiers or raises, Better Effects flags, Power modifier and raise damage automation |
| powers | Blast | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags, Power modifier and raise damage automation |
| powers | Burst | Native power stats, Power modifiers or raises, Template placement and region automation, Better Effects flags, Power modifier and raise damage automation |
| powers | Arcane Protection | Native power stats, Power modifiers or raises |
| edges | Efficient Artisan | None detected |
| edges | Master Artisan | None detected |
| edges | Jury-Rigger | None detected |
| edges | Meticulous | None detected |
| edges | Field Fabricator | None detected |
| edges | Scrapper | None detected |
| edges | Workshop Maestro | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Improvisational Tinkerer | None detected |
| edges | Midnight Oil | None detected |
| edges | Foreman | None detected |
| edges | Reverse Engineer | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Rapid Recovery | None detected |
| edges | Adaptable Shaper | None detected |
| edges | Mana Conduit | None detected |
| edges | Extended Cast | None detected |
| edges | Battle Theatre Magic | None detected |
| edges | Battle Mage | None detected |
| edges | Light Protects | None detected |
| edges | Close Contact Specialist | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Ranged Contact Specialist | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Empath | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Metaconcert | None detected |
| edges | Sword and Sorcery | None detected |
| edges | Extended Biokinesis | None detected |
| edges | Extended Biokinesis+ | None detected |
| edges | Good Memory | None detected |
| edges | Good Memory+ | None detected |
| edges | Blood Flow Control | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Templar Barrier | None detected |
| edges | Retributor's Training | None detected |
| edges | Retributor's Edge | None detected |
| edges | Templar Assassin | None detected |
| edges | Templar Assassin+ | None detected |
| edges | Animalist | None detected |
| edges | Trickster | None detected |
| edges | Archmage | None detected |
| edges | Calm Before the Storm | None detected |
| edges | Conjurer | None detected |
| edges | Illusionist | None detected |
| edges | Premonition | None detected |
| edges | Blood Transfusion | None detected |
| edges | Deadly Illusion | None detected |
| edges | Master of Illusion | None detected |
| edges | Potent Fetish | None detected |
| edges | Eldritch Inspiration | None detected |
| edges | Master Summoner | None detected |
| edges | Ferocious Summoning | None detected |
| edges | Sixth Sense | None detected |
| edges | Mind over Matter | None detected |
| edges | Idée Fixe | None detected |
| edges | Astral-Tolerant | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| edges | Gallows Humour | None detected |
| edges | Penumbral Vision | Better Effects flags |
| edges | Uncanny Reflexes | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Tower of Will | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Faith's Favoured | None detected |
| edges | Mana-tech Augmentation | None detected |
| edges | Survivalist | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Familiar | None detected |
| edges | Logan's Loophole | None detected |
| edges | Jump to Conclusions | None detected |
| edges | Law Enforcement | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Drug Fiend | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Flower Child | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Rage | None detected |
| edges | Natural Sense | Active Effect changes or statuses |
| edges | Nature Bond | None detected |
| edges | Niche Lore | None detected |
| edges | Ranger | None detected |
| edges | Favored Enemy | None detected |
| edges | Magical Heirloom | None detected |
| edges | Blessings o’ the Astral | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Mutation Mastery | None detected |
| edges | Evolve Mutation | None detected |
| edges | Supermutant | None detected |
| edges | Elemental Focus | None detected |
| edges | Physical Endowment | None detected |
| edges | Psionically Gifted | None detected |
| edges | Shapeshifter | None detected |
| edges | Mutant Surge | None detected |
| edges | Radiation Healing | None detected |
| edges | Radiation Blast | None detected |
| edges | Radiation Broadcast | Template placement and region automation, Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Standing Under Fire | None detected |
| edges | Gifted Leader | None detected |
| edges | Courage | None detected |
| edges | Street Fighter | Better Effects flags |
| edges | Martial Technique | None detected |
| edges | Speed Load | None detected |
| edges | Martial Flexibility | None detected |
| edges | Assassinate | None detected |
| edges | Close Fighting | None detected |
| edges | Close-Quarters Combat | None detected |
| edges | Opportunistic | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Roar | None detected |
| edges | Relentless | None detected |
| edges | Savagery | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Sneak Attack | None detected |
| edges | Trick Attack | None detected |
| edges | Take the Hit! | None detected |
| edges | Missile Deflection | None detected |
| edges | Two Weapons Fighter | Better Effects flags |
| edges | Riposte | None detected |
| edges | Fulminent Draw | None detected |
| edges | Improvisational Fighter | None detected |
| edges | Scamper | None detected |
| edges | Fast and Silent | None detected |
| edges | Deathrattle | None detected |
| edges | Armour Master | None detected |
| edges | Tooth and Nail | None detected |
| edges | New Powers | None detected |
| edges | Power Points | None detected |
| edges | Artillerist | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Artillerist+ | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Favored Terrain | None detected |
| edges | Hedge Doctor | Active Effect changes or statuses |
| edges | Mana-tech Specialisation | None detected |
| edges | M.E.C.H. Training | None detected |
| edges | Bodyguard | None detected |
| edges | Engineer | Active Effect changes or statuses |
| edges | Bounty Hunter | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Trademark Vessel | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Trademark Vehicle | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | One Man Crew | None detected |
| edges | One Man Crew+ | None detected |
| edges | Trap Sense | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Detective | Active Effect changes or statuses, Conditional Better Effects rules |
| edges | Remember Your Duty! | None detected |
| edges | Free of Influence | None detected |
| edges | Deep Kobold | Active Effect changes or statuses, Better Effects flags |
| hindrances | Bigot (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Bigot (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Addictive Personality | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Rebellious (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Rebellious (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Monomania | None detected |
| hindrances | Technophobia | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Heavy Sleeper | None detected |
| hindrances | Allergy (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Allergy (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Cocky | None detected |
| hindrances | Branded | Active Effect changes or statuses |
| hindrances | Fear of Death (Minor) | None detected |
| hindrances | Fear of Death (Major) | None detected |
| hindrances | Jingoistic (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Jingoistic (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Claustrophobia (Minor) | None detected |
| hindrances | Claustrophobia (Major) | None detected |
| hindrances | Anathema | None detected |
| hindrances | Sheep | Active Effect changes or statuses |
| hindrances | Xenophobic (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Xenophobic (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Amorous | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Arcane Sensitivity (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Arcane Sensitivity (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Armour Interference (Minor) | None detected |
| hindrances | Armour Interference (Major) | None detected |
| hindrances | Corruption | None detected |
| hindrances | Cursed | None detected |
| hindrances | Doomed | None detected |
| hindrances | Grim | None detected |
| hindrances | Idealistic | None detected |
| hindrances | Selfless (Minor) | None detected |
| hindrances | Selfless (Major) | None detected |
| hindrances | Talisman (Minor) | None detected |
| hindrances | Talisman (Major) | None detected |
| hindrances | Low Class | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Terminally ill | None detected |
| hindrances | Light Sensitive | Better Effects flags |
| hindrances | Spirit's Fit | None detected |
| hindrances | Not So Chosen One | Active Effect changes or statuses |
| hindrances | Short-Lived Magic (Minor) | None detected |
| hindrances | Short-Lived Magic (Major) | None detected |
| hindrances | Fearful (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Fearful (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| hindrances | Jumpy | None detected |
| hindrances | Superstitious | None detected |
| hindrances | Astral-Intolerant (Minor) | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| hindrances | Astral-Intolerant (Major) | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| hindrances | Astral Mutant (Minor) | None detected |
| hindrances | Astral Mutant (Major) | None detected |
| ancestries | Human | None detected |
| ancestries | Hadaganian | None detected |
| ancestries | Orc | Active Effect changes or statuses, Conditional Better Effects rules |
| ancestries | Half-Orc | None detected |
| ancestries | The Arisen Zem | Active Effect changes or statuses |
| ancestries | Goblin | None detected |
| ancestries | Allogene | None detected |
| ancestries | Minotaur | Embedded item grants, Active Effect changes or statuses |
| ancestries | Kobold | Embedded item grants, Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| ancestries | Lizardfolk | Embedded item grants, Active Effect changes or statuses |
| ancestries | Ogre | Embedded item grants, Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Harmless Mutation | None detected |
| mutations | Aquatic | None detected |
| mutations | Sniffer | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Massive Ears | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Horns | None detected |
| mutations | Jaws | None detected |
| mutations | Claws | None detected |
| mutations | Hindlegs | None detected |
| mutations | Chameleon Skin | None detected |
| mutations | Raptor Eyes | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Animal Instincts | Active Effect changes or statuses |
| mutations | Tail | None detected |
| mutations | Owl Sight | None detected |
| mutations | Serpent Body | None detected |
| mutations | Serpent Eyes | None detected |
| mutations | Spider Limbs | None detected |
| mutations | Poisonous Fangs | None detected |
| mutations | Wings | None detected |
| mutations | Digging Claws | None detected |
| mutations | Acidic Blood | None detected |
| mutations | Cold Affinity | None detected |
| mutations | Fire Affinity | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Electric Affinity | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Plant Affinity | None detected |
| mutations | Blind Perception | None detected |
| mutations | Dark Vision | None detected |
| mutations | Phosphorescence | None detected |
| mutations | Enormous Hands | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Fast Metabolism | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Fatty Reservoir | None detected |
| mutations | Four Eyes | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Awesome Regeneration | None detected |
| mutations | Malleable Flesh | None detected |
| mutations | Hypersensitive Ears | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Sticky Skin | Active Effect changes or statuses, Conditional Better Effects rules |
| mutations | Stretchy Flesh | None detected |
| mutations | Thick Skin | None detected |
| mutations | Body Control | None detected |
| mutations | Clairaudience | None detected |
| mutations | Clairvoyance | None detected |
| mutations | Domination | None detected |
| mutations | Dowsing | None detected |
| mutations | Dreamwalking | None detected |
| mutations | Empathic | None detected |
| mutations | Levitation | None detected |
| mutations | Prophetic Visions | None detected |
| mutations | Psychometry | None detected |
| mutations | Telepathic | None detected |
| mutations | Blindness | None detected |
| mutations | Eye Damage | None detected |
| mutations | Ears Damage | None detected |
| mutations | Change Size | None detected |
| mutations | Ugly as Sin | None detected |
| mutations | One Arm | None detected |
| mutations | Light Sensitive | None detected |
| mutations | Corruption | None detected |
| mutations | Cursed | None detected |
| mutations | Change Age | None detected |
| mutations | Extreme Varicose | None detected |
| mutations | Walking Source | None detected |
| mutations | No Teeth | None detected |
| mutations | Decay | None detected |
| mutations | Sensitive Skin Syndrome | None detected |
| mutations | Glass Bones | None detected |
| mutations | Hypersensitive Ears | None detected |
| mutations | Mute | None detected |
| mutations | Frail | Active Effect changes or statuses |
| mutations | Second Head | None detected |
| equipment | Orc Tusks | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Minotaur Horns | Native weapon stats, Additional actions, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Kobold Claws | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Lizardfolk Fangs | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Lizardfolk Claws | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Ogre Jaws | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| equipment | Longsword | Native weapon stats, Grid Inventory Bulk |
| equipment | Shortsword | Native weapon stats, Grid Inventory Bulk |
| equipment | Bastard Sword | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Greatsword | Native weapon stats, Grid Inventory Bulk |
| equipment | Rapier | Native weapon stats, Grid Inventory Bulk |
| equipment | Main Gauche | Native weapon stats, Grid Inventory Bulk |
| equipment | Manablade | Native weapon stats, Grid Inventory Bulk |
| equipment | Dagger | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Spear | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Staff | Native weapon stats, Grid Inventory Bulk |
| equipment | Lance | Native weapon stats, Grid Inventory Bulk |
| equipment | Throwing Axe | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Cudgel | Native weapon stats, Grid Inventory Bulk |
| equipment | Mace | Native weapon stats, Grid Inventory Bulk |
| equipment | Maul | Native weapon stats, Grid Inventory Bulk |
| equipment | Morning Star | Native weapon stats, Grid Inventory Bulk |
| equipment | Whip | Native weapon stats, Grid Inventory Bulk |
| equipment | Tiger Claws | Native weapon stats, Grid Inventory Bulk |
| equipment | Shortbow | Native weapon stats, Grid Inventory Bulk |
| equipment | Crossbow | Native weapon stats, Grid Inventory Bulk |
| equipment | Freimann 1010 | Native weapon stats, Grid Inventory Bulk |
| equipment | Scattergun | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Holdout | Native weapon stats, Grid Inventory Bulk |
| equipment | Hunting Carbine | Native weapon stats, Grid Inventory Bulk |
| equipment | Carbine | Native weapon stats, Grid Inventory Bulk |
| equipment | Tactical Crossbow | Native weapon stats, Better Effects flags, Grid Inventory Bulk |
| equipment | Breaching Sledge | Native weapon stats, Additional actions, Grid Inventory Bulk |
| equipment | Leather Armour | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Boiled Leather Cuirass | Native armor or shield stats, Grid Inventory Bulk, Active Effect changes or statuses |
| equipment | Chain Hauberk | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Chainmail Vest | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Brigandine over Chainmail | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Plate Corselet | Native armor or shield stats, Grid Inventory Bulk, Active Effect changes or statuses |
| equipment | Heavy Trenchcoat | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Leather Jacket | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Leather Cap | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Chainmail Coif | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Pot Helm | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Enclosed Steel Helmet | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Military Steel Helmet | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Full Helm | Native armor or shield stats, Grid Inventory Bulk |
| equipment | Buckler | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Round Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Kite Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Tower Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Militia Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Assault Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk, Active Effect changes or statuses |
| equipment | Breach Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Frostguard | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Aegis | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Target Shield | Native armor or shield stats, Additional actions, Grid Inventory Bulk |
| equipment | Manablade Accumulator | Item use automation |
| equipment | Power Gauntlet | Native weapon stats, Additional actions, Better Effects flags, Grid Inventory Bulk, Ammunition, charge packs, and weapon equipment |
| gear | Cargo Loader · Left Pincer | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| gear | Cargo Loader · Right Pincer | Native weapon stats, Grid Inventory Bulk, Gear storage or natural weapon metadata |
| gear | Body compartment | Grid Inventory Bulk |
| gear | Charged body compartment | Grid Inventory Bulk |
| gear | Chest spikes | Native weapon stats, Grid Inventory Bulk |
| gear | Climbing hooks | Native weapon stats, Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Internal toolkit | Grid Inventory Bulk |
| gear | Iron grip | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Luminescent augment | Additional actions, Grid Inventory Bulk |
| gear | Basic detachable sensor | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Fortified flesh | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Mana buffering system | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Auto-injector | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Personal Defense Aura | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Utility arm | Grid Inventory Bulk |
| gear | Wall Walker | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Filters | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Powerlegs | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Mule | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Weapon, Melee | Grid Inventory Bulk |
| gear | Attribute increase | Grid Inventory Bulk |
| gear | Weapon, Ranged | Grid Inventory Bulk |
| gear | Advanced detachable sensor | Grid Inventory Bulk |
| gear | Thrusters | Additional actions, Grid Inventory Bulk |
| gear | Mana cannibaliser | Grid Inventory Bulk |
| gear | Reckoning | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Underwater adaptation | Grid Inventory Bulk |
| gear | Vision enhancement | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Trait bonus | Grid Inventory Bulk |
| gear | Combat specialty | Grid Inventory Bulk |
| gear | Armour | Grid Inventory Bulk |
| gear | Enhanced thrusters | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Environmental adaptation | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Mana proximity sensors | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Spell resistance | Grid Inventory Bulk |
| gear | Superior resistance generator | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Beacon | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Signal lamp | Grid Inventory Bulk |
| gear | Signal transceiver | Grid Inventory Bulk |
| gear | Hooligan tool | Native weapon stats, Grid Inventory Bulk |
| gear | Skripachev counter | Grid Inventory Bulk |
| gear | Signal flares | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Glowsticks | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Bolt cutter | Grid Inventory Bulk |
| gear | Glass cutter | Grid Inventory Bulk |
| gear | Safecracker Kit | Grid Inventory Bulk |
| gear | Handcuffs | Grid Inventory Bulk |
| gear | Civilian binoculars | Grid Inventory Bulk |
| gear | Tactical binoculars | Grid Inventory Bulk |
| gear | Mineral detector | Grid Inventory Bulk |
| gear | Breathing mask | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Rebreather | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | HAZMAT Suit | Grid Inventory Bulk |
| gear | Tactical harness | Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Security harness | Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Camouflage suit | Grid Inventory Bulk |
| gear | Glide suit | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Personal Mana Field Generator | Additional actions, Template placement and region automation, Grid Inventory Bulk |
| gear | Personal Mana Shield Generator (Civilian) | Additional actions, Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Personal Mana Shield Generator | Additional actions, Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Personal Mana Shield Generator (Military) | Additional actions, Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Personal Mana Shield Generator (Heavy-Duty) | Additional actions, Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Maglev board | Grid Inventory Bulk |
| gear | Cargo loader | Grid Inventory Bulk, Active Effect changes or statuses, Items granted by effects or equipment |
| gear | Illusion Projector | Grid Inventory Bulk |
| gear | Spec Ops Visor | Grid Inventory Bulk, Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| gear | Crawler Rig | Grid Inventory Bulk, Better Effects flags |
| gear | Magical mine | Template placement and region automation, Grid Inventory Bulk |
| gear | Earbug | Grid Inventory Bulk |
| gear | Langbug | Grid Inventory Bulk |
| gear | Amulet of Natural Armour (Minor) | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Amulet of Natural Armour (Major) | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Amulet of the Planes | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Belt of Physical Might (Minor) | Grid Inventory Bulk |
| gear | Belt of Physical Might (Major) | Grid Inventory Bulk |
| gear | Belt of Physical Perfection (Minor) | Grid Inventory Bulk |
| gear | Belt of Physical Perfection (Major) | Grid Inventory Bulk |
| gear | Boots of Elfinkind | Better Effects flags, Grid Inventory Bulk |
| gear | Boots of Levitation | Grid Inventory Bulk |
| gear | Boots of Speed | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Winged Boots | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Boots of Striding and Springing | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Bottle of Air | Grid Inventory Bulk |
| gear | Bracelet of Friends | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Bracers of Armour (Minor) | Grid Inventory Bulk |
| gear | Bracers of Armour (Major) | Grid Inventory Bulk |
| gear | Cape of the Mountebank | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Cloak of Displacement | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Cloak of Elfinkind | Better Effects flags, Grid Inventory Bulk |
| gear | Cloak of Etherealness | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Dust of Appearance | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Dust of Disappearance | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Efficient Quiver | Grid Inventory Bulk |
| gear | Elixir of Fire Breath | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Eyes of the Eagle | Better Effects flags, Grid Inventory Bulk |
| gear | Gloves of Swimming and Climbing | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Goggles of Night | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Hand of Glory | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Headband of Mental Prowess (Minor) | Grid Inventory Bulk |
| gear | Headband of Mental Prowess (Major) | Grid Inventory Bulk |
| gear | Headband of Mental Superiority (Minor) | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Headband of Mental Superiority (Major) | Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Manual of Attribute Increase | Grid Inventory Bulk |
| gear | Periapt of Health | Grid Inventory Bulk, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Periapt of Proof Against Poison | Grid Inventory Bulk |
| gear | Pearl of Power (Novice) | Grid Inventory Bulk |
| gear | Pearl of Power (Seasoned) | Grid Inventory Bulk |
| gear | Pearl of Power (Veteran) | Grid Inventory Bulk |
| gear | Portable Hole | Grid Inventory Bulk |
| gear | Robe of Blending | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Robe of Bone | Grid Inventory Bulk |
| gear | Robe of Scintillating Colours | Charge tracking, Item use automation, Grid Inventory Bulk, Active Effect changes or statuses |
| gear | Scarab of Protection | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Slippers of Spider Climbing | Grid Inventory Bulk, Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| gear | Buddy Stone | Grid Inventory Bulk |
| gear | Ring of Counterspells | Grid Inventory Bulk |
| gear | Ring of Energy Resistance | Grid Inventory Bulk |
| gear | Ring of Evasion | Better Effects flags, Grid Inventory Bulk |
| gear | Ring of Feather Falling | Grid Inventory Bulk |
| gear | Ring of Invisibility | Grid Inventory Bulk |
| gear | Ring of Protection (Minor) | Grid Inventory Bulk |
| gear | Ring of Protection (Major) | Grid Inventory Bulk |
| gear | Ring of Sustenance | Grid Inventory Bulk |
| gear | Ring of the Ram | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Ring of Regeneration | Grid Inventory Bulk |
| gear | Ring of the Skillful | Grid Inventory Bulk |
| gear | Ring of Spell Storing | Grid Inventory Bulk |
| gear | Ring of Telekinesis | Grid Inventory Bulk |
| gear | Ring of Three Wishes | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Ring of Water Walking | Grid Inventory Bulk |
| gear | Immovable Rod | Grid Inventory Bulk |
| gear | Rod of Absorption | Grid Inventory Bulk |
| gear | Rod of Metamagic (Minor) | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Rod of Metamagic (Major) | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Rod of the Python | Native weapon stats, Grid Inventory Bulk |
| gear | Rod of Negation | Grid Inventory Bulk |
| gear | Rod of Rulership | Grid Inventory Bulk |
| gear | Rod of Wonder | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Abjuration | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Charming | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Defence | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Evocation | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Life | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Healing | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Necromancy | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Staff of Power | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Esup | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Imperial MRE | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Utility belt | Grid Inventory Bulk, Item grid footprint and preferred slots |
| gear | Concealed sheath | Grid Inventory Bulk, Item grid footprint and preferred slots, Active Effect changes or statuses, Conditional Better Effects rules |
| gear | Hotline (HOT) | Charge tracking, Better Effects flags, Item use automation, Grid Inventory Bulk |
| gear | Rubberized (RUB) | Charge tracking, Better Effects flags, Item use automation, Grid Inventory Bulk |
| gear | Bull Shot (BLS) | Charge tracking, Better Effects flags, Item use automation, Grid Inventory Bulk |
| gear | Sleep (SLP) | Charge tracking, Better Effects flags, Item use automation, Grid Inventory Bulk |
| gear | Riot gas grenade | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Riot foam grenade | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Smoke grenade | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Stun grenade | Charge tracking, Template placement and region automation, Item use automation, Grid Inventory Bulk |
| gear | Mana-tech mine | Grid Inventory Bulk |
| gear | Combat mana potion | Charge tracking, Item use automation |
| gear | Rapid-onset mana potion | Charge tracking, Item use automation |
| gear | Slow-acting mana potion | Charge tracking, Item use automation |
| gear | Mana injection | Charge tracking, Item use automation |
| gear | Mana tabs/pills | Charge tracking, Item use automation |
| gear | Mana jet | Charge tracking, Item use automation |
| gear | Healing salve | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Knuckleduster | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Rejuve | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Heartstopper | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Berserkit | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Doping | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Magistim | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Shine | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Relax | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Relax+ | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Snake Eyes | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Bormotukha | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Sparkle | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Detox | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Truth serum | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Painkiller | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Painkiller+ | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Painkiller Solo | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Mindbooster | Charge tracking, Item use automation, Grid Inventory Bulk |
| gear | Dissolution Spray | Grid Inventory Bulk |
| gear | Empty Mana Battery | Charge tracking |
| gear | Charged Mana Battery (10 charges) | Charge tracking |
| gear | Single Charge (via charger) | Grid Inventory Bulk |
| gear-tools | Power Gauntlet · Mana Batteries | Macro command |
| gear-tools | Power Gauntlet · Amplification | Macro command |
| gear-tools | Gear Controls | Macro command |
| gear-tools | Toggle Mana Generator | Macro command |
| effects | Blessing | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Blessing (Raise) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Mind Shake | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Mind Shake (Raise) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Weakening Ground | Active Effect changes or statuses |
| effects | Weakening Ground (Raise) | Active Effect changes or statuses |
| effects | Relief: Numb | Active Effect changes or statuses |
| effects | Relief: Numb (Raise) | Active Effect changes or statuses |
| effects | Paralysis | Active Effect changes or statuses |
| effects | Paralysis (Raise) | Active Effect changes or statuses |
| effects | Heightened Senses | Active Effect changes or statuses |
| effects | Heightened Senses: Slow-Mo | Active Effect changes or statuses |
| effects | Heightened Senses: Microscopic Vision | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Rejuvenation | None detected |
| effects | Confuse the Mind: distracted | Active Effect changes or statuses |
| effects | Confuse the Mind: vulnerable | Active Effect changes or statuses |
| effects | Confuse the Mind: distracted and vulnerable | Active Effect changes or statuses |
| effects | Tremor: Vulnerable | Active Effect changes or statuses |
| effects | Tremor: Prone | Active Effect changes or statuses |
| effects | Tremor: Prone and Shaken | Active Effect changes or statuses |
| effects | Mind Riding: Shock | None detected |
| effects | Attract | Active Effect changes or statuses |
| effects | Attract (Raise) | Active Effect changes or statuses |
| effects | Mind Parry | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Drain Life | Active Effect changes or statuses |
| effects | The Evil Eye | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Nightmares | None detected |
| effects | Sanctuary | None detected |
| effects | Repel | None detected |
| effects | Mind Parry (Raise) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Drain Life (Raise) | Active Effect changes or statuses |
| effects | The Evil Eye (Raise) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Nightmares (Raise) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Sanctuary (Raise) | None detected |
| effects | Repel (Raise) | None detected |
| effects | Leap | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Shelter | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Ward | Better Effects flags |
| effects | Mind Riding | Better Effects flags |
| effects | Mental Link | Better Effects flags |
| effects | Retribution | Better Effects flags |
| effects | Most Blessed | Better Effects flags |
| effects | Fortune | Better Effects flags |
| effects | Fortune (Raise) | Better Effects flags |
| effects | Mirror Image | Better Effects flags |
| effects | Wilderness Stride | Better Effects flags |
| effects | Astral Projection | Better Effects flags |
| effects | Sense Beings | Better Effects flags |
| effects | Force Field | Better Effects flags |
| effects | Rage | Active Effect changes or statuses |
| effects | Allergy Exposure (Minor) | Active Effect changes or statuses |
| effects | Allergy Exposure (Major) | Active Effect changes or statuses |
| effects | Superstitious: Focus Disturbed | Active Effect changes or statuses |
| effects | Terminal Illness: Symptomatic | Active Effect changes or statuses |
| effects | Cold-Blooded: Chilled | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Talisman Missing (Minor) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Talisman Missing (Major) | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Armour Interference | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Applied Wizardry: Spellbook Unavailable | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Droai: Channelling Trinkets Unavailable | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Servant of Light: Sacred Symbol Unavailable | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Servant of Light: Minor Sin | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Mana-Sickness — Stage I | Active Effect changes or statuses, Better Effects flags |
| effects | Mana-Sickness — Stage II | Active Effect changes or statuses, Better Effects flags |
| effects | Mana-Sickness — Stage III | Active Effect changes or statuses, Better Effects flags |
| effects | Mana-Sickness — Stage IV | Active Effect changes or statuses, Better Effects flags |
| effects | Luminescent augment | Active Effect changes or statuses |
| effects | Wall Walker | Better Effects flags |
| effects | Thrusters | Active Effect changes or statuses, Better Effects flags |
| effects | Reckoning | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Enhanced thrusters | Better Effects flags |
| effects | Environmental adaptation | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Mana proximity sensors | Better Effects flags |
| effects | Knuckleduster | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| effects | Rejuve | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Heartstopper | Active Effect changes or statuses |
| effects | Berserkit | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| effects | Doping | Active Effect changes or statuses, Better Effects flags |
| effects | Magistim | Better Effects flags |
| effects | Snake Eyes | Active Effect changes or statuses, Better Effects flags, Conditional Better Effects rules |
| effects | Sparkle | Active Effect changes or statuses |
| effects | Truth serum | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Painkiller | Active Effect changes or statuses, Better Effects flags |
| effects | Painkiller+ | Active Effect changes or statuses, Better Effects flags |
| effects | Painkiller Solo | Active Effect changes or statuses, Better Effects flags |
| effects | Mindbooster | Active Effect changes or statuses, Conditional Better Effects rules |
| effects | Mundane Healing Cooldown | Better Effects flags |
| effects | Magical Healing Immunity | Better Effects flags |
| effects | Accelerated Recovery Immunity | Better Effects flags |
| actions | Desperate Attack | Additional actions |
| actions | Mundane Healing | Additional actions |
| actions | Tests And Support With Spells | Additional actions |
| actions | Touch Attack | Additional actions |
| skills | Intuitive Shaping (Vigour) | None detected |
| skills | Academic Shaping | None detected |
| skills | Intuitive Shaping (Spirit) | None detected |
| skills | Anima Shaping | None detected |
| skills | Light Shaping | None detected |
| skills | Weird Shaping | None detected |
| skills | Mana-Techie | None detected |
| skills | Athletics | None detected |
| skills | Artillery | None detected |
| skills | Astral Ships | None detected |
| skills | Astrology | None detected |
| skills | Crafting | None detected |
| skills | Eloquence | None detected |
| skills | Intimidation | None detected |
| skills | Engineering | None detected |
| skills | Knowledge | None detected |
| skills | Riding | None detected |
| skills | Notice | None detected |
| skills | Performance | None detected |
| skills | Medicine | None detected |
| skills | Sleight of Hand | None detected |
| skills | Shooting | None detected |
| skills | Stealth | None detected |
| skills | Survival | None detected |
| skills | Vehicles | None detected |
| skills | Fighting | None detected |
| skills | Common Knowledge | None detected |
| skills | Language | None detected |
| skills | Mana-Tech | None detected |
| macros | Mundane Healing | Macro command |
| macros | Magical Healing | Macro command |
| macros | Accelerated Recovery | Macro command |
| macros | Relief | Macro command |
| macros | Restore Character Features | Macro command |
| macros | Restore or Replace Effect | Macro command |
| macros | Mana-Radiation Exposure | Macro command |
| macros | Mana-Sickness Check | Macro command |
| macros | Mana-Sickness Damage | Macro command |
| macros | Enable Grid Inventory Bulk | Macro command |
| macros | Arcane Test or Support | Macro command |
| macros | Desperate Attack | Macro command |
| macros | Dumb Luck | Macro command |
| macros | Check Touch Spell Delivery | Macro command |
| macros | Configure Potent Fetish | Macro command |
| macros | Allods Crafting | Macro command |
| macros | Resolve Mirror Image | Macro command |
| macros | Resolve Mind Riding Injury | Macro command |
| macros | Sustain or End Force Field | Macro command |
| macros | Apply Allods Item Rule | Macro command |
| equipment-tools | Armour & Weapon Builder | Macro command |
| weapon-accessories | Scope | Better Effects flags, Grid Inventory Bulk, Item grid footprint and preferred slots |
| weapon-accessories | Weapon Gimble | Better Effects flags, Grid Inventory Bulk, Item grid footprint and preferred slots |
