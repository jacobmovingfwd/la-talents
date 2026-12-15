// HORUS Gorgon license automations. [beta]
// Frame: traits and core
//  Metastatic Paralysis: an attack roll against you whose die lands on 1 or 2 misses automatically, and the attacker
//    is Stunned until the end of its next turn.
//  Gaze is applied by the Lancer system. Guardian (adjacent allies use you as hard cover) is a table ruling.
//  Extrude Basilisk (core): for the rest of the scene, a hostile about to attack you or an ally within Range 3 of you
//    makes a Systems save; on a failure it's Stunned until the end of its next turn and the attack is cancelled. Each
//    character can only be Stunned by it once per scene (after that they no longer save).
// Gear: LL1-3
//  Mimic Mesh (LL1): Activate Mimic Mesh picks an ally within Sensors; until the end of your next turn, each hostile
//    attack or tech attack against them offers Battlefield Awareness (move 3 toward them, free, no reaction cost).
//    (Moved from systems/.)
//  Sentinel Drone (LL1): hostiles within 2 of it take 3 kinetic before making an attack. (Moved from systems/.)
//  //SCORPION V70.1 (LL2): when you or an adjacent ally is missed by a tech attack, spend your Reaction to make the
//    attacker Impaired and take 2 Heat, or Jammed. The "passes a save against a tech action" trigger is not automated.
//    (Moved from systems/.)
//  Monitor Module (LL2): gain 1d3 Charges and pick an adjacent ally. Until the end of your next turn, when they're
//    attacked while adjacent to you, you're offered to spend a Charge (and a reaction) to Skirmish the attacker at
//    half damage (a half-damage bonus against them is added for that attack).
//  SCYLLA-Class NHP (LL3): until the start of your next turn, two special reactions: when a hostile attacks you or an
//    ally within Range 3, you're offered a Skirmish against them at half damage. The object-guarding option is a
//    table ruling.
//  Vorpal Gun (LL3): Snicker-Snack, 1/round: when a hostile within Range 5 and line of sight damages an ally, you're
//    offered an attack against them with the Vorpal Gun.

