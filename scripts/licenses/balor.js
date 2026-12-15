// HORUS Balor license automations. [beta]
// Frame: traits and core
//  Scouring Swarm: hostiles that start their turn adjacent to you take 2 kinetic (4 during Hive Frenzy). Characters
//    you've grappled from further away, and sparing a hostile, are table rulings.
//  Regeneration: at the end of your turn you regain 1/4 of your max HP (1/2 during Hive Frenzy). Taking stress or
//    structure damage skips the next one.
//  Self-Perpetuating: regaining full HP when you rest is a table ruling.
//  Hive Frenzy (core): for the rest of the scene you have soft cover (adjacent allies too: a card reminds them), and
//    you're Shredded. When you would take structure damage, a d6 is rolled: on a 6 the structure roll is skipped,
//    you return to 1 HP and have Immunity to all damage until the end of the turn.
// Gear: LL1-3
//  Hive Drone (LL1): Burst 2 aura; allies get soft cover, hostiles take 1 AP kinetic. (Moved from systems/.)
//  Scanner Swarm (LL1): +1 Accuracy on tech attacks against adjacent characters. (Moved from systems/.)
//  Swarm Body (LL2): from the end of your turn, a Burst 1 aura around you: hostiles that start their turn in it or
//    enter it make a Systems save or take 3 kinetic, +3 for each turn you've stayed put (max 9). Moving ends it.
//  Nanocomposite Adaptation (LL2, mod), Swarm/Hive Nanites (LL3): Lancer tags.
//  Nanobot Whip (LL3): on a crit, the target is pulled next to you (the pull is pre-placed for you to confirm).

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { syncSystemBonuses } from '../helpers/bonuses.js';
import { pullToward } from '../helpers/movement.js';
import { useFrame, useSystem, weaponHit } from '../helpers/reactions.js';

const FRAME = 'mf_balor';
const LABEL = 'License: Balor';
const FRENZY = 'balorHiveFrenzy';
const REGEN_OFF = 'balorRegenSkip';
const SWARM = 'balorSwarmBody';       // { live: bool, turns: number }
const MOVED = 'balorMovedThisTurn';
const FRENZY_COVER = 'balor-frenzy-cover';

// Constant bonuses while the system is installed and working. Conditions are serialized: keep them self-contained.
const SYSTEMS = [
    {
        lid: 'ms_scanner_swarm',
        bonuses: [{
            id: 'sys-scanner-swarm',
            name: 'Scanner Swarm',
            type: 'accuracy',
            val: 1,
            rollTypes: ['tech'],
            applyToCondition: (target, state, reactorToken) => {
                const api = game.modules.get('lancer-automations')?.api;
                const d = api?.getTokenDistance(reactorToken, target);
                return typeof d === 'number' && d <= 1;
            }
        }]
    }
];

export async function syncBalorMech(api, mech) {
    return syncSystemBonuses(api, mech, SYSTEMS);
}

async function endSwarm(a, token, why) {
    if (!a.getActorFlags(token.actor, SWARM)) return;
    await a.removeActorFlags(token.actor, { [SWARM]: true });
    await a.deleteAuras(token, { name: 'Swarm Body' });
    await card(token.actor, 'SWARM BODY', `The swarm disperses (${why}).`, 'bug');
}

