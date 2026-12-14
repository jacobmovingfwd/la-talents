# Lancer Talent Automations (`la-talents`)

**Current Version: 1.14.0**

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

### Systems
Mech system automations, built the same way as the talents. All are **[beta]** until play-tested. Lancer Automations (4.12.0) ships Custom Paint Job and its own GMS automations (Stable Structure, Type-3 Projected Shield, Type-I Flight System and others), so these fill the gaps; systems that are plain actions or deployables are left to the Lancer system and Lancer Automations' deployable handling.

- **Scanner Swarm**: +1 Accuracy on tech attacks against adjacent characters.
- **Bulwark Mods**: ignore difficult terrain.
- **Armor-Lock Plating**: Bracing gives +1 difficulty against you and Prone immunity until the end of your next turn (the rest of its benefits are table rulings).
- **Roland Chamber**: after a reload, your next Loading weapon attack deals +1d6 explosive (the Hull save for Prone is a table ruling).
- **Black ICE Module**: tech attacks against you or adjacent allies get a "Black ICE +1" difficulty buff. Each tech attack against one of them, hit or miss, steps it to +2, then +3, then back to +1 (and it resets when combat ends). Allies hold the buff only while adjacent.
- **Hive Drone, Tempest Drone, Sentinel Drone, Lotus Projector** [beta]: hang an aura on the deployed drone (cover and 1 AP kinetic; Hull save, 4 energy and knockback 3; 3 kinetic before attacks; reveals Hidden). Requires Templatemacro.
- **Caltrop Launcher** [beta]: places a Burst 1 difficult-terrain zone that deals 1d3 AP explosive to mechs on first entry per round or turn end.
- **Flicker Field Projector**: after a voluntary move you gain Invisible, which ends once the next attack against you resolves (hit or miss). One instance at a time.
- **Flash Anchor**: Flash Lock reaction cancels a push, pull, knockback or Prone on you or an ally in Sensors (2 Heat, Prone immunity until their next turn).
- **Singularity Motivator**: Exposed Singularity reaction, a teleport of up to 1d6 spaces when your mech takes damage.
- **//SCORPION V70.1**: when a tech attack misses you or an adjacent ally, a reaction to Impair and heat the attacker, or Jam them (the save trigger is not automated).
- **Mimic Mesh**: pick an ally; until the end of your next turn, Battlefield Awareness is offered when a hostile acts against them.
- **Active Camouflage**: Invisible until you take damage or the end of your next turn.
- **Core Siphon**: +1 Accuracy on your first attack this turn, then +1 difficulty on every other attack until turn end.
- **Hunter Lock**: choose a character; your first successful attack against them each round deals +3 bonus damage.
- **Ramjet**: +2 Boost and Knockback 2 on melee attacks until the start of your next turn (the straight-line rule is a table ruling).
- **Retractable Profile**: toggle; +1 difficulty on ranged and tech attacks against you and Slowed while on.
- **Siege Stabilizers**: toggle; +5 Range on ranged weapons and Immobilized while extended.
- **Auto-Cooler**: clears all heat at the start of your next turn if you haven't taken damage, moved or overheated.
- **Lightning Generator**: 2 energy to everything adjacent on activation, and an automatic 4 AP energy burst at the start of a turn in the Danger Zone.
- **Plasma Gauntlet**: Danger Zone only; Agility save or 4d6 energy and Prone (half on a save), then you're Stunned (the Heat back to you is a table ruling).
- **Aceso Stabilizer**: an ally within Range 5 gains Overshield equal to GRIT + 4 and Impaired/Jammed immunity.
- **ASURA-Class NHP**: offers two extra quick actions or one extra full action.
- **Kinetic Compensator**: a missed ranged attack gives your next ranged attack +1 Accuracy.
- **Explosive Vents**: clearing all heat or taking stress unleashes Burst 1 for 2 Heat and 2 Burn (1/round).
- **Reactive Weave**: Bracing makes you Invisible until the end of your next turn and offers a free move of up to your Speed.



### Licenses
Gear, frame traits and core powers from the licenses our table holds (Tortuga 1, Black Witch 1, Goblin 2, Sherman 2, Tokugawa 2, Blackbeard 2), in `scripts/licenses/`. All **[beta]** until play-tested. Plain weapons whose tags the Lancer system already handles (Deck-Sweeper, Nanocarbon Sword, SOL and ANDROMEDA lasers, Torch) and trait bonuses the Lancer system applies (Liturgicode, Fragile, Superior Reactor, Exposed Reactor) are left alone.