import { card } from '../common.js';
import { useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_gorgon';
const LABEL = 'License: Gorgon';
const FLAG_MIMIC_TURNS = 'mimicMeshTurns';
const FLAG_MIMIC = 'mimicMeshTarget';
const FLAG_SENTINEL = 'sentinelDroneId';
const BASILISK = 'gorgonBasilisk';    // { stunned: [actorIds] }
const MONITOR = 'gorgonMonitor';      // { target, charges, turns }
const SCYLLA = 'gorgonScylla';        // reactions left

const naturalD20 = (roll) => roll?.dice?.find(d => d.faces === 20)?.results?.find(r => r.active !== false)?.result;

// A Skirmish at half damage against `foe`: the next attack against them is halved.
async function halfSkirmish(a, token, foe, title, note) {
    await a.addGlobalBonus(token.actor, {
        id: `gorgon-half:${foe.id}`, name: `${title} (half damage vs ${foe.name})`, type: 'target_modifier', subtype: 'half_damage',
        applyTo: [foe.id], uses: 1, consumeOnUsage: true
    }, { duration: 'end', durationTurns: 0, origin: token, refresh: true });
    await card(token.actor, title, `<b>${token.name}</b> Skirmishes <b>${foe.name}</b> now (half damage, heat and burn on hit). ${note}`, 'eye');
}

export function registerGorgon(api) {
    api.registerDefaultItemReactions({
        'ms_mimic_mesh': {
            category: 'License: Gorgon',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Mimic Mesh: choose the ally to shadow',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                        return /activate mimic mesh/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const picked = await a.chooseToken(reactorToken, {
                            title: 'MIMIC MESH', description: 'Choose an allied character within Sensors.',
                            range: Number(reactorToken.actor?.system?.sensor_range) || 10, count: 1, includeSelf: false
                        });
                        const target = picked?.[0];
                        if (!target) return;
                        await a.addActorFlags(reactorToken.actor, { [FLAG_MIMIC]: target.id, [FLAG_MIMIC_TURNS]: 2 });
                        await card(reactorToken.actor, 'MIMIC MESH', `<b>${reactorToken.name}</b> shadows <b>${target.name}</b> until the end of their next turn: Battlefield Awareness is offered whenever a hostile acts against them.`, 'user-friends');
                    }
                },
                {
                    comments: 'Mimic Mesh: ends at the end of your next turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'mimicMeshTarget');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const n = (Number(a.getActorFlags(reactorToken.actor, FLAG_MIMIC_TURNS)) || 1) - 1;
                        if (n > 0) return a.addActorFlags(reactorToken.actor, { [FLAG_MIMIC_TURNS]: n });
                        await a.removeActorFlags(reactorToken.actor, { [FLAG_MIMIC]: true, [FLAG_MIMIC_TURNS]: true });
                    }
                },
                {
                    comments: 'Mimic Mesh: Battlefield Awareness when a hostile attacks the shadowed ally',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'mimicMeshTarget');
                        if (!id) return false;
                        const attacker = data.triggeringToken;
                        if (!attacker || attacker.document.disposition === reactorToken.document.disposition) return false;
                        return (data.targets ?? []).some(t => (t?.target ?? t)?.id === id);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, FLAG_MIMIC);
                        const ally = canvas.tokens.get(id);
                        if (!ally || a.getTokenDistance(reactorToken, ally) <= 1) return;
                        const { confirmed } = await a.askCard({
                            title: 'BATTLEFIELD AWARENESS',
                            description: `A hostile is acting against <b>${ally.name}</b>. Move up to <b>3</b> spaces toward them (ignores engagement, no reaction cost)?`,
                            yesText: 'Move', noText: 'Stay', owner: reactorToken, originToken: reactorToken, relatedToken: ally
                        });
                        if (!confirmed) return;
                        await a.moveToken(reactorToken, { free: true, range: 3, title: 'BATTLEFIELD AWARENESS', description: `Move up to 3 spaces toward ${ally.name} by the most direct route.` });
                    }
                }
            ]
        },

        'ms___scorpion_v70.1': {
            category: 'License: Gorgon',
            itemType: 'mech_system',
            reactions: [{
                comments: '//SCORPION: when a tech attack misses you or an adjacent ally, Impair and heat the attacker, or Jam them',
                triggers: ['onTechMiss'],
                triggerSelf: true, triggerOther: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                isReaction: true, checkReaction: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    const attacker = data.triggeringToken;
                    if (!attacker || attacker.id === reactorToken.id) return false;
                    return (data.targets ?? []).some(t => {
                        const tok = t?.target ?? t;
                        if (!tok) return false;
                        if (tok.id === reactorToken.id) return true;
                        return a.getTokenDistance(reactorToken, tok) <= 1 && tok.document.disposition === reactorToken.document.disposition;
                    });
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const attacker = data.triggeringToken;
                    const { confirmed } = await a.askCard({
                        title: '//SCORPION',
                        description: `<b>${attacker.name}</b>'s tech attack missed. Spend your Reaction to retaliate?`,
                        yesText: 'Retaliate', noText: 'Skip', owner: reactorToken, originToken: reactorToken, relatedToken: attacker
                    });
                    if (!confirmed) return;
                    const pick = await a.askCard({
                        title: '//SCORPION',
                        description: `Choose the effect on <b>${attacker.name}</b> until the end of their next turn.`,
                        yesText: 'Impaired + 2 Heat', noText: 'Jammed', owner: reactorToken, originToken: reactorToken, relatedToken: attacker
                    });
                    await a.setReaction(reactorToken, false);
                    if (pick.confirmed) {
                        await a.applyEffectsToTokens({ tokens: [attacker], effectNames: ['impaired'], note: '//SCORPION', duration: a.untilEndOfTurn(attacker) });
                        await a.executeDamageRoll(reactorToken, [attacker], 2, 'Heat', '//SCORPION');
                        await card(reactorToken.actor, '//SCORPION', `<b>${attacker.name}</b> is <b>Impaired</b> until the end of their next turn and takes <b>2 Heat</b>.`, 'skull');
                    } else {
                        await a.applyEffectsToTokens({ tokens: [attacker], effectNames: ['jammed'], note: '//SCORPION', duration: a.untilEndOfTurn(attacker) });
                        await card(reactorToken.actor, '//SCORPION', `<b>${attacker.name}</b> is <b>Jammed</b> until the end of their next turn.`, 'skull');
                    }
                }
            }]
        },

        'ms_sentinel_drone': {
            category: 'License: Gorgon',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Sentinel Drone: remember the deployed drone and draw its Burst 2',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false, onlyOnSourceMatch: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        return inst && !item.system?.destroyed && !item.system?.disabled && !!data.deployedTokens?.length;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const drone = data.deployedTokens[0];
                        await a.addActorFlags(reactorToken.actor, { [FLAG_SENTINEL]: drone.id });
                        await a.createAura(drone, { name: 'Sentinel Drone', radius: 2, elevationAware: true });
                        await card(reactorToken.actor, 'SENTINEL DRONE', `<b>${reactorToken.name}</b> deploys a sentinel drone: hostiles within 2 spaces take <b>3 kinetic</b> before making any attack.`, 'shield-alt');
                    }
                },
                {
                    comments: 'Sentinel Drone: 3 kinetic to a hostile in the perimeter before it attacks',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'sentinelDroneId');
                        const drone = id ? canvas.tokens.get(id) : null;
                        const attacker = data.triggeringToken;
                        if (!drone || !attacker || attacker.document.disposition === reactorToken.document.disposition) return false;
                        return a.getTokenDistance(drone, attacker) <= 2;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const drone = canvas.tokens.get(a.getActorFlags(reactorToken.actor, FLAG_SENTINEL));
                        const attacker = data.triggeringToken;
                        await card(reactorToken.actor, 'SENTINEL DRONE', `<b>${attacker.name}</b> attacks inside the perimeter and takes <b>3 kinetic</b> from the drone's fire first.`, 'crosshairs');
                        await a.executeDamageRoll(drone ?? reactorToken, [attacker], 3, 'Kinetic', 'Sentinel Drone');
                    }
                }
            ]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Metastatic Paralysis: a 1-2 on an attack against you misses and Stuns the attacker',
                    triggers: ['onHit', 'onMiss'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        const mine = (data.targets ?? []).find(h => h?.target?.id === reactorToken.id);
                        const d = mine?.roll?.dice?.find(x => x.faces === 20)?.results?.find(r => r.active !== false)?.result;
                        return typeof d === 'number' && d <= 2;
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        for (const h of data.flowState?.data?.hit_results ?? []) if (h?.target?.id === reactorToken.id) { h.hit = false; h.crit = false; }
                        const atk = data.triggeringToken;
                        const d = naturalD20((data.targets ?? []).find(h => h?.target?.id === reactorToken.id)?.roll);
                        (async () => {
                            if (atk?.actor) await a.applyEffectsToTokens({ tokens: [atk], effectNames: ['stunned'], note: 'Metastatic Paralysis', duration: a.untilEndOfTurn(atk) });
                            await card(reactorToken.actor, 'METASTATIC PARALYSIS', `The attack roll landed on <b>${d}</b>: it misses${triggerType === 'onHit' ? ' (don\'t apply its damage)' : ''}, and <b>${atk?.name}</b> is <b>Stunned</b> until the end of its next turn.`, 'snowflake');
                        })();
                    }
                },
                useFrame({
                    comments: 'Extrude Basilisk: hostiles save before attacking you or nearby allies, for the scene',
                    action: /basilisk/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [BASILISK]: { stunned: [] } });
                        await card(token.actor, 'EXTRUDE BASILISK', `<b>${token.name}</b> projects a basilisk. For the rest of the scene, hostiles make a <b>Systems save</b> before attacking it or an ally within Range 3; on a failure they're <b>Stunned</b> until the end of their next turn (once per character per scene).`, 'eye');
                    }
                }),
                {
                    comments: 'Extrude Basilisk: Systems save or Stunned before attacking',
                    triggers: ['onInitAttack', 'onInitTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const b = a.getActorFlags(reactorToken.actor, 'gorgonBasilisk');
                        const atk = data.triggeringToken;
                        if (!b || !atk?.actor || !a.isHostile(reactorToken, atk)) return false;
                        if ((b.stunned ?? []).includes(atk.actor.id)) return false;
                        return (data.targets ?? []).some(t => t && (t.id === reactorToken.id || (a.isFriendly(reactorToken, t) && a.getTokenDistance(reactorToken, t) <= 3)));
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const atk = data.triggeringToken;
                        // Cancel synchronously; the save in preConfirm decides whether the cancel sticks.
                        const preConfirm = async () => {
                            const res = await a.executeSaveVsEffect([atk], { stat: 'SYS', title: 'Basilisk', origin: reactorToken });
                            if (res?.[0]?.passed !== false) return false;
                            const b = a.getActorFlags(reactorToken.actor, BASILISK) ?? { stunned: [] };
                            await a.addActorFlags(reactorToken.actor, { [BASILISK]: { stunned: [...(b.stunned ?? []), atk.actor.id] } });
                            await a.applyEffectsToTokens({ tokens: [atk], effectNames: ['stunned'], note: 'Basilisk', duration: a.untilEndOfTurn(atk) });
                            return true;
                        };
                        (data.cancelAttack ?? data.cancelTechAttack)?.(`${atk.name} looks upon the basilisk and is Stunned.`, 'BASILISK', false, a.getTokenOwnerUserId(atk), preConfirm);
                    }
                },
                {
                    comments: 'Extrude Basilisk: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'gorgonBasilisk');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [BASILISK]: true });
                    }
                }
            ]
        },

        'ms_monitor_module': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Monitor Module: 1d3 Charges and an adjacent ally to watch',
                    run: async ({ a, token }) => {
                        const picked = await a.chooseToken(token, { title: 'MONITOR MODULE', description: 'Choose an adjacent ally to watch over.', range: 1, count: 1, includeSelf: false, disposition: 'friendly' });
                        const t = picked?.[0];
                        if (!t) return;
                        const roll = await new Roll('1d3').evaluate();
                        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: token.actor }), flavor: 'Monitor Module: Charges' });
                        await a.addActorFlags(token.actor, { [MONITOR]: { target: t.id, charges: roll.total, turns: 2 } });
                        await card(token.actor, 'MONITOR MODULE', `<b>${roll.total} Charges</b>. Until the end of your next turn, when <b>${t.name}</b> is attacked while adjacent to you, spend a Charge to Skirmish the attacker as a reaction (half damage).`, 'eye');
                    }
                }),
                {
                    comments: 'Monitor Module: Skirmish an attacker of the watched ally',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const m = a.getActorFlags(reactorToken.actor, 'gorgonMonitor');
                        if (!m?.charges || !data.triggeringToken || !a.isHostile(reactorToken, data.triggeringToken)) return false;
                        const t = canvas.tokens.get(m.target);
                        return !!t && (data.targets ?? []).some(x => x?.id === t.id) && a.getTokenDistance(reactorToken, t) <= 1;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const m = a.getActorFlags(reactorToken.actor, MONITOR);
                        const foe = data.triggeringToken;
                        a.afterFlow(data, async () => {
                            const { confirmed } = await a.askCard({
                                title: 'MONITOR MODULE', description: `${foe.name} attacked your watched ally. Spend a Charge (${m.charges} left) and a reaction to Skirmish them at half damage?`,
                                yesText: 'Skirmish', noText: 'Hold', owner: reactorToken, originToken: reactorToken, relatedToken: foe, item
                            });
                            if (!confirmed) return;
                            await a.addActorFlags(reactorToken.actor, { [MONITOR]: { ...m, charges: m.charges - 1 } });
                            await halfSkirmish(a, reactorToken, foe, 'MONITOR MODULE', `${m.charges - 1} Charges left.`);
                        });
                    }
                },
                {
                    comments: 'Monitor Module: ends at the end of your next turn (Charges are lost)',
                    triggers: ['onTurnEnd', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'gorgonMonitor');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const m = a.getActorFlags(reactorToken.actor, MONITOR);
                        const turns = (Number(m.turns) || 1) - 1;
                        if (triggerType === 'onTurnEnd' && turns > 0) return a.addActorFlags(reactorToken.actor, { [MONITOR]: { ...m, turns } });
                        await a.removeActorFlags(reactorToken.actor, { [MONITOR]: true });
                    }
                }
            ]
        },

        'ms_scylla_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Unleash SCYLLA: two special Skirmish reactions until your next turn',
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [SCYLLA]: 2 });
                        await card(token.actor, 'UNLEASH SCYLLA', `Until the start of its next turn, <b>${token.name}</b> has two special reactions: when a hostile attacks it or an ally within Range 3, Skirmish the attacker (half damage, heat and burn). Guarding an object instead is a table ruling.`, 'robot');
                    }
                }),
                {
                    comments: 'Unleash SCYLLA: Skirmish a hostile who attacks you or an ally within Range 3',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!(Number(a.getActorFlags(reactorToken.actor, 'gorgonScylla')) > 0)) return false;
                        const foe = data.triggeringToken;
                        if (!foe || !a.isHostile(reactorToken, foe)) return false;
                        return (data.targets ?? []).some(t => t && (t.id === reactorToken.id || (a.isFriendly(reactorToken, t) && a.getTokenDistance(reactorToken, t) <= 3)));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const foe = data.triggeringToken;
                        a.afterFlow(data, async () => {
                            const left = Number(a.getActorFlags(reactorToken.actor, SCYLLA)) || 0;
                            if (!left) return;
                            const { confirmed } = await a.askCard({
                                title: 'SCYLLA', description: `${foe.name} attacks. Use a SCYLLA reaction (${left} left) to Skirmish them at half damage?`,
                                yesText: 'Skirmish', noText: 'Hold', owner: reactorToken, originToken: reactorToken, relatedToken: foe, item
                            });
                            if (!confirmed) return;
                            await a.addActorFlags(reactorToken.actor, { [SCYLLA]: left - 1 });
                            await halfSkirmish(a, reactorToken, foe, 'SCYLLA', `${left - 1} SCYLLA reactions left.`);
                        });
                    }
                },
                {
                    comments: 'Unleash SCYLLA: ends at the start of your next turn',
                    triggers: ['onTurnStart', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return a.getActorFlags(reactorToken.actor, 'gorgonScylla') !== undefined && a.getActorFlags(reactorToken.actor, 'gorgonScylla') !== null;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [SCYLLA]: true });
                    }
                }
            ]
        },

        'mw_vorpal_gun': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Snicker-Snack: attack a hostile in Range 5 and line of sight who damages an ally (1/round)',
                actionType: 'Reaction',
                triggers: ['onDamage'],
                triggerSelf: false, triggerOther: true,
                outOfCombat: false, autoActivate: true, checkReaction: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (item.system?.destroyed) return false;
                    const foe = data.triggeringToken, ally = data.target;
                    if (!foe || !ally || ally.id === foe.id || !a.isHostile(reactorToken, foe) || !a.isFriendly(reactorToken, ally)) return false;
                    if (!(data.damages ?? []).some(n => Number(n) > 0)) return false;
                    return a.getTokenDistance(reactorToken, foe) <= 5 && a.hasLineOfSight(reactorToken, foe) && a.checkGate(reactorToken, 'gorgon_vorpal');
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const foe = data.triggeringToken;
                    a.afterFlow(data, async () => {
                        const { confirmed } = await a.askCard({
                            title: 'SNICKER-SNACK', description: `${foe.name} damaged ${data.target.name}. Spend your reaction to attack them with the Vorpal Gun?`,
                            yesText: 'Snicker-snack', noText: 'Hold', owner: reactorToken, originToken: reactorToken, relatedToken: foe, item
                        });
                        if (!confirmed || !(await a.consumeOncePerRound(reactorToken, 'gorgon_vorpal'))) return;
                        await a.setReaction(reactorToken, false);
                        foe.setTarget?.(true, { releaseOthers: true });
                        if (typeof item.beginWeaponAttackFlow === 'function') await item.beginWeaponAttackFlow();
                        else await card(reactorToken.actor, 'SNICKER-SNACK', `Attack <b>${foe.name}</b> with the Vorpal Gun now.`, 'cut');
                    });
                }
            }]
        }
    });
}
