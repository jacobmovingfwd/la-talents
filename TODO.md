# TODO: system automations

Review of all 124 systems in the core-book data (`lancer-data/lib/systems.json`). The built ones are listed in the README (all **[beta]**) and have test steps in section 0.
Everything below is open. Groups are ordered by how well Lancer Automations (LA) can support them.

## 0. Live-session test plan for the built systems

### Setup (do once)
- Foundry loads `la-talents` through the symlink to the repo; reload (F5) after any change.
- Turn on **Debug: Automation System** in the Lancer Automations settings and keep the browser console (F12) open.
- Use a test mech with the system installed in its loadout (not destroyed or disabled). Test in combat, as the GM, and once as a player-owned mech.
- If a system does nothing: search the console for the system's name. No `candidate:` line = its trigger never fired. A `skip:` line says why. Report the lines.
- Look for `la-talents | System ... registration failed` right after the reload; each group registers on its own.
- When a system passes, remove its [beta] tag in the README.

Gear below used to live in `scripts/systems/`; it now sits inside its license file with the same ids and flags (Black ICE: Black Witch; ASURA: Sherman; Plasma Gauntlet: Tokugawa; drones: Hive/Balor, Tempest/Hydra, Sentinel/Gorgon, Lotus/Swallowtail; and so on).

### Passive bonuses (check the mech, no activation)
- [ ] **Scanner Swarm**: tech attack on an adjacent target shows +1 Accuracy in the HUD; on a target 2+ spaces away it does not.
- [ ] **Bulwark Mods**: move through difficult terrain with no extra cost.

### Triggered effects
- [ ] **Kinetic Compensator**: miss with a ranged attack; the next ranged attack shows +1 Accuracy and uses it up.
- [ ] **Explosive Vents**: clear all heat or take stress; adjacent characters take 2 Heat and 2 Burn and you take 2 Heat. A second trigger the same round does nothing.
- [ ] **Reactive Weave**: Brace; you are Invisible until the end of your next turn and offered a free move up to your Speed.
- [ ] **Armor-Lock Plating**: Brace; attacks against you show +1 difficulty and Prone is cancelled until the end of your next turn.
- [ ] **Roland Chamber**: Reload; the next Loading weapon attack shows +1d6 explosive.
- [ ] **Flicker Field Projector**: move voluntarily; you gain Invisible. The next attack against you, hit or miss, removes it. A free or involuntary move should not trigger it (check).

### Reactions
- [ ] **Flash Anchor**: push, pull, knock back or knock Prone you or an ally within Sensors; a prompt offers to cancel it for a Reaction and 2 Heat. The target has Prone immunity until their next turn. Check `sensor_range` is the right field.
- [ ] **Singularity Motivator**: take damage; a prompt offers to teleport 1d6 spaces for your Reaction. Check the teleport happens and the card prints with the right target.
- [ ] **//SCORPION V70.1**: a tech attack misses you or an adjacent ally; you can spend your Reaction to make the attacker Impaired and take 2 Heat, or Jammed. (The "passes a save" trigger is not built.)
- [ ] **Mimic Mesh**: activate it and pick an ally within Sensors. A hostile attack or tech attack against that ally offers a free move of 3 toward them, with no Reaction cost. It ends after your next turn.

### Timed protocols
- [ ] **Active Camouflage**: activate; you are Invisible until you take damage or your next turn ends.
- [ ] **Core Siphon**: activate; your first attack this turn shows +1 Accuracy and later attacks show +1 difficulty.
- [ ] **Hunter Lock**: choose a target; your first hit on them each round adds +3 bonus damage, later hits that round do not. Choose another target and the first one stops. It clears when combat ends.
- [ ] **Ramjet**: activate; Boost gains +2 spaces and melee attacks gain Knockback 2 until your next turn. Check the Knockback applies to Ram and Grapple too.

### Toggles and one-offs
- [ ] **Retractable Profile**: turn on; ranged and tech attacks against you show +1 difficulty and you are Slowed. Using it again or Deactivate turns it off cleanly. Repeat several times.
- [ ] **Siege Stabilizers**: extend; ranged weapons gain +5 Range and you are Immobilized. Retract removes only its own effects.
- [ ] **Auto-Cooler**: activate; at the start of your next turn heat clears only if you took no damage, did not move and did not overheat.
- [ ] **Lightning Generator**: activate; adjacent characters take 2 energy. Start a turn in the Danger Zone; it fires on its own for 4 AP energy and 1 Heat.
- [ ] **Plasma Gauntlet**: only in the Danger Zone; target makes an Agility save or takes 4d6 energy and Prone (half and no Prone on a save); you are Stunned until the start of your next turn.
- [ ] **Aceso Stabilizer**: pick an ally within Range 5; their Overshield becomes GRIT + 4 (at least what they had) and they gain Impaired/Jammed immunity. Check GRIT is read correctly on a real mech.
- [ ] **ASURA-Class NHP**: activate; choose two extra quick actions or one extra full action; the action counters update.

### Black ICE Module
- [ ] A tech attack against you or an adjacent ally shows "Black ICE +1". After each tech attack (hit or miss) it steps +2, then +3, then back to +1. It resets when combat ends. An ally who moves out of adjacency loses the buff and gets it back on returning. (GM-side sync, so test with the GM logged in.)

### Drones and area effects
- [ ] **Hive Drone**: deploy; allies within 2 spaces gain soft cover (check the `cover_soft` effect exists); hostiles take 1 AP kinetic on first entry per round or at the start of their turn.
- [ ] **Tempest Drone**: deploy; a hostile that starts its turn adjacent, or first moves adjacent in a round, makes a Hull save or takes 4 energy and is knocked back 3. Check there is no double trigger.
- [ ] **Sentinel Drone**: deploy; a hostile within 2 spaces takes 3 kinetic before it attacks.
- [ ] **Lotus Projector**: deploy; hostiles within 2 spaces lose Hidden (check the `hidden` effect name). Ignoring Invisible is not automated.
- [ ] **Caltrop Launcher**: activate and place a Burst 1 zone within Range 5; it is difficult terrain, and mechs take 1d3 AP explosive on first entry per round or at turn end. The zone disappears when the encounter ends.
- [ ] For all drones: confirm the deploy action fires the deploy trigger and damage cards name the right source.