export function registerBalor(api) {
    api.registerDefaultItemReactions({
        'ms_hive_drone': {
            category: 'License: Balor',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Hive Drone: Burst 2 greywash swarm aura on the deployed drone',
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
                    await a.createAura(drone, {
                        name: 'Hive Drone Swarm', radius: 2, elevationAware: true,
                        macros: [
                            {
                                mode: 'ENTER_LEAVE',
                                function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (token.id === parent.id || !api.isFriendly(parent, token)) return;
                                    if (options.hasEntered) await api.applyEffectsToTokens({ tokens: [token], effectNames: ['cover_soft'], note: 'Hive Drone', notify: false });
                                    else await api.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['cover_soft'], note: 'Hive Drone' });
                                }
                            },
                            {
                                mode: 'ENTER',
                                function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (!options.hasEntered || token.id === parent.id || api.isFriendly(parent, token)) return;
                                    if (!(await api.consumeOncePerRound(token, 'hive-drone-' + parent.id))) return;
                                    await api.executeDamageRoll(parent, [token], 1, 'Kinetic', 'Hive Drone', { ap: true });
                                }
                            },
                            {
                                mode: 'TARGET_TURN_START',
                                function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (token.id === parent.id || api.isFriendly(parent, token)) return;
                                    await api.executeDamageRoll(parent, [token], 1, 'Kinetic', 'Hive Drone', { ap: true });
                                }
                            }
                        ]
                    });
                    await card(reactorToken.actor, 'HIVE DRONE', `<b>${reactorToken.name}</b> deploys a hive drone: Burst 2 swarm. Allies gain <b>soft cover</b>; hostiles take <b>1 AP kinetic</b> when they start a turn inside or enter it for the first time in a round.`, 'bug');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Scouring Swarm: hostiles starting their turn adjacent take 2 kinetic (4 in Hive Frenzy)',
                    triggers: ['onTurnStart'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        const t = data.triggeringToken;
                        return !!t?.actor && t.actor.type !== 'deployable' && a.isHostile(reactorToken, t) && a.getTokenDistance(reactorToken, t) <= 1;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const n = a.getActorFlags(reactorToken.actor, FRENZY) ? 4 : 2;
                        await a.executeDamageRoll(reactorToken, [data.triggeringToken], n, 'Kinetic', 'Scouring Swarm');
                    }
                },
                {
                    comments: 'Regeneration: regain 1/4 max HP at the end of your turn (1/2 in Hive Frenzy)',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const actor = reactorToken.actor;
                        if (a.getActorFlags(actor, REGEN_OFF)) {
                            await a.removeActorFlags(actor, { [REGEN_OFF]: true });
                            return card(actor, 'REGENERATION', `<b>${reactorToken.name}</b> took stress or structure damage: no regeneration this turn.`, 'heartbeat');
                        }
                        const max = Number(actor.system?.hp?.max) || 0;
                        const cur = Number(actor.system?.hp?.value) || 0;
                        const gain = Math.floor(max / (a.getActorFlags(actor, FRENZY) ? 2 : 4));
                        if (!gain || cur >= max) return;
                        await actor.update({ 'system.hp.value': Math.min(max, cur + gain) });
                        await card(actor, 'REGENERATION', `<b>${reactorToken.name}</b> regenerates <b>${Math.min(gain, max - cur)} HP</b>.`, 'heartbeat');
                    }
                },
                {
                    comments: 'Regeneration: stress or structure damage skips the next one',
                    triggers: ['onStructure', 'onStress'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [REGEN_OFF]: true });
                    }
                },
                useFrame({
                    comments: 'Hive Frenzy: soft cover, Shredded, stronger swarm and regeneration for the scene',
                    action: /hive frenzy/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [FRENZY]: true });
                        await a.addGlobalBonus(token.actor, { id: FRENZY_COVER, name: 'Hive Frenzy (soft cover)', type: 'target_modifier', subtype: 'soft_cover', rollTypes: ['attack'], applyToTargetter: true }, { duration: 'encounter', origin: token });
                        await a.applyEffectsToTokens({ tokens: [token], effectNames: ['shredded'], note: 'Hive Frenzy', duration: { label: 'encounter' } });
                        const allies = charactersNear(a, token, 1).filter(t => a.isFriendly(token, t));
                        await card(token.actor, 'HIVE FRENZY', `<b>${token.name}</b>'s nanites go hyperactive for the scene: soft cover for it${allies.length ? ` and adjacent allies (${allies.map(t => t.name).join(', ')}: add soft cover in the attack HUD)` : ' and adjacent allies'}, Scouring Swarm deals 4, Regeneration restores half HP, and structure damage has a 1-in-6 chance to be ignored. It is <b>Shredded</b> and can't clear it.`, 'bug');
                    }
                }),
                {
                    comments: 'Hive Frenzy: on a 6, ignore structure damage and return to 1 HP',
                    triggers: ['onPreStructure'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'balorHiveFrenzy');
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const roll = 1 + Math.floor(Math.random() * 6);
                        if (roll !== 6) {
                            card(reactorToken.actor, 'HIVE FRENZY', `Rolled ${roll}: the structure damage stands.`, 'bug');
                            return;
                        }
                        data.cancelStructure?.(`Hive Frenzy: ${reactorToken.name} pulls itself together.`, 'HIVE FRENZY', false);
                        (async () => {
                            await reactorToken.actor.update({ 'system.hp.value': 1 });
                            await a.addGlobalBonus(reactorToken.actor, { id: 'balor-frenzy-immune', name: 'Hive Frenzy (Immunity to all damage)', type: 'immunity', subtype: 'damage', damageTypes: ['all'] }, { duration: 'end', durationTurns: 0, origin: game.combat?.combatant?.token?.object ?? reactorToken, refresh: true });
                            await card(reactorToken.actor, 'HIVE FRENZY', `Rolled <b>6</b>! <b>${reactorToken.name}</b> hellishly pulls itself together: no structure damage, back to 1 HP, and Immunity to all damage until the end of this turn.`, 'bug');
                        })();
                    }
                },
                {
                    comments: 'Hive Frenzy: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'balorHiveFrenzy') || !!a.getActorFlags(reactorToken.actor, 'balorRegenSkip');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [FRENZY]: true, [REGEN_OFF]: true });
                    }
                }
            ]
        },

        'ms_swarm_body': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Swarm Body: arm the swarm for the end of your turn',
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [SWARM]: { live: false, turns: 0 }, [MOVED]: false });
                        await card(token.actor, 'SWARM BODY', `At the end of this turn <b>${token.name}</b> releases a Burst 1 swarm: hostiles starting their turn in it or entering it make a Systems save or take 3 kinetic, +3 per turn it stays put (max 9). Moving ends it.`, 'bug');
                    }
                }),
                {
                    comments: 'Swarm Body: release or grow the swarm at the end of your turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'balorSwarmBody');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const s = a.getActorFlags(reactorToken.actor, SWARM);
                        const moved = !!a.getActorFlags(reactorToken.actor, MOVED);
                        await a.addActorFlags(reactorToken.actor, { [MOVED]: false });
                        if (!s.live) {
                            await a.addActorFlags(reactorToken.actor, { [SWARM]: { live: true, turns: 0 } });
                            const hit = async (token, parent) => {
                                if (token.id === parent.id || token.actor?.type === 'deployable' || !api.isHostile(parent, token)) return;
                                const st = api.getActorFlags(parent.actor, 'balorSwarmBody');
                                if (!st?.live) return;
                                const dmg = Math.min(9, 3 + 3 * (Number(st.turns) || 0));
                                await api.executeSaveVsEffect([token], { stat: 'SYS', title: 'Swarm Body', origin: parent, onFail: (t) => api.executeDamageRoll(parent, [t], dmg, 'Kinetic', 'Swarm Body') });
                            };
                            await a.createAura(reactorToken, {
                                name: 'Swarm Body', radius: 1,
                                macros: [
                                    { mode: 'ENTER', scope: { hit }, function: async (token, parent, aura, options) => { if (options.hasEntered) await hit(token, parent); } },
                                    { mode: 'TARGET_TURN_START', scope: { hit }, function: async (token, parent) => { await hit(token, parent); } }
                                ]
                            });
                            return;
                        }
                        if (moved) return;
                        const turns = Math.min(2, (Number(s.turns) || 0) + 1);
                        await a.addActorFlags(reactorToken.actor, { [SWARM]: { live: true, turns } });
                        await card(reactorToken.actor, 'SWARM BODY', `The swarm thickens: <b>${3 + 3 * turns} kinetic</b> on a failed save.`, 'bug');
                    }
                },
                {
                    comments: 'Swarm Body: moving ends the swarm',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'balorSwarmBody');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const s = a.getActorFlags(reactorToken.actor, SWARM);
                        if (!s.live) return a.addActorFlags(reactorToken.actor, { [MOVED]: true });
                        await endSwarm(a, reactorToken, 'moved');
                    }
                },
                {
                    comments: 'Swarm Body: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'balorSwarmBody');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await endSwarm(a, reactorToken, 'the scene ended');
                    }
                }
            ]
        },

        'mw_nanobot_whip': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Nanobot Whip: a crit pulls the target next to you',
                crit: true,
                run: async ({ a, token, item, hits }) => {
                    for (const t of hits) await pullToward(a, t, token, 3, { item, actionName: 'Nanobot Whip', title: 'NANOBOT WHIP', description: `Pull ${t.name} to a free space adjacent to ${token.name}, or as close as possible.` });
                }
            })]
        }
    });
}
