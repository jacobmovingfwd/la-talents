// HORUS Hydra license automations. [beta]
// Frame: traits and core
//  System Link, Shepherd Field: the Lancer system already applies the frame's drone and deployable HP and resistance
//    bonuses. Resistance for adjacent objects is a table ruling.
//  OROCHI Drones (core passive): when an OROCHI drone is deployed it gets its aura.
//    Guardian: a reminder that ranged attacks against adjacent allies take +1 difficulty.
//    Snare, Shredder, Hunter: hostiles that start their turn adjacent, or first move adjacent in a round, make the
//      save (Agility / Hull / Systems) or become Immobilized / take 1 kinetic and are Shredded / gain Lock On.
//      The rules make this "you may, as a reaction"; it runs automatically against hostiles only.
//  Full Deployment (core active): a reminder to deploy all four drones; each one gets its aura as it lands.
// Gear: LL1-3
//  PUPPETMASTER (LL1): Electropulse lets you pick characters within Sensors next to a drone or deployable for
//    2 energy each. Guide the Flock opens a free 4-space move for each drone you pick.
//  Ghoul Nexus (LL1), Ghast Nexus (LL2): Lancer tags; the Ghast drone's deployment is handled by the Lancer system.
//  Tempest Drone (LL2): Burst 1 aura, Hull save or 4 energy and knockback 3. (Moved from systems/.)
//  Assassin Drone (LL3): on deployment, a card reminds you to mark the Blast 2 area and that Area Denial is up.
//  Annihilation Nexus (LL3): after you attack with it, a card at the start of your next turn reminds you of the
//    secondary attack.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

/* global ownerId */ // passed to the aura macros through `scope`

import { card } from '../common.js';
import { sensorsOf } from '../helpers/actors.js';
import { remind, useFrame, useSystem } from '../helpers/reactions.js';

const LABEL = 'License: Hydra';
const NEXUS = 'hydraAnnihilationFired';

// One aura per OROCHI drone kind. Macro functions are saved as source: `api` is available inside, nothing else.
const OROCHI = {
    snare: { stat: 'AGI', title: 'Snare OROCHI Drone', statuses: ['immobilized'], damage: 0, lasting: true },
    shredder: { stat: 'HULL', title: 'Shredder OROCHI Drone', statuses: ['shredded'], damage: 1, lasting: false },
    hunter: { stat: 'SYS', title: 'Hunter OROCHI Drone', statuses: ['lockon'], damage: 0, lasting: true }
};

async function orochiAura(a, owner, drone) {
    const n = String(drone.name ?? '').toLowerCase();
    if (n.includes('guardian')) {
        await card(owner.actor, 'GUARDIAN OROCHI DRONE', `Ranged attacks against allies adjacent to the guardian drone take <b>+1 difficulty</b>.`, 'shield-alt');
        return;
    }
    const kind = Object.keys(OROCHI).find(k => n.includes(k));
    if (!kind) return;
    const cfg = OROCHI[kind];
    const hit = async (token, parent, cfg, ownerId) => {
        const api = game.modules.get('lancer-automations').api;
        if (token.id === parent.id || token.actor?.type === 'deployable') return;
        const owner = canvas.tokens.get(ownerId) ?? parent;
        if (!api.isHostile(owner, token)) return;
        await api.executeSaveVsEffect([token], {
            stat: cfg.stat, title: cfg.title, origin: parent,
            onFail: async (t) => {
                if (cfg.damage) await api.executeDamageRoll(parent, [t], cfg.damage, 'Kinetic', cfg.title);
                await api.applyEffectsToTokens({ tokens: [t], effectNames: cfg.statuses, note: cfg.title, ...(cfg.lasting ? {} : { duration: api.untilEndOfTurn(t) }) });
            }
        });
    };
    await a.createAura(drone, {
        name: cfg.title, radius: 1,
        macros: [
            {
                mode: 'ENTER', scope: { hit, cfg, ownerId: owner.id },
                function: async (token, parent, aura, options) => {
                    const api = game.modules.get('lancer-automations').api;
                    if (!options.hasEntered) return;
                    if (!(await api.consumeOncePerRound(token, 'orochi-' + parent.id))) return;
                    await hit(token, parent, cfg, ownerId);
                }
            },
            { mode: 'TARGET_TURN_START', scope: { hit, cfg, ownerId: owner.id }, function: async (token, parent) => { await hit(token, parent, cfg, ownerId); } }
        ]
    });
    if (kind === 'snare') await card(owner.actor, 'SNARE OROCHI DRONE', 'Immobilized lasts until the drone is destroyed or no longer adjacent, or the target passes an <b>Agility save</b> as a quick action: remove it by hand.', 'link');
}

