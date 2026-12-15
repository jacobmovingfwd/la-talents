// IPS-N Vlad license automations. [beta]
// Frame: traits and core
//  Dismemberment: Immobilized from this license's own gear (Impaler Nailgun, Webjaw Snare, Charged Stake) also Shreds
//    the target for the same duration while you're in a Vlad. Immobilize from other sources is a table ruling.
//  Shrike Armor: a character within Range 3 that attacks you first takes 1 AP kinetic (3 with Tormentor Spines).
//  Tormentor Spines (core): for the rest of the scene, Resistance to all damage from within Range 3, and Shrike Armor
//    deals 3.
// Gear: LL1-3
//  Webjaw Snare (LL1): a character ending a move on an armed snare makes a Hull save or takes 1d6 AP kinetic and is
//    Immobilized (and Shredded, Dismemberment) until the snare is destroyed. A snare triggers once. Passing over it
//    mid-move is a table ruling.
//  Impact Lance (LL1): target every character in the Line yourself; you take 1 Heat per target past the first.
//  Caltrop Launcher (LL2): a Burst 1 zone within Range 5, difficult terrain for the scene; mechs take 1d3 AP explosive
//    the first time they enter it in a round or end a turn inside. (Moved from systems/.)
//  Impaler Nailgun (LL2): on a hit, Hull save or Immobilized until the end of the target's next turn.
//  Charged Stake (LL3): an adjacent character makes a Hull save or takes 1d6 AP energy and is Immobilized while
//    impaled; at the end of each of their turns they take 1d6 AP energy. At the start of their turn they're offered a
//    full action Hull save to pull it out. One target at a time.
//  Combat Drill (LL3): the extra Overkill dice against Prone, Immobilized or Stunned targets are a table ruling.

import { card } from '../common.js';
import { frameLid } from '../helpers/actors.js';
import { useSystem, weaponHit, saveOrStatus } from '../helpers/reactions.js';

const FRAME = 'mf_vlad';
const LABEL = 'License: Vlad';
const FLAG_CALTROPS = 'caltropZoneIds';
const TORMENTOR = 'vladTormentor';
const TORMENT_ID = 'vlad-tormentor-resist';
const SNARES = 'vladSnares';
const STAKE = 'vladStakeTarget';

// Immobilized (and Shredded too, in a Vlad) with the given duration.
async function immobilize(a, vlad, t, note, duration) {
    const names = frameLid(vlad.actor) === FRAME ? ['immobilized', 'shredded'] : ['immobilized'];
    await a.applyEffectsToTokens({ tokens: [t], effectNames: names, note, ...(duration ? { duration } : {}) });
}

async function freeFromStake(a, vlad, t, why) {
    await a.removeActorFlags(vlad.actor, { [STAKE]: true });
    if (t) await a.removeEffectsByNameFromTokens({ tokens: [t], effectNames: ['immobilized', 'shredded'], note: 'Charged Stake' });
    await card(vlad.actor, 'CHARGED STAKE', `${t ? `<b>${t.name}</b>` : 'The target'} is free of the stake (${why}).`, 'thumbtack');
}