### First-built licenses and moved gear (tests written by hand)
- [ ] **Ferrous Lash**: pull an ally up to 5 in any direction; a hostile makes an Agility save or is pulled 5 where you choose, then you're asked whether it hit an obstruction (Prone).
- [ ] **Synthetic Muscle Netting**: Ram or Grapple shows a card with the Size you count as against each target. Check the action names read "Ram" and "Grapple".
- [ ] **Deep Well Heat Sink**: start a turn in the Danger Zone; you get heat Resistance until the end of the turn. Starting a turn outside the Danger Zone gives nothing.
- [ ] **External Batteries**: Energy ranged weapon shows Range +5, Energy melee shows Threat +1, other weapons unchanged. Then take structure damage: the system is destroyed and a 1d6 AP explosive damage card appears.
- [ ] **Reactor Stabilizer**: fail an overheating (stress) roll; you are offered a reroll and the second result stands.
- [ ] **Siege Ram**: Ram that hits adds 2 kinetic damage. Check the action name reads "Ram".
- [ ] **HyperDense Armor**: turn on; attackers beyond Range 3 deal reduced damage to you, you deal half beyond Range 3, and you are Slowed. Check Heat and Burn are covered.
- [ ] **Magnetic Cannon**: hit two characters in the line; each makes a Hull save, and failures get a pull pre-placed toward you (1d3+1, one roll). Check the pull stops next to you or at an obstruction.
- [ ] **Chain Axe**: crit; the target is Shredded and it clears at the end of that turn.
- [ ] **Bristlecrown**: attack a Grappled target and a normal one in the burst; the damage HUD shows +2 kinetic only on the Grappled one. Check the bonus is gone after the attack.
- [ ] **Grapple Cable**: Grapple a target 4 spaces away; on a hit the grapple starts and you're pulled adjacent without the grapple ending. Block every adjacent space and check the grapple breaks.
- [ ] **Omni-harpoon**: pick three targets; failures take 2d6 kinetic, go Prone, are pulled adjacent and Immobilized until the end of their next turn; saves take half. Check the core power is spent and the activation's action name.
- [ ] **Puppet System**: Invade with it on a GM-owned NPC as a player; plan the path, the GM gets a confirm card, and the move provokes Overwatch.
- [ ] **Eject Power Cores**: the target is Jammed until the end of its next turn, adjacent characters take 2 energy; a second use on the same target that scene does nothing. Combat end resets it.
- [ ] **Metahook**: link an ally; give the Goblin 2 heat and Lock On, the ally gets the same, and vice versa, with no loop. Move the ally out of Sensors; the next event breaks the link.
- [ ] **False Idol**: deploy it, pick an ally; a hostile who can see the idol tries to attack the ally and is asked for a Systems save; failure cancels the attack and they stay fooled until the end of their next turn. Check the deployable's token name contains "False Idol".
- [ ] **Autopod**: an ally attacks a Locked On target within 15 and consumes it; you're offered Autonomous Assault, it deals 3 kinetic, spends your reaction, and only once per round.
- [ ] **Reactive Code**: a hostile tech attack hits the Goblin; accept, and your next Quick Tech or Invade offers a Free cost. Check which action names Lancer Automations uses.
- [ ] **Symbiosis**: attach to a larger ally; you move onto its space, follow its moves, get hard cover, and take its heat and conditions. Detach (Goblin frame action), Stunned on either, and combat end all detach you next to the host. Check how the Goblin's moves are counted when it follows.
- [ ] **Redundant Systems Upgrade**: activate; a charge is spent and the Stabilize card opens without spending a full action.
- [ ] **ZF4 SOLIDCORE**: Stabilize steps the profile 1 → 2 Charges; attacking resets it to 1; a full repair resets it too.
- [ ] **COREBURN**: +3 Charges (max 4); Stabilize now adds 2; a deployable hit by the ZF4 takes 10 AP energy per Charge; it ends with the combat.
- [ ] **Mathur Stop**: Stabilize to clear all heat; you're offered half your Heat Cap and land in the Danger Zone.
- [ ] **Vent Heat**: Stabilize, then overheat; each time attacks against you show soft cover until the start of your next turn.
- [ ] **Annihilator**: hit a target with two characters next to it; a secondary attack card targets both for 1d3+2 AP energy and the Annihilator's heat isn't charged again.
- [ ] **Limit Break**: Overclock (Exposed); ranged weapons show +5 Range, melee +1 Threat, kinetic damage shows as energy, +3 energy bonus. In the Danger Zone the +3 is burn instead.
- [ ] **Plasma Sheath**: in the Danger Zone, a bonus damage row on an energy attack becomes burn. Check bonuses from other sources too.
- [ ] **Radiance Protocol**: energy weapons +5 Range / +2 Threat for the encounter; with Exposed, +10 / +3.

### New licenses: test each line
Each license file's header lists what it does; check every bullet in a live encounter (GM first, then a player-owned mech). Remove [beta] from a license once all its lines pass.

#### IPS-N
**IPS-N Blackbeard** (`scripts/licenses/blackbeard.js`)
- [ ] Chain Axe (LL1): on a critical hit, the target is Shredded until the end of the current turn.
- [ ] Bristlecrown Flechette Launcher (LL2): deals 3 kinetic instead of 1 to Grappled or Biological targets (a +2 bonus for this attack only). It also ignores the ranged penalty from Engaged: a +1 Accuracy constant bonus on its attacks while you're Engaged cancels the Difficulty the Lancer system adds (skipped if Combined Arms' CQB-Trained already cancels it, so the two don't stack).
- [ ] Grapple Cable (frame): after a successful Grapple against a target that isn't adjacent, the Blackbeard is pulled adjacent to it. If there's no room, the grapple breaks. (Grappling at Range 5 instead of Threat 1 is on you: the attack HUD may warn about range.)
- [ ] Omni-harpoon (core): any number of characters within Range 5 and line of sight make a Hull save or take 2d6 kinetic, are knocked Prone, pulled adjacent to you, and Immobilized until the end of their next turn; half damage on a save.
- [ ] Lock/Kill Subsystem (frame): table ruling. Lancer Automations blocks Boost while grappling; ignore it for the Blackbeard.
- [ ] Synthetic Muscle Netting (LL1): a card on Ram and Grapple showing the Size you count as against each target.
- [ ] Exposed Reactor (frame) is handled by the Lancer system.

**IPS-N Drake** (`scripts/licenses/drake.js`)
- [ ] Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled. (Prone from a smaller character is a table ruling: the status doesn't say who caused it.)
- [ ] Blast Plating: Resistance to damage, burn and heat from Blast, Burst, Line and Cone attacks.
- [ ] Guardian: adjacent allies using the Drake as hard cover is a table ruling (pick it in the attack HUD).
- [ ] Slow is applied by the Lancer system.
- [ ] Fortress Protocol (core): you're Immobilized, have hard cover, are immune to Prone and cancel any forced movement, until you use it again or the scene ends. A card reminds you to draw the two cover sections, that Bracing lets you take a full action next turn, and that characters in your cover gain the same protections (table rulings).
- [ ] Argonaut Shield (LL1): an adjacent ally gains Resistance to all damage until they break adjacency. When they take damage you're offered half of it (before Armor and Resistance), by type.
- [ ] Assault Cannon (LL1), Leviathan Heavy Assault Cannon (LL3): switching to the Spin-Up profile makes you Slowed; switching back to Standard clears it. The profiles carry their own damage and Reliable.
- [ ] Aegis Shield Generator (LL2): three d6 of power. When a character within Burst 1 of the generator loses HP, you're offered a die to reduce the damage by the roll; the generator powers down after the third.
- [ ] Concussion Missiles (LL2): on a hit, Hull save or Impaired until the end of the target's next turn. Knockback is a Lancer tag.
- [ ] Portable Bunker (LL3): cover and Resistance inside the bunker are table rulings; the Lancer system places it.

**IPS-N Lancaster** (`scripts/licenses/lancaster.js`)
- [ ] Insulated: Immunity to burn.
- [ ] Combat Repair (full action): spend 4 Repairs to bring an adjacent destroyed mech back to 1 Structure, 1 Stress and 1 HP. You must own the mech (the GM applies it otherwise; a card says what to set).
- [ ] Redundant Systems: adjacent characters spending the Lancaster's Repairs is a table ruling.
- [ ] Supercharger (core): your Latch Drone clamps onto an allied mech within Range 8. For the rest of the scene they get +1 Accuracy and Immunity to Impaired, Jammed, Slowed, Shredded and Immobilized, and you take 1 Heat at the start of each of your turns. Either of you becoming Stunned ends it. (The "from characters other than itself" nuance is a table ruling.)
- [ ] Cable Winch System (LL1): attach to an adjacent character; a hostile that isn't Stunned makes a Hull save. The 5-space tether, towing and climbing are table rulings (a card reminds you).
- [ ] Restock Drone (LL1): when someone activates the drone, an adjacent ally clears 1d6 heat and a condition of their choice, and the drone disintegrates. Reloading a Loading weapon is left to the player.
- [ ] MULE Harness (LL2): climbing on and riding are table rulings.
- [ ] Whitewash Sealant Spray (LL2): a hostile makes an Agility save or is Slowed and clears all burn; an ally clears all burn and is Slowed; a free space becomes difficult terrain (a card reminds you to mark it).
- [ ] Aceso Stabilizer (LL3): an ally within Range 5 gains Overshield equal to GRIT + 4 and Impaired/Jammed immunity. (Moved from systems/; its bonus id is unchanged.)
- [ ] Cutter MkII Plasma Torch (LL3): 10 AP energy to objects and terrain is a table ruling; Heat is a Lancer tag.

**IPS-N Nelson** (`scripts/licenses/nelson.js`)
- [ ] Momentum: 1/round, after you Boost, your next melee attack deals +1d6 bonus damage on hit.
- [ ] Skirmisher: after you attack, you're offered a free 1-space move that ignores engagement and provokes no reactions (not while Immobilized or Slowed). 4 spaces while Engage Drive is on.
- [ ] Engage Drive (core): Skirmisher moves 4 spaces for the rest of the scene.
- [ ] Bulwark Mods (LL1): ignore difficult terrain.
- [ ] War Pike (LL1): Knockback and Thrown are Lancer tags.
- [ ] Armor-Lock Plating (LL2): Bracing gives +1 difficulty against you and Prone immunity until the end of your next turn.
- [ ] Thermal Charge (LL2, mod): on a hit with the modded weapon, you're offered to expend a charge for +1d6 explosive.
- [ ] Ramjet (LL3): until the start of your next turn, +2 spaces on Boost and Knockback +2 on melee attacks. The straight-line movement restriction is a table ruling.
- [ ] Power Knuckles (LL3): on a crit, Hull save or knocked Prone.

**IPS-N Raleigh** (`scripts/licenses/raleigh.js`)
- [ ] Full Metal Jacket: at the end of a turn in which you made no attacks, you're offered to reload all Loading weapons. (Forced saves aren't tracked: decline if you forced one.)
- [ ] Shielded Magazines: attacking while Jammed is a table ruling.
- [ ] Thunder God (core): the M35 Mjolnir starts empty and chambers 2 rounds (max 6) at the end of each turn you didn't fire it. Firing it deals 4 kinetic per round; 4 or more rounds make it AP and Shred targets it hits until the end of their next turn. The chambers empty when you fire, and at the end of the scene.
- [ ] The Mjolnir's free shot after a reload is a table ruling.
- [ ] BB Breach/Blast Charges (LL1): Thermal Grenade (Blast 1 within Range 5, Agility save or 1d6 energy, half on a save) and the Breaching Charge's Detonate (Burst 1, Agility save or 2d6 AP explosive, half on a save). The 10 and 30 AP against objects and terrain are table rulings.
- [ ] Hand Cannon (LL1), Bolt Thrower (LL2), Kinetic Hammer (LL3): Loading and Reliable are Lancer tags.
- [ ] "Roland" Chamber (LL2): after a reload, your next Loading weapon attack deals +1d6 explosive on hit. (Moved from systems/; the Prone save is a table ruling.)
- [ ] UNCLE-Class Comp/Con (LL3, mod): 1/turn, UNCLE attacks with the modded weapon as a free action at +2 difficulty. Not reusing a weapon already fired this turn is a table ruling.