export function registerHydra(api) {
    api.registerDefaultItemReactions({
        'mf_hydra': {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'OROCHI Drones: each deployed drone gets its aura',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return (data.deployedTokens ?? []).some(t => /orochi/i.test(String(t?.name ?? '')));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        for (const d of data.deployedTokens ?? []) if (/orochi/i.test(String(d?.name ?? ''))) await orochiAura(a, reactorToken, d);
                    }
                },
                useFrame({
                    comments: 'Full Deployment: reminder', action: /full deployment/i, core: true,
                    run: ({ token }) => remind(token, 'FULL DEPLOYMENT', `Deploy all four OROCHI drones to separate points within <b>Sensors (${sensorsOf(token.actor)})</b>; they stay for the rest of the scene. Each gets its aura as it lands.`, 'project-diagram')
                })
            ]
        },
        'ms_puppetmaster': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'PUPPETMASTER: Electropulse damage, Guide the Flock moves',
                run: async ({ a, token, action }) => {
                    const range = sensorsOf(token.actor);
                    const near = (t) => (a.getTokenDistance(token, t) ?? 99) <= range;
                    const drones = canvas.tokens.placeables.filter(t => t.actor?.type === 'deployable' && near(t));
                    if (/guide/i.test(action)) {
                        const picked = await a.chooseToken(token, {
                            title: 'GUIDE THE FLOCK', description: 'Choose drones within Sensors (anyone\'s) to move up to 4 spaces.',
                            selection: drones, count: -1, includeSelf: false, allowEmptyConfirm: true
                        });
                        for (const d of picked ?? []) await a.moveTokenRuler(d, { free: true, range: 4, title: 'GUIDE THE FLOCK', description: `Move ${d.name} up to 4 spaces in any direction.` });
                        return;
                    }
                    const nextToDrone = (t) => drones.some(d => d.id !== t.id && (a.getTokenDistance(d, t) ?? 99) <= 1);
                    const picked = await a.chooseToken(token, {
                        title: 'ELECTROPULSE', description: 'Choose characters within Sensors that are adjacent to a drone or deployable: 2 energy each.',
                        range, count: -1, includeSelf: false, allowEmptyConfirm: true,
                        filter: (t) => t.actor?.type !== 'deployable' && near(t) && nextToDrone(t),
                        filterWarning: 'Not adjacent to a drone or deployable within Sensors.'
                    });
                    if (picked?.length) await a.executeDamageRoll(token, picked, 2, 'Energy', 'Electropulse');
                }
            })]
        },
        'ms_tempest_drone': {
            category: 'License: Hydra',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Tempest Drone: Burst 1 aura, Hull save or 4 energy and knockback 3',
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
                        name: 'Tempest Drone', radius: 1, elevationAware: true,
                        macros: [
                            {
                                mode: 'ENTER',
                                function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (!options.hasEntered || token.id === parent.id || token.actor?.type === 'deployable') return;
                                    if (!(await api.consumeOncePerRound(token, 'tempest-drone-' + parent.id))) return;
                                    await api.executeSaveVsEffect([token], {
                                        stat: 'HULL', title: 'Tempest Drone', origin: parent, against: ['knockback'],
                                        onFail: async (t) => {
                                            await api.executeDamageRoll(parent, [t], 4, 'Energy', 'Tempest Drone');
                                            await api.knockBackToken([t], 3, { triggeringToken: parent, actionName: 'Tempest Drone', title: 'TEMPEST DRONE: KNOCKBACK', description: 'Knocked 3 spaces directly away from the drone.' });
                                        }
                                    });
                                }
                            },
                            {
                                mode: 'TARGET_TURN_START',
                                function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (token.id === parent.id || token.actor?.type === 'deployable') return;
                                    await api.executeSaveVsEffect([token], {
                                        stat: 'HULL', title: 'Tempest Drone', origin: parent, against: ['knockback'],
                                        onFail: async (t) => {
                                            await api.executeDamageRoll(parent, [t], 4, 'Energy', 'Tempest Drone');
                                            await api.knockBackToken([t], 3, { triggeringToken: parent, actionName: 'Tempest Drone', title: 'TEMPEST DRONE: KNOCKBACK', description: 'Knocked 3 spaces directly away from the drone.' });
                                        }
                                    });
                                }
                            }
                        ]
                    });
                    await card(reactorToken.actor, 'TEMPEST DRONE', `<b>${reactorToken.name}</b> deploys a tempest drone: anyone who starts a turn adjacent or first moves adjacent in a round makes a <b>Hull save</b> or takes <b>4 energy</b> and is knocked back 3.`, 'wind');
                }
            }]
        },
        'ms_assassin_drone': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [{
                comments: 'Assassin Drone: Blast 2 area and Area Denial reminder',
                triggers: ['onDeploy'],
                triggerSelf: true, triggerOther: false, onlyOnSourceMatch: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    return inst && !item.system?.destroyed && !item.system?.disabled && !!data.deployedTokens?.length;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await card(reactorToken.actor, 'ASSASSIN DRONE', `Mark a <b>Blast 2</b> area within line of sight and Sensors. <b>Area Denial</b> (reaction, any number of times a round): when a hostile in the area triggers it, make a ranged attack with the drone, +${Number(reactorToken.actor?.system?.grit ?? reactorToken.actor?.system?.pilot?.value?.system?.grit) || 0} (Grit) to the roll, for <b>3 kinetic</b>.`, 'crosshairs');
                }
            }]
        },
        'mw_annihilation_nexus': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [
                {
                    comments: 'Annihilation Nexus: note the attack for the secondary attack',
                    triggers: ['onHit', 'onMiss'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.id === item.id && !/secondary/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (!(await a.consumeOncePerTurn(reactorToken, 'hydra_nexus_mark'))) return;
                        await a.addActorFlags(reactorToken.actor, { [NEXUS]: game.combat?.round ?? 0 });
                    }
                },
                {
                    comments: 'Annihilation Nexus: secondary attack reminder at the start of your next turn',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const r = a.getActorFlags(reactorToken.actor, 'hydraAnnihilationFired');
                        return r !== undefined && r !== null && r !== false;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [NEXUS]: true });
                        await card(reactorToken.actor, 'ANNIHILATION NEXUS', 'You attacked with the Annihilation Nexus last turn: you can make the <b>secondary attack</b> as a protocol (no bonus damage), centered on you or a drone within Sensors.', 'radiation');
                    }
                }
            ]
        },
    });
}