export function registerVlad(api) {
    api.registerDefaultItemReactions({
        'ms_caltrop_launcher': {
            category: 'License: Vlad',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Caltrop Launcher: Burst 1 zone within Range 5, difficult terrain, 1d3 AP explosive on first entry per round or turn end inside',
                triggers: ['onActivation', 'onDeploy'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return data.item?.id === item.id;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const placed = await a.placeZone(reactorToken, {
                        title: 'CALTROP LAUNCHER', type: 'Burst', size: 1, range: 5, centerLabel: 'Caltrops',
                        difficultTerrain: { movementPenalty: 1, isFlatPenalty: true },
                        hooks: {
                            entered: {
                                function: async function (template, scene, token) {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (token.actor?.type !== 'mech') return;
                                    if (!(await api.consumeOncePerRound(token, 'caltrops-' + template.id))) return;
                                    await api.executeDamageRoll(token, [token], '1d3', 'Explosive', 'Caltrop Launcher', { ap: true });
                                },
                                asGM: true
                            },
                            turnEnd: {
                                function: async function (template, scene, token) {
                                    const api = game.modules.get('lancer-automations').api;
                                    if (token.actor?.type !== 'mech') return;
                                    await api.executeDamageRoll(token, [token], '1d3', 'Explosive', 'Caltrop Launcher', { ap: true });
                                },
                                asGM: true
                            }
                        }
                    });
                    // Zones have no scene expiry; remember them so the end of the encounter (scene) clears them.
                    const ids = (placed ?? []).map(p => p?.template?.id ?? p?.id).filter(Boolean);
                    if (ids.length) {
                        let prev = [];
                        try { prev = JSON.parse(a.getActorFlags(reactorToken.actor, FLAG_CALTROPS) || '[]'); } catch (e) { /* ignore */ }
                        await a.addActorFlags(reactorToken.actor, { [FLAG_CALTROPS]: JSON.stringify([...prev, ...ids]) });
                    }
                    await card(reactorToken.actor, 'CALTROP LAUNCHER', `<b>${reactorToken.name}</b> blankets a Burst 1 area with explosive caltrops: difficult terrain for the scene, and mechs take <b>1d3 AP explosive</b> the first time they enter it in a round or end a turn inside.`, 'certificate');
                }
            },
            {
                comments: 'Caltrop Launcher: caltrops are cleared when the scene (encounter) ends',
                triggers: ['onExitCombat'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return !!a.getActorFlags(reactorToken.actor, 'caltropZoneIds');
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    let ids = [];
                    try { ids = JSON.parse(a.getActorFlags(reactorToken.actor, FLAG_CALTROPS) || '[]'); } catch (e) { /* ignore */ }
                    const live = ids.filter(id => canvas.scene.templates.get(id));
                    if (live.length) await canvas.scene.deleteEmbeddedDocuments('MeasuredTemplate', live);
                    await a.addActorFlags(reactorToken.actor, { [FLAG_CALTROPS]: '[]' });
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Shrike Armor: attackers within Range 3 take 1 AP kinetic (3 with Tormentor Spines)',
                    triggers: ['onAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        const atk = data.triggeringToken;
                        if (!atk || atk.id === reactorToken.id) return false;
                        if (!(data.targets ?? []).some(t => t?.id === reactorToken.id)) return false;
                        return a.getTokenDistance(reactorToken, atk) <= 3;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const n = a.getActorFlags(reactorToken.actor, TORMENTOR) ? 3 : 1;
                        await a.executeDamageRoll(reactorToken, [data.triggeringToken], n, 'Kinetic', 'Shrike Armor', { ap: true });
                    }
                },
                {
                    comments: 'Tormentor Spines: Resistance within Range 3 and 3-damage Shrike Armor for the scene',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && data.item?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [TORMENTOR]: true });
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: TORMENT_ID, name: 'Tormentor Spines (Resistance within Range 3)', type: 'resistance', damageTypes: ['all'],
                            applyToCondition: (target, state, reactorTok) => {
                                const api = game.modules.get('lancer-automations')?.api;
                                const d = api?.getTokenDistance(reactorTok, target);
                                return typeof d === 'number' && d <= 3;
                            }
                        }, { duration: 'encounter', origin: reactorToken });
                        await card(reactorToken.actor, 'TORMENTOR SPINES', `<b>${reactorToken.name}</b> extends its spines: Resistance to all damage from within Range 3, and Shrike Armor deals <b>3 AP kinetic</b>, for the rest of the scene.`, 'skull');
                    }
                },
                {
                    comments: 'Tormentor Spines: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'vladTormentor');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [TORMENTOR]: true });
                    }
                }
            ]
        },

        'ms_webjaw_snare': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Webjaw Snare: remember each snare placed',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.item?.id === item.id && (data.deployedTokens ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const ids = (data.deployedTokens ?? []).map(d => (d?.document ?? d)?.id).filter(Boolean);
                        const live = (a.getActorFlags(reactorToken.actor, SNARES) ?? []).filter(id => canvas.tokens.get(id));
                        await a.addActorFlags(reactorToken.actor, { [SNARES]: [...live, ...ids] });
                    }
                },
                {
                    comments: 'Webjaw Snare: a character ending a move on it makes a Hull save or is caught',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const ids = a.getActorFlags(reactorToken.actor, 'vladSnares') ?? [];
                        const mover = data.triggeringToken;
                        if (!ids.length || !mover?.actor || mover.actor.type === 'deployable') return false;
                        return ids.some(id => { const s = canvas.tokens.get(id); return s && a.getTokenDistance(s, mover) === 0; });
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const mover = data.triggeringToken;
                        const ids = a.getActorFlags(reactorToken.actor, SNARES) ?? [];
                        const snare = ids.map(id => canvas.tokens.get(id)).find(s => s && a.getTokenDistance(s, mover) === 0);
                        if (!snare) return;
                        await a.addActorFlags(reactorToken.actor, { [SNARES]: ids.filter(id => id !== snare.id) });
                        await saveOrStatus(a, reactorToken, [mover], {
                            stat: 'HULL', title: 'Webjaw Snare',
                            onFail: async (t) => {
                                await a.executeDamageRoll(reactorToken, [t], '1d6', 'Kinetic', 'Webjaw Snare', { ap: true });
                                await immobilize(a, reactorToken, t, 'Webjaw Snare');
                                await card(reactorToken.actor, 'WEBJAW SNARE', `<b>${t.name}</b> is caught: <b>Immobilized</b> until the snare is destroyed.`, 'spider');
                            },
                            onPass: () => card(reactorToken.actor, 'WEBJAW SNARE', `<b>${mover.name}</b> avoids the jaws.`, 'spider')
                        });
                    }
                }
            ]
        },

        'mw_impact_lance': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Impact Lance: 1 Heat per target past the first',
                triggers: ['onAttack'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return data.weapon?.id === item.id && (data.targets ?? []).length > 1;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const extra = (data.targets ?? []).length - 1;
                    a.afterFlow(data, () => a.executeDamageRoll(reactorToken, [reactorToken], extra, 'Heat', 'Impact Lance'));
                }
            }]
        },

        'mw_impaler_nailgun': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Impaler Nailgun: Hull save or Immobilized',
                run: ({ a, token, hits }) => saveOrStatus(a, token, hits, {
                    stat: 'HULL', title: 'Impaler Nailgun',
                    onFail: (t) => immobilize(a, token, t, 'Impaler Nailgun', a.untilEndOfTurn(t))
                })
            })]
        },

        'ms_charged_stake': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Charged Stake: Hull save or impaled (1d6 AP energy, Immobilized)',
                    run: async ({ a, token }) => {
                        const old = a.getActorFlags(token.actor, STAKE);
                        const picked = await a.chooseToken(token, { title: 'CHARGED STAKE', description: 'Choose an adjacent character.', range: 1, count: 1, includeSelf: false });
                        const t = picked?.[0];
                        if (!t) return;
                        if (old && old !== t.id) await freeFromStake(a, token, canvas.tokens.get(old), 'the stake was fired again');
                        await saveOrStatus(a, token, [t], {
                            stat: 'HULL', title: 'Charged Stake',
                            onFail: async (x) => {
                                await a.executeDamageRoll(token, [x], '1d6', 'Energy', 'Charged Stake', { ap: true });
                                await immobilize(a, token, x, 'Charged Stake');
                                await a.addActorFlags(token.actor, { [STAKE]: x.id });
                                await card(token.actor, 'CHARGED STAKE', `<b>${x.name}</b> is impaled: <b>Immobilized</b>, and takes 1d6 AP energy at the end of each of its turns until it pulls the stake out (Hull save, full action).`, 'thumbtack');
                            }
                        });
                    }
                }),
                {
                    comments: 'Charged Stake: 1d6 AP energy at the end of the impaled character\'s turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'vladStakeTarget');
                        return !!id && data.triggeringToken?.id === id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.executeDamageRoll(reactorToken, [data.triggeringToken], '1d6', 'Energy', 'Charged Stake', { ap: true });
                    }
                },
                {
                    comments: 'Charged Stake: the impaled character may try to pull it out',
                    triggers: ['onTurnStart'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'vladStakeTarget');
                        return !!id && data.triggeringToken?.id === id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        const { confirmed } = await a.askCard({
                            title: 'CHARGED STAKE', description: `<b>${t.name}</b> is impaled. Spend a full action to pull the stake out (Hull save)?`,
                            yesText: 'Pull it out', noText: 'Not now', owner: t, originToken: t, relatedToken: reactorToken
                        });
                        if (!confirmed) return;
                        await saveOrStatus(a, reactorToken, [t], { stat: 'HULL', title: 'Charged Stake (pull out)', onPass: (x) => freeFromStake(a, reactorToken, x, 'pulled out') });
                    }
                },
                {
                    comments: 'Charged Stake: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'vladStakeTarget');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await freeFromStake(a, reactorToken, canvas.tokens.get(a.getActorFlags(reactorToken.actor, STAKE)), 'the scene ended');
                    }
                }
            ]
        }
    });
}