**IPS-N Tortuga** (`scripts/licenses/tortuga.js`)
- [ ] Siege Ram (LL1): a Ram that hits deals 2 kinetic damage. (The 10 AP against objects and terrain is a table ruling.)
- [ ] HyperDense Armor (LL3): toggle. While on, Resistance to damage from attackers beyond Range 3, you deal half damage beyond Range 3, and you're Slowed. Using the system again, or Deactivate, turns it off.
- [ ] Deck-Sweeper Automatic Shotgun (LL1) needs nothing beyond the Lancer system's tag handling.

**IPS-N Vlad** (`scripts/licenses/vlad.js`)
- [ ] Dismemberment: Immobilized from this license's own gear (Impaler Nailgun, Webjaw Snare, Charged Stake) also Shreds the target for the same duration while you're in a Vlad. Immobilize from other sources is a table ruling.
- [ ] Shrike Armor: a character within Range 3 that attacks you first takes 1 AP kinetic (3 with Tormentor Spines).
- [ ] Tormentor Spines (core): for the rest of the scene, Resistance to all damage from within Range 3, and Shrike Armor deals 3.
- [ ] Webjaw Snare (LL1): a character ending a move on an armed snare makes a Hull save or takes 1d6 AP kinetic and is Immobilized (and Shredded, Dismemberment) until the snare is destroyed. A snare triggers once. Passing over it mid-move is a table ruling.
- [ ] Impact Lance (LL1): target every character in the Line yourself; you take 1 Heat per target past the first.
- [ ] Caltrop Launcher (LL2): a Burst 1 zone within Range 5, difficult terrain for the scene; mechs take 1d3 AP explosive the first time they enter it in a round or end a turn inside. (Moved from systems/.)
- [ ] Impaler Nailgun (LL2): on a hit, Hull save or Immobilized until the end of the target's next turn.
- [ ] Charged Stake (LL3): an adjacent character makes a Hull save or takes 1d6 AP energy and is Immobilized while impaled; at the end of each of their turns they take 1d6 AP energy. At the start of their turn they're offered a full action Hull save to pull it out. One target at a time.
- [ ] Combat Drill (LL3): the extra Overkill dice against Prone, Immobilized or Stunned targets are a table ruling.

#### SSC
**SSC Black Witch** (`scripts/licenses/black-witch.js`)
- [ ] Black ICE (frame-integrated tech): moved here from systems/; see the Black ICE section of TODO.md.
- [ ] Magnetic Cannon (LL1): on a hit, every character hit makes a Hull save or is pulled 1d3+1 spaces toward you (as close as possible). One 1d3+1 roll for the whole attack.
- [ ] Ferrous Lash (LL1): choose a character within Range 8 and line of sight. Allies are pulled up to 5 spaces in any direction; hostiles make an Agility save or are pulled 5 spaces in a direction you choose. The pull is forced movement (ignores engagement, no reactions). A hostile that stops against an obstruction or another mech is knocked Prone (one-click prompt after the move).

**SSC Death's Head** (`scripts/licenses/deaths-head.js`)
- [ ] Neurolink: 1/round you're offered a reroll on a ranged attack roll; the second result stands.
- [ ] Perfected Targeting is applied by the Lancer system.
- [ ] Neural Shunt (core): for the rest of the scene you have Mark for Death (full action) and Cease Focus (protocol). Mark for Death: focus on a character within Range 30 and beyond Range 5. While focusing you're Immobilized and can't take reactions, and your ranged crits against them deal bonus damage by weapon size (Auxiliary 1d6, Main 2d6, Heavy or larger 3d6) unless they're within Range 5. The "not in cover" condition is a table ruling (the card reminds you). One target at a time.
- [ ] High-Stress Mag Clamps (LL1): you climb without the Speed penalty (Climber). Falling when Prone is a table ruling.
- [ ] Tracking Bug (LL1): on a tech hit, you ignore the target's Invisible for the rest of the scene and a card notes they can't Hide and you know their location, HP, Structure and Speed. Removing it (Engineering check, quick action) is a table ruling.
- [ ] Core Siphon (LL2): +1 Accuracy on your first attack this turn, +1 difficulty on the rest. (Moved from systems/.)
- [ ] Vulture DMR (LL2), Railgun (LL3): Lancer tags.
- [ ] Kinetic Compensator (LL3): a missed ranged attack gives your next ranged attack +1 Accuracy. (Moved from systems/.)