- **Siege Ram** (Tortuga): a Ram that hits deals 2 kinetic damage (the 10 AP against objects and terrain is a table ruling).
- **HyperDense Armor** (Tortuga LL3): toggle; Resistance and half damage dealt beyond Range 3, Slowed while on. Built before the table reached LL3; kept here with the rest of Tortuga.
- **Ferrous Lash** (Black Witch): pick a character in Range 8; allies are pulled up to 5 spaces, hostiles make an Agility save or are pulled 5 in a direction you choose, with a one-click Prone prompt if they hit an obstruction or mech.
- **Synthetic Muscle Netting** (Blackbeard): a card on Ram and Grapple showing the Size you count as against each target (it changes no rolls; doubled lifting and dragging is narrative).
- **Deep Well Heat Sink** (Tokugawa): Resistance to heat for the turn when you start it in the Danger Zone.
- **External Batteries** (Tokugawa): +5 Range on ranged Energy weapons, +1 Threat on melee Energy weapons; destroyed on structure damage with 1d6 AP explosive damage that can't be reduced.
- **Reactor Stabilizer** (Sherman): offers a reroll on overheating checks; the second result stands.
- **Magnetic Cannon** (Black Witch): characters hit make a Hull save or are pulled 1d3+1 spaces toward you; the pull is pre-placed and you confirm or adjust it.
- **Chain Axe** (Blackbeard): a crit leaves the target Shredded until the end of the turn.
- **Bristlecrown Flechette Launcher** (Blackbeard): 3 kinetic instead of 1 against Grappled or Biological targets.
- **Grapple Cable** (Blackbeard frame): after a Grapple hits a target that isn't adjacent, you're pulled adjacent; if you can't get there, the grapple breaks. Grappling at Range 5 is on you (the attack HUD may warn about range).
- **Omni-harpoon** (Blackbeard core): any number of characters within Range 5 make a Hull save or take 2d6 kinetic, are knocked Prone, pulled adjacent and Immobilized until the end of their next turn; half damage on a save.
- **Lock/Kill Subsystem** (Blackbeard frame): table ruling. Lancer Automations blocks Boost while grappling; ignore that for the Blackbeard.
- **H0R_OS System Upgrade I** (Goblin): Puppet System moves the target its full Speed along a path you choose (the target's owner confirms if it isn't yours); Eject Power Cores Jams the target until the end of its next turn and deals 2 energy to characters next to it, once per scene per character.
- **Metahook** (Goblin): link with an ally; heat and conditions either of you takes are copied to the other until they leave your Sensors or line of sight.
- **H0R_OS System Upgrade II** (Goblin): False Idol asks who it copies; a hostile that can see it makes a Systems save before attacking that character, and on a failure the attack is cancelled and they stay fooled until the end of their next turn.
- **Autopod** (Goblin): Autonomous Assault reaction, an automatic 3 kinetic hit when another character's attack within Range 15 consumes Lock On.
- **Reactive Code** (Goblin frame): when a hostile tech attack hits you, spend your reaction to get one Quick Tech or Invade at the Free cost.
- **Symbiosis** (Goblin core): attach to a larger adjacent ally; you move with them, have hard cover, and take their heat and conditions. Detach is a quick action; Stunned or the end of the scene also ends it.
- **Redundant Systems Upgrade** (Sherman): activating it opens Stabilize.
- **ZF4 SOLIDCORE** (Sherman frame weapon): Stabilize adds a Charge (switches the profile), an attack resets it to 1 Charge, and so does a full repair.
- **COREBURN Protocol** (Sherman core): +3 Charges (max 4), Stabilize gives 2 Charges for the scene, and deployables the ZF4 hits take 10 AP energy per Charge.
- **Mathur Stop** (Sherman frame): after you clear all heat, you're offered heat equal to half your Heat Cap.
- **Vent Heat** (Sherman frame): Stabilizing or overheating gives you soft cover until the start of your next turn.
- **Annihilator** (Tokugawa): a hit makes secondary attacks (1d3+2 AP energy) against everyone else within Burst 1 of the target.
- **Limit Break** (Tokugawa frame): while Exposed, +5 Range on ranged weapons, +1 Threat on melee, kinetic and explosive become energy, and +3 energy bonus damage.
- **Plasma Sheath** (Tokugawa frame): in the Danger Zone, bonus damage on energy weapon attacks becomes burn.
- **Overclock** (Tokugawa core passive): Exposed until the end of your next turn.
- **Radiance Protocol** (Tokugawa core): energy weapons gain +5 Range or +2 Threat for the scene; stacks with Limit Break.

### GMS frames
General-issue frames from GMS need no license, so they live in `scripts/gms/`, not `scripts/licenses/`. All **[beta]** until play-tested.

**Chomolungma** (Operation Solstice Rain):
- **Data Siphon** (frame trait): every tech attack against hostiles offers to Scan all of them at once, so Wide-Area Code Pulse scans the whole group.
- **Wide-Area Code Pulse** (core power): activating it arms your next tech attack; hostiles it misses are Impaired until the end of their next turn. Pick the targets in the tech attack HUD.

## License
GPL-3.0. See [LICENSE](LICENSE).
