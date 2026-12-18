# Power Gauntlet for Foundry VTT

Reload Foundry V14 with the updated SWADE Allods module, SWADE 6.0.4 or later, Better Combat and Better Effects. Better Combat owns the gauntlet’s shared pool. The Allods scripts handle the five-round damage effect and the Stun and Repulse follow-ups.

## Import

Create a blank Weapon in the Items directory and import `power-gauntlet.json` through **Import Data**. Use Gear for the two batteries and the charger credit. Keep each battery as a separate physical item. Create two Script macros in the Macro Directory and import `mana-batteries-macro.json` and `amplification-macro.json`. Add them to your hotbar.

If the actor already has the earlier gauntlet, run **Power Gauntlet · Mana Batteries** and confirm a bay change. The macro configures Better Combat on that copy and carries over its installed cells. Existing batteries keep their stored charges.

## Play

1. Select the wielder’s token. Run **Mana Batteries** to install, remove or replace a battery. Each change takes an action. The Better Combat **Manage Charges** panel shows the live total. The macro is the control for individual batteries. It draws from Bay 1 first and reconciles the remaining individual balances when servicing the cells. Redeem a prepaid charger credit with the same macro.
2. Run **Amplification** to spend three charges and activate d6+4 damage for five rounds. Run it again to end the effect early. Ordinary Fighting stays available with an empty pool.
3. Target one foe and choose **Stun Strike**, **Repulse Strike**, or **Combined Discharge** from the weapon’s Fighting actions. Better Combat validates the cost before the roll and deducts it before posting the result. The charge is spent on a miss and a Benny reroll uses the original discharge.
4. The GM requests Vigour for Stun from the final attack card, then applies standard Stunned from a failed resistance card after any rerolls. For Repulse, apply linked damage through Better Effects. If the hit inflicts Shaken or Wounds, chat rolls the Size-adjusted distance and offers the GM a push button. Place the token manually if terrain obstructs the move.

SWADE’s **Use Charges** checkbox controls a separate system counter. Read the gauntlet’s live charge total under Better Combat **Manage Charges**.