**SSC Dusk Wing** (`scripts/licenses/dusk-wing.js`)
- [ ] Harlequin Cloak: Invisible from the start of your turn until its end.
- [ ] Maneuverability Jets (hover) and Fragile are left to Lancer and the table.
- [ ] Hall of Mirrors (core): for the rest of the scene, each move you start on your turn leaves a hologram marker (a small template) in the space you left. A hostile that starts its turn in or adjacent to one, or ends a move there, sets it off: Agility save or 1d6 energy (half on a save), and the hologram is gone. Hologram Teleport (quick action) moves you to a hologram and detonates them all (Burst 1 each); no new holograms until your next turn. Moving *through* a hologram mid-move is a table ruling.
- [ ] Neurospike (LL1): Shrike Code makes the target take 2 heat whenever it attacks until the end of its next turn; Mirage makes you or an ally Invisible to the target until the end of its next turn.
- [ ] Veil Rifle (LL1): allies caught in the Line get soft cover until the end of their next turn (don't apply damage to them; a card reminds you).
- [ ] Flicker Field Projector (LL2): after a voluntary move you count as Invisible for the next attack against you. (Moved from systems/.)
- [ ] Burst Launcher (LL2): a crit Impairs the target until the end of its next turn.
- [ ] StunCrown (LL3): hostiles within Burst 3 with line of sight to you make an Agility save or are Jammed and a Systems save or are Impaired, until the end of their next turn. Targets in cover from you are a table ruling.
- [ ] OASIS Wall (LL3): you move in straight lines until the start of your next turn; the light barrier is a table ruling (a card describes it).

**SSC Metalmark** (`scripts/licenses/metalmark.js`)
- [ ] Flash Cloak: Invisible while moving; you reappear when the move ends (unless something else made you Invisible).
- [ ] Carapace Adaptation: +2 difficulty instead of +1 for ranged attackers when you're in soft cover is a table ruling (add the extra difficulty in the attack HUD).
- [ ] Tactical Cloak (core): Invisible for the rest of the scene.
- [ ] Flash Charges (LL1): the Flash Grenade's Blast 3 zone is a table ruling (a card describes it). A Flash Mine sets off when a character ends a move adjacent to or on it: everyone in Burst 1 makes an Agility save or can only see adjacent spaces until the end of their next turn.
- [ ] Reactive Weave (LL1): Bracing makes you Invisible until the end of your next turn and offers a free move of up to your Speed. (Moved from systems/.)
- [ ] Rail Rifle (LL2), Shock Knife (LL2): Lancer tags.
- [ ] Active Camouflage (LL3): Invisible until you take damage or the end of your next turn. (Moved from systems/.)
- [ ] Shock Wreath (LL3, mod): 1/round on a hit with the modded weapon you're offered to deal 1d6 burn; a target already burning can also only see adjacent spaces until the end of its next turn.

**SSC Monarch** (`scripts/licenses/monarch.js`)
- [ ] Avenger Silos: 1/round, on a ranged crit you're offered 3 explosive to a different character within Range 15 and line of sight.
- [ ] Seeking Payload: a Launcher attack that consumes Lock On deals damage that can't be reduced. Attacking as if it had Seeking (ignoring cover and line of sight) is a table ruling.
- [ ] Divine Punishment (core): choose any number of characters within Range 50; each makes an Agility save or takes 1d6+4 explosive (half on a save).
- [ ] Javelin Rockets (LL1): if the rockets are placed as tokens, a character ending a move on one takes 3 kinetic and the rocket is gone; the rest disappear at the start of your next turn. Passing above a space mid-move is a table ruling.
- [ ] Sharanga Missiles (LL1), Gandiva Missiles (LL2), Stabilizer Mod (LL2): Lancer tags and mod bonuses.
- [ ] TLALOC-Class NHP (LL3): you're Immobilized until the start of your next turn; a card explains the rerolls (re-make each missed attack once against a new target in range).
- [ ] Pinaka Missiles (LL3): the delayed impact (3d6 at the end of next round, Slowed) is a table ruling.

**SSC Mourning Cloak** (`scripts/licenses/mourning-cloak.js`)
- [ ] Hunter: 1/round, a melee hit deals +1d6 bonus damage if nobody else is adjacent to the target.
- [ ] Biotic Components is applied by the Lancer system.
- [ ] Blinkspace Jump (full action): roll 3d6 and teleport up to that many spaces (line of sight not needed). Triples mean you vanish until the group rests (a card says so). An occupied destination losing the action is a table ruling.
- [ ] Stabilize Singularity (core): for the rest of the scene your Boosts and standard moves are teleports (a card reminds you; use the teleport move).
- [ ] Fold Knife (LL1): on a crit you're offered a 2-space teleport after the attack.
- [ ] Vijaya Rockets (LL1): Lancer tags.
- [ ] Hunter Logic Suite (LL2): Stalk Prey makes the target treat you as Invisible until it next damages you (one target at a time); Terrify Impairs it until the end of its next turn (and a card notes it can't move closer to you).
- [ ] Singularity Motivator (LL2): when you take damage, spend your Reaction to teleport 1d6 spaces. (Moved from systems/.)
- [ ] FADE Cloak (LL3): you become intangible (phasing movement, a status icon) for the scene. At the start of each of your turns roll 1d6: 3 or less and you're back in realspace until your next turn. Using it again deactivates it. Not interacting with anything while intangible is a table ruling.
- [ ] Variable Sword (LL3): +1d6 bonus damage on a crit.

**SSC Swallowtail** (`scripts/licenses/swallowtail.js`)
- [ ] Integrated Cloak: at the end of a turn in which you didn't move, you become Invisible until you move or the start of your next turn. Ending it when you take a reaction is a table ruling.
- [ ] Prophetic Scanners: 1/round, when your Lock On (or Markerlight) lands, the target is also Shredded until the end of its next turn.
- [ ] Prophetic Interjection (core): for the rest of the scene, when an ally in line of sight is hit you're offered the Tactical Simulation reaction: roll 1d6; on 4+ they gain Resistance to that attack's damage and may teleport up to 3 spaces, otherwise they may teleport up to 6.
- [ ] Lotus Projector (LL1): hostiles within 2 of the drone lose Hidden. (Moved from systems/; ignoring Invisible there is not automated yet.)
- [ ] Markerlight (LL1): on a tech hit, 2 heat and Lock On, and a card notes they can't benefit from soft cover until the Lock On clears. Once before the start of your next turn, when an ally hits them, you're offered Weak Spot (your reaction): the hit becomes a crit.
- [ ] Retractable Profile (LL2): while on, +1 difficulty on ranged and tech attacks against you and you're Slowed. (Moved from systems/.)
- [ ] Oracle LMG-I (LL2): Lancer tags.
- [ ] ATHENA-Class NHP (LL3): Simulacrum places a Blast 3 zone within Range 50 for the scene. Hostiles who end their turn in it gain Lock On and lose Invisible and Hidden. Seeing everything inside and their lack of cover are table rulings (a card lists them).
- [ ] LB/OC Cloaking Field (LL3): you're Slowed, and you and allies within Burst 2 become Invisible until the end of your next turn. Using it again ends it early; leaving the area, Stunned or taking damage are table rulings.

#### HORUS
**HORUS Balor** (`scripts/licenses/balor.js`)
- [ ] Scouring Swarm: hostiles that start their turn adjacent to you take 2 kinetic (4 during Hive Frenzy). Characters you've grappled from further away, and sparing a hostile, are table rulings.
- [ ] Regeneration: at the end of your turn you regain 1/4 of your max HP (1/2 during Hive Frenzy). Taking stress or structure damage skips the next one.
- [ ] Self-Perpetuating: regaining full HP when you rest is a table ruling.
- [ ] Hive Frenzy (core): for the rest of the scene you have soft cover (adjacent allies too: a card reminds them), and you're Shredded. When you would take structure damage, a d6 is rolled: on a 6 the structure roll is skipped, you return to 1 HP and have Immunity to all damage until the end of the turn.
- [ ] Hive Drone (LL1): Burst 2 aura; allies get soft cover, hostiles take 1 AP kinetic. (Moved from systems/.)
- [ ] Scanner Swarm (LL1): +1 Accuracy on tech attacks against adjacent characters. (Moved from systems/.)
- [ ] Swarm Body (LL2): from the end of your turn, a Burst 1 aura around you: hostiles that start their turn in it or enter it make a Systems save or take 3 kinetic, +3 for each turn you've stayed put (max 9). Moving ends it.
- [ ] Nanocomposite Adaptation (LL2, mod), Swarm/Hive Nanites (LL3): Lancer tags.
- [ ] Nanobot Whip (LL3): on a crit, the target is pulled next to you (the pull is pre-placed for you to confirm).

**HORUS Goblin** (`scripts/licenses/goblin.js`)
- [ ] H0R_OS System Upgrade I (LL1): Puppet System (invade): you move the target its full Speed in a direction you choose. It's involuntary but provokes reactions and engagement as normal. If you don't own the target, its owner (usually the GM) confirms your path. Eject Power Cores (invade): Jammed until the end of its next turn; characters adjacent to it take 2 energy. Once per scene on each character.
- [ ] Metahook (LL2): link with an ally within Sensors and line of sight. Heat and conditions either of you takes are copied to the other while the link holds; it breaks when they leave Sensors or line of sight. Sharing Sensors, line of sight and Systems is a table ruling.
- [ ] H0R_OS System Upgrade II (LL2), False Idol: pick who the idol protects. A hostile with line of sight to the idol that tries to attack or tech-attack them makes a Systems save; on a failure the action is cancelled (not lost) and they're fooled until the end of their next turn. Ideal Image is left to the Lancer system's deployable.
- [ ] Autopod (LL1): Autonomous Assault reaction (1/round) when another character attacks a target within Range 15 of you and consumes Lock On: an automatic hit for 3 kinetic.
- [ ] Reactive Code (frame): when a hostile tech attack hits you, spend your reaction to take one Quick Tech or Invade for free (a one-use free cost, until the end of the turn).
- [ ] Symbiosis (core): attach to a larger, adjacent allied mech. You move with it, get hard cover, and take any heat and conditions it takes. Detach (quick action), Stunned on either of you, or the end of the scene ends it. Acting on your host's turn and lending it your Systems, E-Defense and Tech Attack are table rulings.
- [ ] Liturgicode and Fragile are applied by the Lancer system.

**HORUS Gorgon** (`scripts/licenses/gorgon.js`)
- [ ] Metastatic Paralysis: an attack roll against you whose die lands on 1 or 2 misses automatically, and the attacker is Stunned until the end of its next turn.
- [ ] Gaze is applied by the Lancer system. Guardian (adjacent allies use you as hard cover) is a table ruling.
- [ ] Extrude Basilisk (core): for the rest of the scene, a hostile about to attack you or an ally within Range 3 of you makes a Systems save; on a failure it's Stunned until the end of its next turn and the attack is cancelled. Each character can only be Stunned by it once per scene (after that they no longer save).
- [ ] Mimic Mesh (LL1): Activate Mimic Mesh picks an ally within Sensors; until the end of your next turn, each hostile attack or tech attack against them offers Battlefield Awareness (move 3 toward them, free, no reaction cost). (Moved from systems/.)
- [ ] Sentinel Drone (LL1): hostiles within 2 of it take 3 kinetic before making an attack. (Moved from systems/.)
- [ ] //SCORPION V70.1 (LL2): when you or an adjacent ally is missed by a tech attack, spend your Reaction to make the attacker Impaired and take 2 Heat, or Jammed. The "passes a save against a tech action" trigger is not automated. (Moved from systems/.)
- [ ] Monitor Module (LL2): gain 1d3 Charges and pick an adjacent ally. Until the end of your next turn, when they're attacked while adjacent to you, you're offered to spend a Charge (and a reaction) to Skirmish the attacker at half damage (a half-damage bonus against them is added for that attack).
- [ ] SCYLLA-Class NHP (LL3): until the start of your next turn, two special reactions: when a hostile attacks you or an ally within Range 3, you're offered a Skirmish against them at half damage. The object-guarding option is a table ruling.
- [ ] Vorpal Gun (LL3): Snicker-Snack, 1/round: when a hostile within Range 5 and line of sight damages an ally, you're offered an attack against them with the Vorpal Gun.

**HORUS Hydra** (`scripts/licenses/hydra.js`)
- [ ] System Link, Shepherd Field: the Lancer system already applies the frame's drone and deployable HP and resistance bonuses. Resistance for adjacent objects is a table ruling.
- [ ] OROCHI Drones (core passive): when an OROCHI drone is deployed it gets its aura. Guardian: a reminder that ranged attacks against adjacent allies take +1 difficulty. Snare, Shredder, Hunter: hostiles that start their turn adjacent, or first move adjacent in a round, make the save (Agility / Hull / Systems) or become Immobilized / take 1 kinetic and are Shredded / gain Lock On. The rules make this "you may, as a reaction"; it runs automatically against hostiles only.
- [ ] Full Deployment (core active): a reminder to deploy all four drones; each one gets its aura as it lands.
- [ ] PUPPETMASTER (LL1): Electropulse lets you pick characters within Sensors next to a drone or deployable for 2 energy each. Guide the Flock opens a free 4-space move for each drone you pick.
- [ ] Ghoul Nexus (LL1), Ghast Nexus (LL2): Lancer tags; the Ghast drone's deployment is handled by the Lancer system.
- [ ] Tempest Drone (LL2): Burst 1 aura, Hull save or 4 energy and knockback 3. (Moved from systems/.)
- [ ] Assassin Drone (LL3): on deployment, a card reminds you to mark the Blast 2 area and that Area Denial is up.
- [ ] Annihilation Nexus (LL3): after you attack with it, a card at the start of your next turn reminds you of the secondary attack.

**HORUS Manticore** (`scripts/licenses/manticore.js`)
- [ ] Slag Carapace: Resistance to energy and burn, as a constant bonus while the mech is a Manticore.
- [ ] Unstable System, Castigate the Enemies of the Godhead: when the Manticore is destroyed a card reminds you of the reactor meltdown at the end of its next turn (or, in the Castigation State, the burst 2 explosion: Agility save or 8d6 explosive, half on a success). Entering the Castigation State is a table ruling.
- [ ] Charged Exoskeleton (core passive): 1/round, when you take heat, you can pick a character within range 3 for 2 AP energy (confirm with nothing picked to skip).
- [ ] Destruction of the Temple of the Enemies of RA (core active): Resistance to heat for the scene and a Charge Die at 1. Each time you take heat or energy damage it goes up by 1; at 6 it discharges: a burst 2 Engineering save or 6d6 AP energy, half on a success. Objects in the area are a table ruling.
- [ ] Beckoner (LL1): Beckon deals 1d6+2 AP energy to you and swaps you and the target (Size is a table check). Summon pulls everyone within range 3 of the target next to it (each pull is pre-placed for you to confirm).
- [ ] Catalyst Pistol (LL1): Lancer tags.
- [ ] Smite (LL2): Smite deals 1d6 AP energy to you, then the target makes a Systems save or is Stunned until the end of their next turn (once per character per scene). Sear deals 1d6 AP energy to you and 2 heat to the target for each character of Size 1+ adjacent to them, you included (max 6).
- [ ] Arc Projector (LL2): on a hit, a card lists the characters within range 3 of the first target for the secondary attack and reminds you that each one costs 1 heat.
- [ ] EMP Pulse (LL3): you're Stunned until the end of your next turn; characters within burst 1 without the Biological tag make a Systems save or are Stunned too (once per character per scene).
- [ ] Lightning Generator (LL3): 2 energy to everything adjacent; automatic in the Danger Zone for 4 AP energy and 1 Heat. (Moved from systems/.)

**HORUS Minotaur** (`scripts/licenses/minotaur.js`)
- [ ] Invert Cockpit, Internal Metafold, Localized Maze: table rulings (no automation).
- [ ] Metafold Maze (core passive): when your tech attack hits, a card offers to escalate the target: Slowed, then Immobilized if already Slowed, then Stunned if already Immobilized (Stunned once per character per combat). Each lasts until the end of your next turn.
- [ ] Maze (core active): pick a character within Sensors: Stunned. At the end of each of their turns they make a Systems save (+3 difficulty, then 1 accuracy better each try) to end it.
- [ ] Mesmer Charges (LL1): Mesmer Beacon: pick a target within range 5, Systems save or Slowed-style reminder (they can only move toward you until the end of their next turn). Mesmer Mine: a card for the Burst 2 Systems save or Immobilized; the target picks are yours.
- [ ] Viral Logic Suite (LL1): Logic Bomb: pick characters within burst 2 of the target, Systems save or Slowed (ends when they end a turn not adjacent to anyone: a card reminds them). Banish: a card on the target's sheet; each voluntary move until the end of their next turn deals 2 heat per space (max 6), automatically.
- [ ] Aggressive System Sync (LL2): Chains of Prometheus (4 heat on a hit, then 2 heat at the end of each of their turns while more than range 3 from you) and Excommunicate (the first time each round they start their turn next to, or move next to, one of their allies, both take 3 heat). One target at a time; their Systems save to end it is a table action (a card says so).
- [ ] Metafold Carver (LL2): Ophidian Trek teleports the target 1d6+1 toward you (pre-placed, you confirm). Fold Space hides the target's token until the start of its next turn.
- [ ] Interdiction Field (LL3): toggle. While on, you're Slowed and a burst 3 aura makes hostiles that start their turn in it or first enter it each round make a Systems save or be Slowed until the end of their next turn.
- [ ] Law of Blades (LL3): on a hit, a card names the forced attack or action; the target's player (or the GM) takes it.

**HORUS Pegasus** (`scripts/licenses/pegasus.js`)
- [ ] By the Way, I Know Everything: average damage instead of rolling is a table ruling.
- [ ] Ushabti Omnigun (core passive): Fire Omnigun picks a character within Range 15 for 1 AP kinetic, sent as paracausal damage so nothing reduces it. 1/round, or 3/round once Unshackle Ushabti is up.
- [ ] Unshackle Ushabti (core active): 3 Omnigun shots a round for the rest of the scene.
- [ ] Hunter Lock (LL1): +3 bonus damage on the first hit each round against the chosen character. (Moved from systems/.)
- [ ] Smartgun (LL1): Lancer tags.
- [ ] Eye of HORUS (LL2): until the end of your next turn, characters within Sensors lose Hidden and Invisible against your attacks. Checking their HP, Evasion, E-Defense and Heat is left to the sheet.
- [ ] Mimic Gun (LL2): at the start of combat (and on Provoke) 3d20 are rolled for its Range cycle; at the start of each of your turns after the first a card gives the current Range and damage (1 + half the Range, kinetic). Set the weapon's range and damage on the sheet to match.
- [ ] SISYPHUS-Class NHP (LL3): Bend Probability rolls 2d20 (X and Y) and keeps them until the end of your next turn. When you or a character within Sensors rolls an attack, tech attack or check, a card offers to replace the d20 with X or Y (2 uses before the start of your next turn; each number once).
- [ ] Autogun (LL3): a card at the end of your turn reminds you to fire it as a free action.

#### HA
**HA Barbarossa** (`scripts/licenses/barbarossa.js`)
- [ ] Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled (Prone is a table ruling).
- [ ] Pressure Plating: Resistance to explosive damage. Colossus (hard cover for adjacent allies) is a table ruling.
- [ ] Slow: applied by the Lancer system.
- [ ] Apocalypse Rail (core): Charge Rail starts an Apocalypse Die at 4. It counts down 1 at the start of each of your turns (min 1) and resets to 4 when you move (even involuntarily) or become Stunned or Jammed. At 1-3 a card says the Rail can fire (full action, no moving). After the integrated weapon attacks, the die resets to 4. It ends with the scene (reminder: regain 1 CP if the Rail wasn't used).
- [ ] "Roller" Directed Payload Charges (LL1): reminder cards for the roll path and the bouncing mine.
- [ ] Siege Stabilizers (LL1): while extended, +5 Range on ranged weapons and you're Immobilized (no melee and no attacks within Range 5 are table rulings). (Moved from systems/.)
- [ ] Autoloader Drone (LL2): a reminder of the 1/round quick reload next to it.
- [ ] Flak Launcher (LL2): pick a flying character within Range 15: Agility save or it lands, is Slowed until the end of its next turn, and can't fly (a card says so).
- [ ] External Ammo Feed (LL3): a reminder card (1/round reload; the heat is taken by the Lancer system).
- [ ] Siege Cannon (LL3): Lancer profiles.

**HA Genghis** (`scripts/licenses/genghis.js`)
- [ ] Insulated: Immunity to burn, as a constant bonus while the mech is a Genghis.
- [ ] Emergency Vent: when you take structure damage, all your heat clears.
- [ ] Expose Power Cells (core): the next time you exceed your Heat Cap this scene, all heat clears and a burst 3 cloud of burning matter is vented from you. Until the start of your next turn, characters other than you in it take 2 burn and 2 heat when they start their turn in it or first enter it each round; a card reminds you they're Invisible to everyone but you. The turn after, it gives soft cover (you ignore), then disperses.
- [ ] Krakatoa Thermobaric Flamethrower (LL1), Plasma Thrower (LL3): Lancer profiles and tags. The Plasma Thrower's three lasting fire spaces are a table ruling (a card reminds you after it hits).
- [ ] Explosive Vents (LL1): clearing all heat or taking stress unleashes a Burst 1 for 2 Heat and 2 Burn (1/round).
- [ ] HAVOK Charges (LL2): reminder cards for the napalm line and the mine.
- [ ] Auto-Cooler (LL2): activate; at the start of your next turn you clear all heat if you haven't taken damage, moved or overheated since.
- [ ] AGNI-Class NHP (LL3): AGNI Protocol (1/scene): clears all heat and vents a burst 2 wave: Engineering save or 2 burn and pushed out of the area (pre-placed for you to confirm).

**HA Iskander** (`scripts/licenses/iskander.js`)
- [ ] Assault Launcher, Mine Deployers, Skeleton Key: table rulings (mine placement and proximity are manual); Deploy Additional Mines gets a reminder card when you plant a mine.
- [ ] Death Cloud (core): hostile characters within range 50 take 3 AP explosive damage when they make any movement other than their standard move (boosts and forced movement count), once per round each. Applied to every hostile token on the map when you activate it, for the rest of the scene.
- [ ] Grounding Charges (LL1): reminder cards for the gravity grenade and the grounding mine.
- [ ] Stub Cannon (LL1), Gravity Gun (LL2): Lancer tags. The Gravity Gun's area save lists the characters it hit.
- [ ] Repulser Field (LL2): burst 2: Hull save or knocked 2 spaces away (pre-placed for you to confirm). A card reminds you that mines in the area detonate and you're immune to what they force.
- [ ] Clamp Bombs (LL3): Engineering save at a target within Sensors, or the bombs clamp on and explode at the end of their next turn for 1d6+3 AP explosive (half to adjacent characters, a card). Detaching them by moving 4 spaces is a table ruling: clear the flag by hand.
- [ ] Tesseract (LL3): reminder cards for the zero-g area and the floating target.

**HA Napoleon** (`scripts/licenses/napoleon.js`)
- [ ] Heavy Shielding, Flash Aegis: table rulings (half damage on a save becomes 1; Brace reduces damage to 1 instead of Resistance). Roll or apply the damage by hand.
- [ ] Trueblack Aegis (core): Activate Aegis for the rest of the scene: every HP loss is reduced to 1 (damage that ignores reduction is a table ruling: confirm the change when it applies), and a card lists the lost actions and systems and that tech effects on you end. Activating again ends it.
- [ ] Stasis Bolt (LL1): charging it is tracked; a card reminds you of the Interdiction Point reaction (contested ranged roll, 1/round).
- [ ] Stasis Generator (LL1): pick a character within range 5. Each character once per scene. Hostiles save (Engineering) to ignore it; otherwise they or the ally are Stunned until the end of their next turn and take no damage or effects.
- [ ] Stasis Barrier (LL2): a reminder card (soft cover; attacks consumed on a 1d6 of 4+).
- [ ] Phase-Ready Mod (LL2): Lancer tags and a table ruling.
- [ ] Blinkshield (LL3): a reminder card (burst 4, nothing crosses; 4 heat is taken by the Lancer system).
- [ ] Displacer (LL3): Lancer tags.

**HA Saladin** (`scripts/licenses/saladin.js`)
- [ ] Reinforced Frame: Immunity to Shredded, as a constant bonus while the mech is a Saladin.
- [ ] Guardian (hard cover for adjacent allies) and Warp Shield (+1 difficulty before an attack roll, 1/round): table rulings (add the difficulty in the attack HUD).
- [ ] Tachyon Shield (core): pick an ally within Sensors; a card reminds you of the Defensive Pulse reaction (1/round: the target gains Resistance to all damage from the attack, and a miss can be redirected). Activating again picks a new target.
- [ ] ENCLAVE-Pattern Support Shield (LL1): you're Immobilized until the end of your next turn; a card gives the +1 difficulty dome and Blinkfield Intervention (2 heat, Resistance to all damage from one attack).
- [ ] Shatterhead Colony Missiles (LL1): Lancer tags.
- [ ] Flash Anchor (LL2): Flash Lock. When you or an allied character in Sensors would be pushed, pulled, knocked back or knocked Prone, spend your Reaction and take 2 Heat to cancel it; the target is immune to Prone until their next turn starts. (Moved from systems/.)
- [ ] Hardlight Defense System (LL2): toggle. While up you're Immobilized, and a burst 3 aura deals 2 burn to characters that first enter it each round or start their turn in it.
- [ ] NOAH-Class NHP (LL3): Diluvian Ark: you're Slowed until the end of your next turn; a card gives the rest.
- [ ] Paracausal Mod (LL3): the modded weapon's damage can't be reduced.

**HA Sherman** (`scripts/licenses/sherman.js`)
- [ ] ASURA-Class NHP (LL3): moved here from systems/ with its ids and flags unchanged.
- [ ] Redundant Systems Upgrade (LL2): the activation (which spends the charge and the quick action) opens Stabilize.
- [ ] ZF4 SOLIDCORE (frame integrated weapon): each Stabilize adds a Charge (2 during COREBURN), up to 4, by stepping the weapon's profile (1 to 4 Charges); after each attack it resets to 1 Charge; a full repair resets it too.
- [ ] COREBURN Protocol (core): the ZF4 gains 3 Charges (max 4), Stabilize gives 2 Charges for the rest of the scene, and deployables hit by the ZF4 take 10 AP energy per Charge (terrain and objects are a table ruling; a card reminds you).
- [ ] Mathur Stop (frame): when you clear all heat, you're offered heat equal to half your Heat Cap.
- [ ] Vent Heat (frame): Stabilizing or overheating gives you soft cover until the start of your next turn.
- [ ] Reactor Stabilizer (LL1): offers a reroll on overheating checks; the second result stands.
- [ ] Superior Reactor (frame) and the SOL/ANDROMEDA lasers are handled by the Lancer system.

**HA Tokugawa** (`scripts/licenses/tokugawa.js`)
- [ ] Plasma Gauntlet (LL3): moved here from systems/ with its ids and flags unchanged.
- [ ] Annihilator (LL1): on a hit, a secondary attack (1d3+2 AP energy) against every other character within Burst 1 of each target. The secondary attacks are basic attacks, so they don't re-trigger the Annihilator or its heat; bonus damage that other effects add to them should be left off (table ruling).
- [ ] Limit Break (frame): while Exposed, ranged weapons +5 Range, melee weapons +1 Threat, kinetic and explosive become energy, and attacks deal +3 energy bonus damage (+3 burn instead in the Danger Zone, per Plasma Sheath).
- [ ] Plasma Sheath (frame): in the Danger Zone, an attack with a weapon that deals energy turns all of the attack's bonus damage into burn (other effects' bonuses too, e.g. Fusion Hemorrhage), converted just before the damage rolls.
- [ ] Overclock (core passive): Exposed until the end of your next turn.
- [ ] Radiance Protocol (core active): for the rest of the scene, energy weapons +5 Range (ranged) or +2 Threat (melee). Stacks with Limit Break while Exposed (+10 Range, +3 Threat).
- [ ] External Batteries (LL1): weapons that deal Energy gain +5 Range (ranged) or +1 Threat (melee); destroyed on structure damage with 1d6 AP explosive damage that can't be reduced.
- [ ] Deep Well Heat Sink (LL2): start your turn in the Danger Zone, gain Resistance to heat until end of turn.
- [ ] Torch's tags are handled by the Lancer system.

### GMS frames (scripts/gms/)
- [ ] **Data Siphon** (Chomolungma): Invade or tech attack two hostile NPCs; one prompt offers to Scan both and the scan cards appear. Check `onTechAttack` fires for the core power's attack.
- [ ] **Wide-Area Code Pulse** (Chomolungma): activate the core power, then Invade several hostiles; misses are Impaired until the end of their next turn, hits get normal Invade options. Check the core activation's action name contains "Code Pulse".

### Talents confirmed in play
- Hunter (Lunge, Knife Juggler, Disdainful Blade): tested and released; README no longer marks it beta.

## 1. Reactions and triggers (best fit for LA, do first)
- [ ] **Stasis Bolt**: charge as a quick action; Interdiction Point reaction (contested ranged roll, attack auto-misses, charge spent)
- [x] **Mimic Mesh** (built, untested): Battlefield Awareness reaction (move 3 toward chosen ally when a hostile acts against them, ignores engagement)
- [ ] **Turret Drones**: Turret Attack reaction, once per deployed turret
- [ ] **ENCLAVE-Pattern Support Shield**: +1 difficulty into the Burst 3 dome; Blinkfield Intervention reaction (2 Heat, target gains all-damage Resistance)
- [x] **Flash Anchor** (built, untested): Flash Lock reaction (2 Heat, cancel push/pull/knockback/Prone, immunity until your next turn)
- [x] **//SCORPION V70.1** (built for the tech-miss trigger only; the "passes a save" trigger is still open): reaction when an ally or you is missed by a tech attack or passes a save (attacker Impaired and 2 Heat, or Jammed)
- [x] **Singularity Motivator** (built, untested): Exposed Singularity reaction (teleport 1d6 spaces when your mech takes damage)
- [ ] **Monitor Module**: roll 1d3 Charges, nominate an ally, Skirmish at half damage when they're attacked
- [ ] **SCYLLA NHP**: Unleash SCYLLA trigger choice and the half-damage Skirmish reaction
- [ ] **NOAH NHP**: Diluvian Ark (1d6 before ranged attacks, 4+ auto-miss, extra Heat)
- [ ] **SISYPHUS NHP**: Bend Probability (2d20 store) and Probabilistic Cannibalism (replace a d20 result), likely needs a roll-replace hook
- [ ] **Assassin Drone**: Area Denial reaction
- [ ] **Aegis Shield Generator**: three d6 damage-reduction dice for characters in the burst
- [ ] **Stasis Barrier**: soft cover with a 1d6 roll (4+ the attack is negated)
- [ ] **Markerlight**: after the hit, offer the ally crit "weak spot" once before your next turn
- [ ] **Hunter Logic Suite**: Stalk Prey (Invisible to the target until you take damage from them)

## 2. Timed protocols and stat modifiers (constant or temporary bonuses)
- [x] **Core Siphon** (built, untested): +1 Accuracy on the first attack, +1 difficulty on the rest this turn
- [x] **Hunter Lock** (built, untested): +3 bonus damage on your first successful attack each round against the chosen target
- [x] **Ramjet** (built, untested): +2 Boost distance and Knockback 2 on melee attacks until your next turn
- [x] **Siege Stabilizers** (built, untested): +5 range while extended (Immobilized, no melee, no ranged within 5)
- [x] **HyperDense Armor** (built, licenses/tortuga.js, untested): Resistance to attacks from beyond Range 3, Slowed, half damage beyond Range 3
- [x] **Retractable Profile** (built, untested): +1 difficulty on ranged and tech attacks against you, Slowed, no attacks
- [x] **Active Camouflage** (built, untested): Invisible until you take damage or the end of your next turn
- [ ] **LB/OC Cloaking Field**: Invisible for you and allies inside Burst 2 while they stay inside
- [ ] **FADE Cloak**: intangible, 1d6 check each turn start
- [ ] **Interdiction Field**: Burst 3 Slowing field, Systems save
- [ ] **Argonaut Shield**: all-damage Resistance for an adjacent ally while you take half
- [x] **Aceso Stabilizer** (built, untested): Overshield = GRIT + 4 and Impaired/Jammed immunity for an ally
- [x] **Auto-Cooler** (built, untested): clear all heat at turn start if you didn't take damage, move or overheat
- [x] **Lightning Generator** (built, untested): 2 energy to adjacent (4 AP at turn start in the Danger Zone, automatic)
- [x] **Plasma Gauntlet** (built, untested): Danger Zone only, 4d6 AP energy, half back to you as Heat, Stunned
- [ ] **LUCIFER NHP**: bonus damage equal to current heat on the next energy attack
- [ ] **SEKHMET NHP**: +1d6 on melee crits and a free melee Skirmish 1/round
- [ ] **TLALOC NHP**: reroll each missed attack once while Immobilized
- [x] **ASURA NHP** (built, untested): two extra quick actions or one full action
- [ ] **AGNI NHP**: clear all heat at turn end and vent Burst 2 (Engineering save, 2 Burn)
- [ ] **Redundant Systems Upgrade**: Stabilize as a quick action, limited 1
- [ ] **External Ammo Feed**: reload a Loading weapon 1/round, 1d3+1 Heat
- [ ] **Rapid Burst Jump Jet System**: flying on Boost, falling if not landed

## 3. Areas, deployables and one-shot area effects (check what LA's deployable handling already does first)
- [x] **Caltrop Launcher**: difficult terrain Burst 1 and 1d3 AP explosive on first entry per round or turn end (built, deployables.js; untested)
- [x] **Hive Drone**: soft cover for allies, 1 AP kinetic to hostiles in Burst 2 (built, deployables.js; untested)
- [x] **Sentinel Drone**: 3 kinetic to hostiles in Burst 2 before they attack (built, deployables.js; untested)
- [x] **Lotus Projector**: reveal info, block Hide and Invisible in Burst 2 (built, deployables.js; untested)
- [ ] **ICEOUT Drone**: tech immunity and no tech actions in Burst 1
- [x] **Tempest Drone**: Hull save or 4 energy and knockback 3 when adjacent (built, deployables.js; untested)
- [ ] **Portable Bunker**, **Perimeter Command Plate**, **Webjaw Snare**, **Pattern-A/B charges**, **Javelin Rockets**, **Swarm Body**
- [ ] **Grenade and mine families**: Smoke, HEX, BB Breach/Blast, Flash, Mesmer, Roller, HAVOK, Grounding
- [ ] **Barriers**: OASIS Wall, Magnetic Shield, Hardlight Defense System, Blinkshield, Repulser Field, Clamp Bombs
- [ ] **Restock Drone** and **Autoloader Drone**: clear heat and a condition, reload a Loading weapon
- [x] **Ferrous Lash** (built, licenses/black-witch.js; untested)
- [ ] **StunCrown**, **Flak Launcher**, **Whitewash Sealant Spray**, **Charged Stake**, **Cable Winch System**, **EMP Pulse**: save-or-effect quick actions (can use `executeSaveVsEffect`)

## 4. Tech actions
- [ ] Review which already work through the Lancer system's tech flow: Tracking Bug, Neurospike, H0R_OS I/II/III, Metahook, Beckoner, Smite, Viral Logic Suite, Aggressive System Sync, Metafold Carver, Law of Blades, Tesseract, PUPPETMASTER, OSIRIS
- [ ] Automate the effects that need movement or teleport: Puppet System, Beckon, Summon, Ophidian Trek, Fold Space, Celestial Shackles

## 5. Leave as narrative or table rulings
- COMP/CON Assistant Unit, Expanded Compartment, Manipulators, EVA Module, High-Stress Mag Clamps, MULE Harness, Reinforced Cabling (Grapple Swing, Drag Down)

## 6. Already handled elsewhere
- Custom Paint Job: built into Lancer Automations
- Stable Structure, Type-3 Projected Shield, Type-I Flight System: built into Lancer Automations 4.12.0 (removed from la-talents)
- Technophile NHPs: created by `technophile.js`
- Ammo Case I-III: created by `walking-armory.js`

## Questions
Things I wasn't sure about and didn't want to guess at. Answer inline and I'll build or fix from there.

- **Heat from `heat_self` tags**: does the Lancer system apply a system's `heat_self` (Lightning Generator, Plasma Gauntlet-style costs, Type-3 Shield, etc.) automatically when you use it? I assumed yes and only applied heat by hand where a system fires on its own (Lightning Generator's automatic Danger Zone burst).
- **Deployable and area systems**: Templatemacro is now a required dependency. Built: Hive, Tempest, Sentinel, Lotus, Caltrop. Still open: ICEOUT, Portable Bunker, barriers, grenades and mines.
- **Stasis Bolt / Interdiction Point**: "contested ranged attack roll" has no direct API as far as I can see (`executeContestedCheck` is for stat checks). Should I compare the two attack rolls by hand (prompt for each total), or use a Grit-based check?
- **Reactions that Skirmish** (Monitor Module, SCYLLA): can I trigger a weapon attack from code with half damage, and how should it pick the weapon (prompt per weapon)? `attackWith` exists but I haven't confirmed it takes a half-damage flag.
- **SISYPHUS Probabilistic Cannibalism** (replace any d20 in Sensors): LA's `modifyRoll` only covers structure and stress rolls. Is a table ruling acceptable, or is there a reroll hook you know of?
- **Blinkfield Intervention** (ENCLAVE shield): needs the dome's area and a flag that it is up. Same zone question as above.
- **Plasma Gauntlet**: the 4d6 isn't marked AP (the save helper has no AP option), and the Heat back to you (half the damage dealt) is left as a table ruling. Is that fine?
- **LUCIFER NHP**: bonus damage equal to current heat after activation, but its own `heat_self` (1d3+3) lands in some order I can't see. Do you want it to read the heat at attack time instead?
- **SEKHMET / TLALOC NHP**: both hand control of the mech to the NHP. Is that a table ruling for you?
- **Aceso Stabilizer**: I set the ally's overshield to the larger of the current value and GRIT + 4, and left the Impaired/Jammed immunity until you remove it. Should it end automatically when the overshield hits 0?
- **Reload systems** (External Ammo Feed, Autoloader Drone, Restock Drone): reloading means picking which Loading weapon. Is a one-weapon-at-a-time prompt fine?
- **Tech actions** (section 4): do Tracking Bug, Neurospike, the H0R_OS upgrades and similar already do what you want through the Lancer system's tech flow, or do you want their on-hit effects applied for you?

- **Deployable assumptions to verify**: (a) effect names `cover_soft` and `hidden` exist as LA/Lancer effects; if not, Hive cover and Lotus Hidden-removal do nothing. (b) Lotus Projector's 'ignore Invisible against you' is not automated (no known bonus type). (c) Do the deploy actions of these systems actually fire `onDeploy` with `onlyOnSourceMatch`? Test by deploying each. (d) Tempest/Hive/Sentinel damage is attributed to the drone token via the owner; confirm damage cards show the right source. (e) Aura repeats: Tempest and Hive save/damage on TARGET_TURN_START plus first ENTER per round; check there is no double-trigger.
- **Scene = encounter**: per-scene effects use LA's 'encounter' duration or onExitCombat (Hunter Lock, Black ICE, Caltrop zones). Verify Caltrop zones clear when the encounter ends, and that the zone placement result exposes `template.id` as assumed.

## Known issues in the license build
- **Flash Anchor (Saladin) and False Idol (Goblin) cancel after an await.** Lancer Automations needs cancel and modify calls before the first await in the handler. If either fails to cancel in play, move the prompt into `preConfirm` the way Drake's Aegis Shield and Gorgon's Extrude Basilisk do.
- **Everything beyond our table's licenses is untested.** The cards and prompts say what the code assumed; report any that read wrong.
- **Table rulings** are listed in each license's header comment (and in its README bullets): areas to mark by hand, "as a reaction" saves, cover.

## Upstream issues to file (lancer-automations)
- **No way to let a frame Boost while grappling.** `combat/action-limits.js` locks Boost for any token with the `grappling` status, and nothing lifts it per actor. Blackbeard's Lock/Kill Subsystem lets it Boost and take reactions while grappling. Ask: an exemption hook or bonus (for example an `action_cost` or immunity that unlocks Boost).
- **Attack picker doesn't enforce range.** `pickSingleTargetToggle` (scripts/interactive/tools/pickSingleTargetToggle.js) paints the cursor red when out of range but `clickHandler` selects any token regardless. A Threat 1 melee weapon can target a token 5 spaces away. Reproduces as GM and on any character, not Hunter-specific. Ask: block (or warn on) out-of-range clicks.
- **Skirmish Weapon Order card stays up during the first attack's damage roll.** `executeSkirmish` (scripts/tools/misc-tools.js) opens a "complete all" choice card whose buttons run each weapon's whole attack flow, so the card sits over the attack and damage HUDs. Ask: hide or minimize it while a weapon's flow is running.
- **Attack/Throw choice card shows the base Thrown range, not the bonus.** `throwChoiceStep` (scripts/activations/flow-steps-extra.js) labels the button from the weapon's raw `tg_thrown` tag (`thrownTag.val`), so a Tactical Knife under Knife Juggler (Thrown 5) reads "Throw (3)", while the attack card and picker correctly use 5. Label only. Ask: use the bonus-adjusted value (e.g. `getMaxItemRanges_WithBonus(...).Thrown`). In testing the label reads 3 the first time the weapon is selected, and 5 if you cancel and select it again, which suggests the bonus lands on the weapon's tags only after the first pass through the flow. Cause not confirmed.
