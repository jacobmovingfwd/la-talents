# Lancer Talent Automations (`la-talents`)

**Current Version: 1.15.0**

Talent automations for Foundry VTT, built on top of [Lancer Automations](https://github.com/Agraael/lancer-automations).

## Requirements
- Foundry VTT 13.351
- Lancer system
- Lancer Automations 4.4.0 or newer

## Install
- **Manifest URL:** paste this into Foundry under Add-on Modules > Install Module > Manifest URL:
  `https://raw.githubusercontent.com/jacobmovingfwd/la-talents/main/module.json`
- **Manual:** clone or copy this folder into your Foundry `Data/modules/` folder. The folder name must be `la-talents`.

### Macros
Most automations are passive: they work as soon as the module is enabled, and nobody needs a macro. These talents need nothing extra: Vanguard, Walking Armory, Exemplar, Spotter.

A few features have no trigger in Lancer (a quick action with no item to click, a rest, a choice you make once). Those ship as ready-made macros in the **Lancer Talent Macros** compendium, so nobody has to write any code.

**Use a macro (player)**
1. Open the **Compendium Packs** sidebar tab and open **Lancer Talent Macros**.
2. Drag the macros for your talents onto your hotbar.
3. Select your mech's token.
4. Click the macro and follow the prompt.

**Set up (GM, once)**
1. Make sure players can use script macros: **Settings > Configure Permissions > Use Script Macros**.
2. Tell each player which macros match their talents (list below).
3. Keep the **GM** macros for yourself: Supply Drop and the four Rest macros.

**Macros by talent or system**
- Siege Specialist: **Jackhammer**
- Grease Monkey: **Unsanctioned Capacity Upgrade**; GM only: **Supply Drop** and **Supply Drop: New Mission**
- Drone Commander: **Shepherd: Move a Drone**, **Shepherd: +5 HP to Existing Drones**, **Invigorate**
- Duelist: **Feint / Trip** (also shows your Blademaster dice)
- Ace 3: **Supersonic Spin-Up**
- Bonded: **Choose Bondmate**
- Engineer: **Refit Prototype**
- Leader: **Use Leadership Die** (whoever holds a die)
- GM only, for rests: **Rest: Leader**, **Rest: Gunslinger Die**, **Rest: Brawler Die**, **Rest: Torrent Die**. Select the resting mech token(s) first.

The Gunslinger Die and Leadership Dice also reset on a Full Repair.

**Run from your own macro instead (optional)**
Create a Script macro and paste a line like this. Most use the selected token.
- `game.modules.get('la-talents').api.jackhammer()`
- `game.modules.get('la-talents').api.capacityUpgrade()`
- `game.modules.get('la-talents').api.supplyDrop()` (GM; add `{ reset: true }` for a new mission)
- `game.modules.get('la-talents').api.shepherd()` and `api.applyShepherdHP()`
- `game.modules.get('la-talents').api.invigorate()`
- `game.modules.get('la-talents').api.blademaster()`
- `game.modules.get('la-talents').api.spinUp()`
- `game.modules.get('la-talents').api.setBondmate()`
- `game.modules.get('la-talents').api.refitPrototype()`
- `game.modules.get('la-talents').api.leadershipDie()`
- Rests (GM): `api.resetGunslingerDie(actor)`, `api.restLeader(actor)`, `api.resetBrawlerDie(actor)`, `api.resetTorrentDie(actor)`

**Editing the compendium (developers)**
- Macro source lives in `packs/_source/macros/*.json`.
- Rebuild the pack after editing: `npm install --no-save @foundryvtt/foundryvtt-cli && node build-packs.mjs`.
- Commit both `packs/_source/` and `packs/macros/`.

## What's in Here

### Turn reminder **[beta]**
Lancer's popcorn initiative never starts a turn on its own, and Foundry lets players act at any time, so it is easy to forget to click **Activate**. This catches a player mech's first action in a running encounter (a token move, an attack, a roll or any other chat card) while its turn has not been activated this round.

- **Set it up (GM):** **Settings > Configure Settings > Lancer Talent Automations > Turn reminder**.
  - **Warn the player and GM** (default): whispers a reminder to the player who acted and the GM.
  - **Auto-activate the turn:** starts the mech's turn for them when no one else's turn is active. When another turn is active, the action is probably a reaction, so it only warns.
  - **Off.**
- **Know the limits:**
  - A reaction taken between turns, by a mech that has not gone yet, looks the same as forgetting to activate. In auto mode that starts its turn; deactivate it in the Combat Tracker.
  - It fires once per mech per turn change, so it does not repeat during a multi-step move.
  - It runs on the GM's client, so a GM must be logged in. Actions by full Gamemasters are ignored; an Assistant GM playing a mech counts as a player.
  - It does not need Lancer Automations.

### Talents
Talents marked **[beta]** are built but have not been play-tested yet; expect rough edges.

- **Ace** (ranks 1-3) **[beta]**: Acrobatics (+1 Accuracy on Agility checks while flying, fly 2 after a miss), Afterburners, Supersonic (spin-up macro).
- **Bonded** (ranks 1-3) **[beta]**: pick a Bondmate (macro); adjacent +1/+2 Accuracy on checks and saves, Intercede, Cover Me!.
- **Brawler** (ranks 1-3) **[beta]**: Hold and Lock, Sledgehammer (the system handles it), Brawler Die and Knockout Blow.
- **Brutal** (ranks 1-3) **[beta]**: Predator (maximum damage on a natural 20 crit), Cull the Herd (crit knockback 1), Relentless (miss streak).
- **Centimane** (ranks 1-3) **[beta]**: Nexus crit effects (Ten Thousand Teeth / Tidal Suppression swarm choices), Expose Weakness.
- **Combined Arms** (ranks 1-3) **[beta]**: Shield of Blades (soft cover while Engaged), CQB-Trained, Storm of Violence.
- **Crack Shot** (ranks 1-3) **[beta]**: Steady Aim (+1 Accuracy with Rifles), Zero In, Watch This.
- **Drone Commander** (ranks 1-3) **[beta]**: Shepherd (+5 drone HP, move-a-drone macro), Energized Swarm (offered when an attack consumes Lock On), Invigorate (macro; the "Energy: 2" cost is not deducted).
- **Duelist** (ranks 1-3) **[beta]**: Partisan, Blademaster (dice gained on Main Melee hits; Parry and Deflect offered automatically; Feint and Trip via macro), Unstoppable (Grapple or Ram after a melee hit).
- **Engineer** (ranks 1-3) **[beta]**: the Prototype Weapon is created and slotted automatically; a refit prompt on Full Repair (type, damage, tweaks, Limited reroll).
- **Executioner** (ranks 1-3) **[beta]**: Backswing Cut, Wide Arc Cleave, No Escape.
- **Exemplar** (ranks 1-3): Honorable Challenge, Punishment, Valiant Aid, To the Death.
- **Grease Monkey** (ranks 1-3) **[beta]**: Unsanctioned Capacity Upgrade (macro), Machine Bond, Friends in High Places (GM macro).
- **Gunslinger** (ranks 1-3) **[beta]**: Opening Argument (+1 Accuracy on the first Auxiliary ranged attack each turn), From the Hip (Return Fire reaction), I Kill With My Heart (Gunslinger Die). The die resets on Full Repair. For a rest, run `game.modules.get('la-talents').api.resetGunslingerDie(actor)` in a GM macro.
- **Hacker** (ranks 1-3) **[beta]**: SNOW_CRASH, SAFE_CRACKER invade options (system actions, not automated), Last Argument of Kings.
- **Heavy Gunner** (ranks 1-3) **[beta]**: Covering Fire with Hammerbeat and Bracketing Fire.
- **Hunter** (ranks 1-3): Lunge (fly up to 3 spaces directly toward the target before an Auxiliary melee attack, thrown attacks included), Knife Juggler (Thrown 5; a thrown weapon is disabled instead of placed on the map and returns at end of turn), Disdainful Blade (free thrown follow-up after a melee hit).
- **Infiltrator** (ranks 1-3) **[beta]**: Prowl is a table ruling; Ambush and Mastermind are automated.
- **Juggernaut** (ranks 1-3) **[beta]**: Momentum, Kinetic Mass Transfer, Unstoppable Force.
- **Leader** (ranks 1-3) **[beta]**: Leadership Dice, Issue Order / Issue Command, Inspiring Presence (macro for using a held die).
- **Nuclear Cavalier** (ranks 1-3) **[beta]**: Aggressive Heat Bleed, Fusion Hemorrhage (Energy conversion and +1d6 Energy), Here, Catch! (the Fuel Rod Gun is created and slotted automatically at rank 3; clears 4 heat on attack).
- **Siege Specialist** (ranks 1-3) **[beta]**: Jackhammer (macro), Impact, Collateral Damage (offered on a Cannon crit).
- **Skirmisher** (ranks 1-3) **[beta]**: Integrated Chaff Launchers (soft cover each turn), Lockbreaker (free 2-space move around a Skirmish), Weave (first reaction attack each round misses).
- **Spotter** (ranks 1-3): Particularize (handled by the Lancer system), Panopticon, Bentham/Foucault Elimination.
- **Stormbringer** (ranks 1-3) **[beta]**: Seismic Deluge, Stormbending, Torrent Die and Massive Attack.
- **Tactician** (ranks 1-3) **[beta]**: Opportunist, Solar Backdrop, Flank.
- **Technophile** (ranks 1-3) **[beta]**: the Servant / Student / Enlightenment-Class NHP system is created and installed for your rank (the reroll is a table ruling).
- **Vanguard** (ranks 1-3): +1 Accuracy with CQB weapons within Range 3, ignore cover with them, and Semper Vigilo Overwatch.
- **Walking Armory** (ranks 1-3): Ammo Case ammo types, charge costs, Efficiency refunds.

### Licenses
Gear, frame traits and core powers for the core-book licenses, one file per frame in `scripts/licenses/` (shared pieces live in `scripts/helpers/`). Everything is **[beta]** until play-tested. Our table's licenses (Tortuga 1, Black Witch 1, Goblin 2, Sherman 2, Tokugawa 2, Blackbeard 2) get played first; the rest are built from the book text and untested. Weapons whose tags the Lancer system handles, and trait bonuses it already applies, are left alone. Where a rule needs a judgment call (placing areas, picking cover, "as a reaction" saves) a card or prompt hands it to you. Lancer Automations (4.12.0) ships Custom Paint Job and its own GMS automations, so those aren't repeated here.

#### IPS-N
**IPS-N Blackbeard**
  - Chain Axe (LL1): on a critical hit, the target is Shredded until the end of the current turn.
  - Bristlecrown Flechette Launcher (LL2): deals 3 kinetic instead of 1 to Grappled or Biological targets (a +2 bonus for this attack only).
  - Grapple Cable (frame): after a successful Grapple against a target that isn't adjacent, the Blackbeard is pulled adjacent to it.
  - Omni-harpoon (core): any number of characters within Range 5 and line of sight make a Hull save or take 2d6 kinetic, are knocked Prone, pulled adjacent to you, and Immobilized until the end of their next turn; half damage on a save.
  - Lock/Kill Subsystem (frame): table ruling.
  - Synthetic Muscle Netting (LL1): a card on Ram and Grapple showing the Size you count as against each target.
  - Exposed Reactor (frame) is handled by the Lancer system.

**IPS-N Drake**
- *Frame: traits and core*
  - Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled.
  - Blast Plating: Resistance to damage, burn and heat from Blast, Burst, Line and Cone attacks.
  - Guardian: adjacent allies using the Drake as hard cover is a table ruling (pick it in the attack HUD).
  - Slow is applied by the Lancer system.
  - Fortress Protocol (core): you're Immobilized, have hard cover, are immune to Prone and cancel any forced movement, until you use it again or the scene ends.
- *Gear: LL1-3*
  - Argonaut Shield (LL1): an adjacent ally gains Resistance to all damage until they break adjacency.
  - Assault Cannon (LL1), Leviathan Heavy Assault Cannon (LL3): switching to the Spin-Up profile makes you Slowed; switching back to Standard clears it.
  - Aegis Shield Generator (LL2): three d6 of power.
  - Concussion Missiles (LL2): on a hit, Hull save or Impaired until the end of the target's next turn.
  - Portable Bunker (LL3): cover and Resistance inside the bunker are table rulings; the Lancer system places it.

**IPS-N Lancaster**
- *Frame: traits and core*
  - Insulated: Immunity to burn.
  - Combat Repair (full action): spend 4 Repairs to bring an adjacent destroyed mech back to 1 Structure, 1 Stress and 1 HP.
  - Redundant Systems: adjacent characters spending the Lancaster's Repairs is a table ruling.
  - Supercharger (core): your Latch Drone clamps onto an allied mech within Range 8.
- *Gear: LL1-3*
  - Cable Winch System (LL1): attach to an adjacent character; a hostile that isn't Stunned makes a Hull save.
  - Restock Drone (LL1): when someone activates the drone, an adjacent ally clears 1d6 heat and a condition of their choice, and the drone disintegrates.
  - MULE Harness (LL2): climbing on and riding are table rulings.
  - Whitewash Sealant Spray (LL2): a hostile makes an Agility save or is Slowed and clears all burn; an ally clears all burn and is Slowed; a free space becomes difficult terrain (a card reminds you to mark it).
  - Aceso Stabilizer (LL3): an ally within Range 5 gains Overshield equal to GRIT + 4 and Impaired/Jammed immunity.
  - Cutter MkII Plasma Torch (LL3): 10 AP energy to objects and terrain is a table ruling; Heat is a Lancer tag.

**IPS-N Nelson**
- *Frame: traits and core*
  - Momentum: 1/round, after you Boost, your next melee attack deals +1d6 bonus damage on hit.
  - Skirmisher: after you attack, you're offered a free 1-space move that ignores engagement and provokes no reactions (not while Immobilized or Slowed).
  - Engage Drive (core): Skirmisher moves 4 spaces for the rest of the scene.
- *Gear: LL1-3*
  - Bulwark Mods (LL1): ignore difficult terrain.
  - War Pike (LL1): Knockback and Thrown are Lancer tags.
  - Armor-Lock Plating (LL2): Bracing gives +1 difficulty against you and Prone immunity until the end of your next turn.
  - Thermal Charge (LL2, mod): on a hit with the modded weapon, you're offered to expend a charge for +1d6 explosive.
  - Ramjet (LL3): until the start of your next turn, +2 spaces on Boost and Knockback +2 on melee attacks.
  - Power Knuckles (LL3): on a crit, Hull save or knocked Prone.

**IPS-N Raleigh**
- *Frame: traits and core*
  - Full Metal Jacket: at the end of a turn in which you made no attacks, you're offered to reload all Loading weapons.
  - Shielded Magazines: attacking while Jammed is a table ruling.
  - Thunder God (core): the M35 Mjolnir starts empty and chambers 2 rounds (max 6) at the end of each turn you didn't fire it.
  - The Mjolnir's free shot after a reload is a table ruling.
- *Gear: LL1-3*
  - BB Breach/Blast Charges (LL1): Thermal Grenade (Blast 1 within Range 5, Agility save or 1d6 energy, half on a save) and the Breaching Charge's Detonate (Burst 1, Agility save or 2d6 AP explosive, half on a save).
  - Hand Cannon (LL1), Bolt Thrower (LL2), Kinetic Hammer (LL3): Loading and Reliable are Lancer tags.
  - "Roland" Chamber (LL2): after a reload, your next Loading weapon attack deals +1d6 explosive on hit.
  - UNCLE-Class Comp/Con (LL3, mod): 1/turn, UNCLE attacks with the modded weapon as a free action at +2 difficulty.

**IPS-N Tortuga**
  - Siege Ram (LL1): a Ram that hits deals 2 kinetic damage.
  - HyperDense Armor (LL3): toggle. While on, Resistance to damage from attackers beyond Range 3, you deal half damage beyond Range 3, and you're Slowed.
  - Deck-Sweeper Automatic Shotgun (LL1) needs nothing beyond the Lancer system's tag handling.

**IPS-N Vlad**
- *Frame: traits and core*
  - Dismemberment: Immobilized from this license's own gear (Impaler Nailgun, Webjaw Snare, Charged Stake) also Shreds the target for the same duration while you're in a Vlad.
  - Shrike Armor: a character within Range 3 that attacks you first takes 1 AP kinetic (3 with Tormentor Spines).
  - Tormentor Spines (core): for the rest of the scene, Resistance to all damage from within Range 3, and Shrike Armor deals 3.
- *Gear: LL1-3*
  - Webjaw Snare (LL1): a character ending a move on an armed snare makes a Hull save or takes 1d6 AP kinetic and is Immobilized (and Shredded, Dismemberment) until the snare is destroyed.
  - Impact Lance (LL1): target every character in the Line yourself; you take 1 Heat per target past the first.
  - Caltrop Launcher (LL2): a Burst 1 zone within Range 5, difficult terrain for the scene; mechs take 1d3 AP explosive the first time they enter it in a round or end a turn inside.
  - Impaler Nailgun (LL2): on a hit, Hull save or Immobilized until the end of the target's next turn.
  - Charged Stake (LL3): an adjacent character makes a Hull save or takes 1d6 AP energy and is Immobilized while impaled; at the end of each of their turns they take 1d6 AP energy.
  - Combat Drill (LL3): the extra Overkill dice against Prone, Immobilized or Stunned targets are a table ruling.

#### SSC
**SSC Black Witch**
  - Black ICE (frame-integrated tech): moved here from systems/; see the Black ICE section of TODO.md.
  - Magnetic Cannon (LL1): on a hit, every character hit makes a Hull save or is pulled 1d3+1 spaces toward you (as close as possible).
  - Ferrous Lash (LL1): choose a character within Range 8 and line of sight.

**SSC Death's Head**
- *Frame: traits and core*
  - Neurolink: 1/round you're offered a reroll on a ranged attack roll; the second result stands.
  - Perfected Targeting is applied by the Lancer system.
  - Neural Shunt (core): for the rest of the scene you have Mark for Death (full action) and Cease Focus (protocol).
- *Gear: LL1-3*
  - High-Stress Mag Clamps (LL1): you climb without the Speed penalty (Climber).
  - Tracking Bug (LL1): on a tech hit, you ignore the target's Invisible for the rest of the scene and a card notes they can't Hide and you know their location, HP, Structure and Speed.
  - Core Siphon (LL2): +1 Accuracy on your first attack this turn, +1 difficulty on the rest.
  - Vulture DMR (LL2), Railgun (LL3): Lancer tags.
  - Kinetic Compensator (LL3): a missed ranged attack gives your next ranged attack +1 Accuracy.

**SSC Dusk Wing**
- *Frame: traits and core*
  - Harlequin Cloak: Invisible from the start of your turn until its end.
  - Maneuverability Jets (hover) and Fragile are left to Lancer and the table.
  - Hall of Mirrors (core): for the rest of the scene, each move you start on your turn leaves a hologram marker (a small template) in the space you left.
- *Gear: LL1-3*
  - Neurospike (LL1): Shrike Code makes the target take 2 heat whenever it attacks until the end of its next turn; Mirage makes you or an ally Invisible to the target until the end of its next turn.
  - Veil Rifle (LL1): allies caught in the Line get soft cover until the end of their next turn (don't apply damage to them; a card reminds you).
  - Flicker Field Projector (LL2): after a voluntary move you count as Invisible for the next attack against you.
  - Burst Launcher (LL2): a crit Impairs the target until the end of its next turn.
  - StunCrown (LL3): hostiles within Burst 3 with line of sight to you make an Agility save or are Jammed and a Systems save or are Impaired, until the end of their next turn.
  - OASIS Wall (LL3): you move in straight lines until the start of your next turn; the light barrier is a table ruling (a card describes it).

**SSC Metalmark**
- *Frame: traits and core*
  - Flash Cloak: Invisible while moving; you reappear when the move ends (unless something else made you Invisible).
  - Carapace Adaptation: +2 difficulty instead of +1 for ranged attackers when you're in soft cover is a table ruling (add the extra difficulty in the attack HUD).
  - Tactical Cloak (core): Invisible for the rest of the scene.
- *Gear: LL1-3*
  - Flash Charges (LL1): the Flash Grenade's Blast 3 zone is a table ruling (a card describes it).
  - Reactive Weave (LL1): Bracing makes you Invisible until the end of your next turn and offers a free move of up to your Speed.
  - Rail Rifle (LL2), Shock Knife (LL2): Lancer tags.
  - Active Camouflage (LL3): Invisible until you take damage or the end of your next turn.
  - Shock Wreath (LL3, mod): 1/round on a hit with the modded weapon you're offered to deal 1d6 burn; a target already burning can also only see adjacent spaces until the end of its next turn.

**SSC Monarch**
- *Frame: traits and core*
  - Avenger Silos: 1/round, on a ranged crit you're offered 3 explosive to a different character within Range 15 and line of sight.
  - Seeking Payload: a Launcher attack that consumes Lock On deals damage that can't be reduced.
  - Divine Punishment (core): choose any number of characters within Range 50; each makes an Agility save or takes 1d6+4 explosive (half on a save).
- *Gear: LL1-3*
  - Javelin Rockets (LL1): if the rockets are placed as tokens, a character ending a move on one takes 3 kinetic and the rocket is gone; the rest disappear at the start of your next turn.
  - Sharanga Missiles (LL1), Gandiva Missiles (LL2), Stabilizer Mod (LL2): Lancer tags and mod bonuses.
  - TLALOC-Class NHP (LL3): you're Immobilized until the start of your next turn; a card explains the rerolls (re-make each missed attack once against a new target in range).
  - Pinaka Missiles (LL3): the delayed impact (3d6 at the end of next round, Slowed) is a table ruling.

**SSC Mourning Cloak**
- *Frame: traits and core*
  - Hunter: 1/round, a melee hit deals +1d6 bonus damage if nobody else is adjacent to the target.
  - Biotic Components is applied by the Lancer system.
  - Blinkspace Jump (full action): roll 3d6 and teleport up to that many spaces (line of sight not needed).
  - Stabilize Singularity (core): for the rest of the scene your Boosts and standard moves are teleports (a card reminds you; use the teleport move).
- *Gear: LL1-3*
  - Fold Knife (LL1): on a crit you're offered a 2-space teleport after the attack.
  - Vijaya Rockets (LL1): Lancer tags.
  - Hunter Logic Suite (LL2): Stalk Prey makes the target treat you as Invisible until it next damages you (one target at a time); Terrify Impairs it until the end of its next turn (and a card notes it can't move closer to you).
  - Singularity Motivator (LL2): when you take damage, spend your Reaction to teleport 1d6 spaces.
  - FADE Cloak (LL3): you become intangible (phasing movement, a status icon) for the scene.
  - Variable Sword (LL3): +1d6 bonus damage on a crit.

**SSC Swallowtail**
- *Frame: traits and core*
  - Integrated Cloak: at the end of a turn in which you didn't move, you become Invisible until you move or the start of your next turn.
  - Prophetic Scanners: 1/round, when your Lock On (or Markerlight) lands, the target is also Shredded until the end of its next turn.
  - Prophetic Interjection (core): for the rest of the scene, when an ally in line of sight is hit you're offered the Tactical Simulation reaction: roll 1d6; on 4+ they gain Resistance to that attack's damage and may teleport up to 3 spaces, otherwise they may teleport up to 6.
- *Gear: LL1-3*
  - Lotus Projector (LL1): hostiles within 2 of the drone lose Hidden.
  - Markerlight (LL1): on a tech hit, 2 heat and Lock On, and a card notes they can't benefit from soft cover until the Lock On clears.
  - Retractable Profile (LL2): while on, +1 difficulty on ranged and tech attacks against you and you're Slowed.
  - Oracle LMG-I (LL2): Lancer tags.
  - ATHENA-Class NHP (LL3): Simulacrum places a Blast 3 zone within Range 50 for the scene.
  - LB/OC Cloaking Field (LL3): you're Slowed, and you and allies within Burst 2 become Invisible until the end of your next turn.

#### HORUS
**HORUS Balor**
- *Frame: traits and core*
  - Scouring Swarm: hostiles that start their turn adjacent to you take 2 kinetic (4 during Hive Frenzy).
  - Regeneration: at the end of your turn you regain 1/4 of your max HP (1/2 during Hive Frenzy).
  - Self-Perpetuating: regaining full HP when you rest is a table ruling.
  - Hive Frenzy (core): for the rest of the scene you have soft cover (adjacent allies too: a card reminds them), and you're Shredded.
- *Gear: LL1-3*
  - Hive Drone (LL1): Burst 2 aura; allies get soft cover, hostiles take 1 AP kinetic.
  - Scanner Swarm (LL1): +1 Accuracy on tech attacks against adjacent characters.
  - Swarm Body (LL2): from the end of your turn, a Burst 1 aura around you: hostiles that start their turn in it or enter it make a Systems save or take 3 kinetic, +3 for each turn you've stayed put (max 9).
  - Nanocomposite Adaptation (LL2, mod), Swarm/Hive Nanites (LL3): Lancer tags.
  - Nanobot Whip (LL3): on a crit, the target is pulled next to you (the pull is pre-placed for you to confirm).

**HORUS Goblin**
  - H0R_OS System Upgrade I (LL1): Puppet System (invade): you move the target its full Speed in a direction you choose.
  - Metahook (LL2): link with an ally within Sensors and line of sight.
  - H0R_OS System Upgrade II (LL2), False Idol: pick who the idol protects.
  - Autopod (LL1): Autonomous Assault reaction (1/round) when another character attacks a target within Range 15 of you and consumes Lock On: an automatic hit for 3 kinetic.
  - Reactive Code (frame): when a hostile tech attack hits you, spend your reaction to take one Quick Tech or Invade for free (a one-use free cost, until the end of the turn).
  - Symbiosis (core): attach to a larger, adjacent allied mech.
  - Liturgicode and Fragile are applied by the Lancer system.

**HORUS Gorgon**
- *Frame: traits and core*
  - Metastatic Paralysis: an attack roll against you whose die lands on 1 or 2 misses automatically, and the attacker is Stunned until the end of its next turn.
  - Gaze is applied by the Lancer system. Guardian (adjacent allies use you as hard cover) is a table ruling.
  - Extrude Basilisk (core): for the rest of the scene, a hostile about to attack you or an ally within Range 3 of you makes a Systems save; on a failure it's Stunned until the end of its next turn and the attack is cancelled.
- *Gear: LL1-3*
  - Mimic Mesh (LL1): Activate Mimic Mesh picks an ally within Sensors; until the end of your next turn, each hostile attack or tech attack against them offers Battlefield Awareness (move 3 toward them, free, no reaction cost).
  - Sentinel Drone (LL1): hostiles within 2 of it take 3 kinetic before making an attack.
  - //SCORPION V70.1 (LL2): when you or an adjacent ally is missed by a tech attack, spend your Reaction to make the attacker Impaired and take 2 Heat, or Jammed.
  - Monitor Module (LL2): gain 1d3 Charges and pick an adjacent ally.
  - SCYLLA-Class NHP (LL3): until the start of your next turn, two special reactions: when a hostile attacks you or an ally within Range 3, you're offered a Skirmish against them at half damage.
  - Vorpal Gun (LL3): Snicker-Snack, 1/round: when a hostile within Range 5 and line of sight damages an ally, you're offered an attack against them with the Vorpal Gun.

**HORUS Hydra**
- *Frame: traits and core*
  - System Link, Shepherd Field: the Lancer system already applies the frame's drone and deployable HP and resistance bonuses.
  - OROCHI Drones (core passive): when an OROCHI drone is deployed it gets its aura.
  - Full Deployment (core active): a reminder to deploy all four drones; each one gets its aura as it lands.
- *Gear: LL1-3*
  - PUPPETMASTER (LL1): Electropulse lets you pick characters within Sensors next to a drone or deployable for 2 energy each.
  - Ghoul Nexus (LL1), Ghast Nexus (LL2): Lancer tags; the Ghast drone's deployment is handled by the Lancer system.
  - Tempest Drone (LL2): Burst 1 aura, Hull save or 4 energy and knockback 3.
  - Assassin Drone (LL3): on deployment, a card reminds you to mark the Blast 2 area and that Area Denial is up.
  - Annihilation Nexus (LL3): after you attack with it, a card at the start of your next turn reminds you of the secondary attack.

**HORUS Manticore**
- *Frame: traits and core*
  - Slag Carapace: Resistance to energy and burn, as a constant bonus while the mech is a Manticore.
  - Unstable System, Castigate the Enemies of the Godhead: when the Manticore is destroyed a card reminds you of the reactor meltdown at the end of its next turn (or, in the Castigation State, the burst 2 explosion: Agility save or 8d6 explosive, half on a success).
  - Charged Exoskeleton (core passive): 1/round, when you take heat, you can pick a character within range 3 for 2 AP energy (confirm with nothing picked to skip).
  - Destruction of the Temple of the Enemies of RA (core active): Resistance to heat for the scene and a Charge Die at 1.
- *Gear: LL1-3*
  - Beckoner (LL1): Beckon deals 1d6+2 AP energy to you and swaps you and the target (Size is a table check).
  - Catalyst Pistol (LL1): Lancer tags.
  - Smite (LL2): Smite deals 1d6 AP energy to you, then the target makes a Systems save or is Stunned until the end of their next turn (once per character per scene).
  - Arc Projector (LL2): on a hit, a card lists the characters within range 3 of the first target for the secondary attack and reminds you that each one costs 1 heat.
  - EMP Pulse (LL3): you're Stunned until the end of your next turn; characters within burst 1 without the Biological tag make a Systems save or are Stunned too (once per character per scene).
  - Lightning Generator (LL3): 2 energy to everything adjacent; automatic in the Danger Zone for 4 AP energy and 1 Heat.

**HORUS Minotaur**
- *Frame: traits and core*
  - Invert Cockpit, Internal Metafold, Localized Maze: table rulings (no automation).
  - Metafold Maze (core passive): when your tech attack hits, a card offers to escalate the target: Slowed, then Immobilized if already Slowed, then Stunned if already Immobilized (Stunned once per character per combat).
  - Maze (core active): pick a character within Sensors: Stunned.
- *Gear: LL1-3*
  - Mesmer Charges (LL1): Mesmer Beacon: pick a target within range 5, Systems save or Slowed-style reminder (they can only move toward you until the end of their next turn).
  - Viral Logic Suite (LL1): Logic Bomb: pick characters within burst 2 of the target, Systems save or Slowed (ends when they end a turn not adjacent to anyone: a card reminds them).
  - Aggressive System Sync (LL2): Chains of Prometheus (4 heat on a hit, then 2 heat at the end of each of their turns while more than range 3 from you) and Excommunicate (the first time each round they start their turn next to, or move next to, one of their allies, both take 3 heat).
  - Metafold Carver (LL2): Ophidian Trek teleports the target 1d6+1 toward you (pre-placed, you confirm).
  - Interdiction Field (LL3): toggle. While on, you're Slowed and a burst 3 aura makes hostiles that start their turn in it or first enter it each round make a Systems save or be Slowed until the end of their next turn.
  - Law of Blades (LL3): on a hit, a card names the forced attack or action; the target's player (or the GM) takes it.

**HORUS Pegasus**
- *Frame: traits and core*
  - By the Way, I Know Everything: average damage instead of rolling is a table ruling.
  - Ushabti Omnigun (core passive): Fire Omnigun picks a character within Range 15 for 1 AP kinetic, sent as paracausal damage so nothing reduces it.
  - Unshackle Ushabti (core active): 3 Omnigun shots a round for the rest of the scene.
- *Gear: LL1-3*
  - Hunter Lock (LL1): +3 bonus damage on the first hit each round against the chosen character.
  - Smartgun (LL1): Lancer tags.
  - Eye of HORUS (LL2): until the end of your next turn, characters within Sensors lose Hidden and Invisible against your attacks.
  - Mimic Gun (LL2): at the start of combat (and on Provoke) 3d20 are rolled for its Range cycle; at the start of each of your turns after the first a card gives the current Range and damage (1 + half the Range, kinetic).
  - SISYPHUS-Class NHP (LL3): Bend Probability rolls 2d20 (X and Y) and keeps them until the end of your next turn.
  - Autogun (LL3): a card at the end of your turn reminds you to fire it as a free action.

#### HA
**HA Barbarossa**
- *Frame: traits and core*
  - Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled (Prone is a table ruling).
  - Pressure Plating: Resistance to explosive damage.
  - Slow: applied by the Lancer system.
  - Apocalypse Rail (core): Charge Rail starts an Apocalypse Die at 4.
- *Gear: LL1-3*
  - "Roller" Directed Payload Charges (LL1): reminder cards for the roll path and the bouncing mine.
  - Siege Stabilizers (LL1): while extended, +5 Range on ranged weapons and you're Immobilized (no melee and no attacks within Range 5 are table rulings).
  - Autoloader Drone (LL2): a reminder of the 1/round quick reload next to it.
  - Flak Launcher (LL2): pick a flying character within Range 15: Agility save or it lands, is Slowed until the end of its next turn, and can't fly (a card says so).
  - External Ammo Feed (LL3): a reminder card (1/round reload; the heat is taken by the Lancer system).
  - Siege Cannon (LL3): Lancer profiles.

**HA Genghis**
- *Frame: traits and core*
  - Insulated: Immunity to burn, as a constant bonus while the mech is a Genghis.
  - Emergency Vent: when you take structure damage, all your heat clears.
  - Expose Power Cells (core): the next time you exceed your Heat Cap this scene, all heat clears and a burst 3 cloud of burning matter is vented from you.
- *Gear: LL1-3*
  - Krakatoa Thermobaric Flamethrower (LL1), Plasma Thrower (LL3): Lancer profiles and tags.
  - Explosive Vents (LL1): clearing all heat or taking stress unleashes a Burst 1 for 2 Heat and 2 Burn (1/round).
  - HAVOK Charges (LL2): reminder cards for the napalm line and the mine.
  - Auto-Cooler (LL2): activate; at the start of your next turn you clear all heat if you haven't taken damage, moved or overheated since.
  - AGNI-Class NHP (LL3): AGNI Protocol (1/scene): clears all heat and vents a burst 2 wave: Engineering save or 2 burn and pushed out of the area (pre-placed for you to confirm).

**HA Iskander**
- *Frame: traits and core*
  - Assault Launcher, Mine Deployers, Skeleton Key: table rulings (mine placement and proximity are manual); Deploy Additional Mines gets a reminder card when you plant a mine.
  - Death Cloud (core): hostile characters within range 50 take 3 AP explosive damage when they make any movement other than their standard move (boosts and forced movement count), once per round each.
- *Gear: LL1-3*
  - Grounding Charges (LL1): reminder cards for the gravity grenade and the grounding mine.
  - Stub Cannon (LL1), Gravity Gun (LL2): Lancer tags.
  - Repulser Field (LL2): burst 2: Hull save or knocked 2 spaces away (pre-placed for you to confirm).
  - Clamp Bombs (LL3): Engineering save at a target within Sensors, or the bombs clamp on and explode at the end of their next turn for 1d6+3 AP explosive (half to adjacent characters, a card).
  - Tesseract (LL3): reminder cards for the zero-g area and the floating target.

**HA Napoleon**
- *Frame: traits and core*
  - Heavy Shielding, Flash Aegis: table rulings (half damage on a save becomes 1; Brace reduces damage to 1 instead of Resistance).
  - Trueblack Aegis (core): Activate Aegis for the rest of the scene: every HP loss is reduced to 1 (damage that ignores reduction is a table ruling: confirm the change when it applies), and a card lists the lost actions and systems and that tech effects on you end.
- *Gear: LL1-3*
  - Stasis Bolt (LL1): charging it is tracked; a card reminds you of the Interdiction Point reaction (contested ranged roll, 1/round).
  - Stasis Generator (LL1): pick a character within range 5.
  - Stasis Barrier (LL2): a reminder card (soft cover; attacks consumed on a 1d6 of 4+).
  - Phase-Ready Mod (LL2): Lancer tags and a table ruling.
  - Blinkshield (LL3): a reminder card (burst 4, nothing crosses; 4 heat is taken by the Lancer system).
  - Displacer (LL3): Lancer tags.

**HA Saladin**
- *Frame: traits and core*
  - Reinforced Frame: Immunity to Shredded, as a constant bonus while the mech is a Saladin.
  - Guardian (hard cover for adjacent allies) and Warp Shield (+1 difficulty before an attack roll, 1/round): table rulings (add the difficulty in the attack HUD).
  - Tachyon Shield (core): pick an ally within Sensors; a card reminds you of the Defensive Pulse reaction (1/round: the target gains Resistance to all damage from the attack, and a miss can be redirected).
- *Gear: LL1-3*
  - ENCLAVE-Pattern Support Shield (LL1): you're Immobilized until the end of your next turn; a card gives the +1 difficulty dome and Blinkfield Intervention (2 heat, Resistance to all damage from one attack).
  - Shatterhead Colony Missiles (LL1): Lancer tags.
  - Flash Anchor (LL2): Flash Lock. When you or an allied character in Sensors would be pushed, pulled, knocked back or knocked Prone, spend your Reaction and take 2 Heat to cancel it; the target is immune to Prone until their next turn starts.
  - Hardlight Defense System (LL2): toggle. While up you're Immobilized, and a burst 3 aura deals 2 burn to characters that first enter it each round or start their turn in it.
  - NOAH-Class NHP (LL3): Diluvian Ark: you're Slowed until the end of your next turn; a card gives the rest.
  - Paracausal Mod (LL3): the modded weapon's damage can't be reduced.

**HA Sherman**
  - ASURA-Class NHP (LL3): moved here from systems/ with its ids and flags unchanged.
  - Redundant Systems Upgrade (LL2): the activation (which spends the charge and the quick action) opens Stabilize.
  - ZF4 SOLIDCORE (frame integrated weapon): each Stabilize adds a Charge (2 during COREBURN), up to 4, by stepping the weapon's profile (1 to 4 Charges); after each attack it resets to 1 Charge; a full repair resets it too.
  - COREBURN Protocol (core): the ZF4 gains 3 Charges (max 4), Stabilize gives 2 Charges for the rest of the scene, and deployables hit by the ZF4 take 10 AP energy per Charge (terrain and objects are a table ruling; a card reminds you).
  - Mathur Stop (frame): when you clear all heat, you're offered heat equal to half your Heat Cap.
  - Vent Heat (frame): Stabilizing or overheating gives you soft cover until the start of your next turn.
  - Reactor Stabilizer (LL1): offers a reroll on overheating checks; the second result stands.
  - Superior Reactor (frame) and the SOL/ANDROMEDA lasers are handled by the Lancer system.

**HA Tokugawa**
  - Plasma Gauntlet (LL3): moved here from systems/ with its ids and flags unchanged.
  - Annihilator (LL1): on a hit, a secondary attack (1d3+2 AP energy) against every other character within Burst 1 of each target.
  - Limit Break (frame): while Exposed, ranged weapons +5 Range, melee weapons +1 Threat, kinetic and explosive become energy, and attacks deal +3 energy bonus damage (+3 burn instead in the Danger Zone, per Plasma Sheath).
  - Plasma Sheath (frame): in the Danger Zone, an attack with a weapon that deals energy turns all of the attack's bonus damage into burn (other effects' bonuses too, e.g.
  - Overclock (core passive): Exposed until the end of your next turn.
  - Radiance Protocol (core active): for the rest of the scene, energy weapons +5 Range (ranged) or +2 Threat (melee).
  - External Batteries (LL1): weapons that deal Energy gain +5 Range (ranged) or +1 Threat (melee); destroyed on structure damage with 1d6 AP explosive damage that can't be reduced.
  - Deep Well Heat Sink (LL2): start your turn in the Danger Zone, gain Resistance to heat until end of turn.
  - Torch's tags are handled by the Lancer system.

### GMS frames
General-issue frames from GMS need no license, so they live in `scripts/gms/`, not `scripts/licenses/`. All **[beta]** until play-tested.

**Chomolungma** (Operation Solstice Rain):
- **Data Siphon** (frame trait): every tech attack against hostiles offers to Scan all of them at once, so Wide-Area Code Pulse scans the whole group.
- **Wide-Area Code Pulse** (core power): activating it arms your next tech attack; hostiles it misses are Impaired until the end of their next turn. Pick the targets in the tech attack HUD.

## License
GPL-3.0. See [LICENSE](LICENSE).
