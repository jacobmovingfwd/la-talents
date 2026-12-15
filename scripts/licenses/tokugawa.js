// HA Tokugawa license automations. [beta]
//  Plasma Gauntlet (LL3): moved here from systems/ with its ids and flags unchanged.
//  Annihilator (LL1): on a hit, a secondary attack (1d3+2 AP energy) against every other character within Burst 1 of
//    each target. The secondary attacks are basic attacks, so they don't re-trigger the Annihilator or its heat; bonus
//    damage that other effects add to them should be left off (table ruling).
//  Limit Break (frame): while Exposed, ranged weapons +5 Range, melee weapons +1 Threat, kinetic and explosive become
//    energy, and attacks deal +3 energy bonus damage (+3 burn instead in the Danger Zone, per Plasma Sheath).
//  Plasma Sheath (frame): in the Danger Zone, an attack with a weapon that deals energy turns all of the attack's
//    bonus damage into burn (other effects' bonuses too, e.g. Fusion Hemorrhage), converted just before the damage rolls.
//  Overclock (core passive): Exposed until the end of your next turn.
//  Radiance Protocol (core active): for the rest of the scene, energy weapons +5 Range (ranged) or +2 Threat (melee).
//    Stacks with Limit Break while Exposed (+10 Range, +3 Threat).
//  External Batteries (LL1): weapons that deal Energy gain +5 Range (ranged) or +1 Threat (melee); destroyed on
//    structure damage with 1d6 AP explosive damage that can't be reduced.
//  Deep Well Heat Sink (LL2): start your turn in the Danger Zone, gain Resistance to heat until end of turn.
//  Torch's tags are handled by the Lancer system.

import { card } from '../common.js';
import { syncFrameBonuses, syncSystemBonuses } from '../helpers/bonuses.js';

const DWHS_ID = 'sys-deep-well-heat-sink';

const FRAME = 'mf_tokugawa';
const RAD_RANGE = 'tok-radiance-range';
const RAD_THREAT = 'tok-radiance-threat';

// Bonus conditions are serialized: each one is self-contained.
const TABLE = [{
    frame: FRAME,
    bonuses: [
        {
            id: 'tok-limit-break-range', name: 'Limit Break (+5 Range)',
            type: 'range', rangeType: 'Range', rangeMode: 'add', val: 5,
            condition: (state, actor) => {
                const act = actor ?? state?.actor;
                const exposed = !!act?.statuses?.has?.('exposed') || !!act?.system?.statuses?.exposed;
                const w = state?.item;
                if (!exposed || !w || w.type !== 'mech_weapon') return false;
                return (w.system?.active_profile?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
            }
        },
        {
            id: 'tok-limit-break-threat', name: 'Limit Break (+1 Threat)',
            type: 'range', rangeType: 'Threat', rangeMode: 'add', val: 1,
            condition: (state, actor) => {
                const act = actor ?? state?.actor;
                const exposed = !!act?.statuses?.has?.('exposed') || !!act?.system?.statuses?.exposed;
                const w = state?.item;
                if (!exposed || !w || w.type !== 'mech_weapon') return false;
                return String(w.system?.active_profile?.type ?? w.system?.type ?? '').toUpperCase() === 'MELEE';
            }
        },
        {
            id: 'tok-limit-break-energy', name: 'Limit Break (kinetic and explosive become energy)',
            type: 'damage', damageMode: 'change_type',
            damage: [{ from: 'Kinetic', to: 'Energy' }, { from: 'Explosive', to: 'Energy' }],
            condition: (state, actor) => {
                const act = actor ?? state?.actor;
                const exposed = !!act?.statuses?.has?.('exposed') || !!act?.system?.statuses?.exposed;
                return exposed && state?.item?.type === 'mech_weapon';
            }
        },
        {
            id: 'tok-limit-break-damage', name: 'Limit Break (+3 energy)',
            type: 'damage', damageMode: 'add', damage: [{ type: 'Energy', val: '3' }], rollTypes: ['damage'],
            condition: (state, actor) => {
                const act = actor ?? state?.actor;
                const exposed = !!act?.statuses?.has?.('exposed') || !!act?.system?.statuses?.exposed;
                const h = act?.system?.heat;
                const dz = !!h && Number(h.max) > 0 && Number(h.value) >= Math.ceil(Number(h.max) / 2);
                return exposed && !dz && state?.item?.type === 'mech_weapon';
            }
        },
        {
            id: 'tok-limit-break-burn', name: 'Limit Break + Plasma Sheath (+3 burn)',
            type: 'damage', damageMode: 'add', damage: [{ type: 'Burn', val: '3' }], rollTypes: ['damage'],
            condition: (state, actor) => {
                const act = actor ?? state?.actor;
                const exposed = !!act?.statuses?.has?.('exposed') || !!act?.system?.statuses?.exposed;
                const h = act?.system?.heat;
                const dz = !!h && Number(h.max) > 0 && Number(h.value) >= Math.ceil(Number(h.max) / 2);
                return exposed && dz && state?.item?.type === 'mech_weapon';
            }
        }
    ]
}];

// External Batteries' constant bonuses while the system is installed and working.
const SYSTEMS = [
    {
        lid: 'ms_external_batteries',
        bonuses: [
            {
                id: 'sys-external-batteries-range',
                name: 'External Batteries (+5 Range)',
                type: 'range', rangeType: 'Range', rangeMode: 'add', val: 5,
                condition: (state) => {
                    const w = state?.item;
                    const p = w?.system?.active_profile;
                    if (!w || w.type !== 'mech_weapon') return false;
                    const energy = (p?.damage ?? []).some(d => String(d.type).toLowerCase() === 'energy');
                    const ranged = (p?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
                    return energy && ranged;
                }
            },
            {
                id: 'sys-external-batteries-threat',
                name: 'External Batteries (+1 Threat)',
                type: 'range', rangeType: 'Threat', rangeMode: 'add', val: 1,
                condition: (state) => {
                    const w = state?.item;
                    const p = w?.system?.active_profile;
                    if (!w || w.type !== 'mech_weapon') return false;
                    const energy = (p?.damage ?? []).some(d => String(d.type).toLowerCase() === 'energy');
                    const melee = (p?.range ?? []).some(r => String(r.type).toLowerCase() === 'threat');
                    return energy && melee;
                }
            }
        ]
    }
];

export async function syncTokugawaMech(api, mech) {
    await syncFrameBonuses(api, mech, TABLE);
    await syncSystemBonuses(api, mech, SYSTEMS);
}

// Plasma Sheath converts the bonus damage just before the damage rolls (same method as Walking Armory's
// Hellfire): by then every bonus has landed, including global bonuses such as Fusion Hemorrhage's, which an
// onPreDamage reaction runs too early to see.
function registerPlasmaSheath(api) {
    const flowSteps = game.lancer?.flowSteps;
    if (!flowSteps) {
        console.warn('la-talents | flow steps not found, Plasma Sheath not registered');
        return;
    }
    const energy = (list) => (list ?? []).some(d => String(d?.type).toLowerCase() === 'energy');
    const sheathActive = (state) => {
        const act = state?.actor, w = state?.item;
        if (!act || !w || w.type !== 'mech_weapon') return false;
        if (act.system?.loadout?.frame?.value?.system?.lid !== FRAME) return false;
        const h = act.system?.heat;
        const dz = !!h && Number(h.max) > 0 && Number(h.value) >= Math.ceil(Number(h.max) / 2);
        if (!dz) return false;
        const exposed = !!act.statuses?.has?.('exposed') || !!act.system?.statuses?.exposed;
        return exposed || energy(w.system?.active_profile?.damage) || energy(state.data?.damage);
    };
    const toBurn = (list) => { for (const d of list ?? []) if (d && String(d.type).toLowerCase() !== 'burn') d.type = 'Burn'; };
    for (const stepName of ['rollNormalDamage', 'rollCritDamage']) {
        const origStep = flowSteps.get(stepName);
        if (!origStep) continue;
        flowSteps.set(stepName, async function (state, options) {
            try {
                if (sheathActive(state) && state.data) {
                    toBurn(state.data.bonus_damage);
                    for (const t of state.data.damage_hud_data?.targets ?? []) toBurn(t.bonusDamage);
                }
            } catch (err) {
                console.warn('la-talents | Plasma Sheath bonus damage conversion failed', err);
            }
            return origStep(state, options);
        });
    }
}

export function registerTokugawa(api) {
    registerPlasmaSheath(api);
    api.registerDefaultItemReactions({
        'ms_plasma_gauntlet': {
            category: 'License: Tokugawa',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Plasma Gauntlet: Danger Zone only, Agility save or 4d6 energy and Prone',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return data.item?.id === item.id;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    if (!a.inDangerZone(reactorToken)) return ui.notifications.warn('Plasma Gauntlet can only be used in the Danger Zone.');
                    const picked = await a.chooseToken(reactorToken, { title: 'PLASMA GAUNTLET', description: 'Choose an adjacent character.', range: 1, count: 1, includeSelf: false });
                    const target = picked?.[0];
                    if (!target) return;
                    await a.executeSaveVsEffect([target], {
                        stat: 'AGI', title: 'Plasma Gauntlet', origin: reactorToken, effects: ['prone'],
                        halfDamageOnSave: { value: '4d6', type: 'Energy', title: 'Plasma Gauntlet' }
                    });
                    await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['stunned'], note: 'Plasma Gauntlet', duration: a.untilStartOfTurn(reactorToken) });
                    await card(reactorToken.actor, 'PLASMA GAUNTLET', `<b>${reactorToken.name}</b> is <b>Stunned</b> until the start of their next turn. Take <b>Heat equal to half the damage dealt</b> (before reduction) yourself.`, 'fire');
                }
            }]
        },

        'ms_deep_well_heat_sink': {
            category: 'License: Tokugawa',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Deep Well Heat Sink: Resistance to heat for the turn when you start it in the Danger Zone',
                triggers: ['onTurnStart'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return a.inDangerZone(reactorToken);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === DWHS_ID);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: DWHS_ID, name: 'Deep Well Heat Sink (Resist Heat)', type: 'resistance', damageTypes: ['Heat']
                    }, { duration: 'end', durationTurns: 0, origin: reactorToken });
                    await card(reactorToken.actor, 'DEEP WELL HEAT SINK', `<b>${reactorToken.name}</b> starts the turn in the Danger Zone: <b>Resistance to heat</b> until the end of the turn.`, 'snowflake');
                }
            }]
        },

        'ms_external_batteries': {
            category: 'License: Tokugawa',
            itemType: 'mech_system',
            reactions: [{
                comments: 'External Batteries: destroyed on structure damage, 1d6 AP explosive damage that cannot be reduced',
                triggers: ['onStructure'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    return inst && !item.system?.destroyed;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.destroyItem(item);
                    await card(reactorToken.actor, 'EXTERNAL BATTERIES', `<b>${reactorToken.name}</b> took structure damage: the External Batteries are <b>destroyed</b> and explode for <b>1d6 AP explosive</b> damage that can't be reduced.`, 'bomb');
                    await a.executeDamageRoll(reactorToken, [reactorToken], '1d6', 'Explosive', 'External Batteries', { ap: true, paracausal: true });
                }
            }]
        },

        'mw_annihilator': {
            category: 'License: Tokugawa',
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Annihilator: secondary attacks against everyone within Burst 1 of the target',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return !item.system?.destroyed && data.weapon?.id === item.id && (data.targets ?? []).some(h => h?.target);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const primary = (data.targets ?? []).map(h => h.target).filter(Boolean);
                    const ids = new Set(primary.map(t => t.id));
                    const splash = canvas.tokens.placeables.filter(t => t.actor && t.actor.type !== 'deployable' && !t.document.hidden
                        && t.id !== reactorToken.id && !ids.has(t.id)
                        && primary.some(p => a.getTokenDistance(p, t) <= 1));
                    if (!splash.length) return;
                    a.afterFlow(data, async () => {
                        await card(reactorToken.actor, 'ANNIHILATOR', `The blast spreads: secondary attacks against ${splash.map(t => `<b>${t.name}</b>`).join(', ')} (1d3+2 AP energy, no bonus damage).`, 'sun');
                        await a.executeBasicAttack(reactorToken.actor, {
                            title: 'Annihilator (secondary)', attack_type: 'Ranged', targets: splash,
                            damage: [{ type: 'Energy', val: '1d3+2' }], tags: [{ lid: 'tg_ap' }],
                            fxItem: item, fxSourceToken: primary[0]
                        }, { annihilatorSecondary: true });
                    });
                }
            }]
        },

        [FRAME]: {
            category: 'License: Tokugawa',
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Overclock: Exposed until the end of your next turn',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return data.item?.id === item.id && /overclock/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['exposed'], note: 'Overclock', duration: a.untilEndOfTurn(reactorToken) });
                        await card(reactorToken.actor, 'OVERCLOCK', `<b>${reactorToken.name}</b> is <b>Exposed</b> until the end of its next turn: Limit Break is live.`, 'tachometer-alt');
                    }
                },
                {
                    comments: 'Radiance Protocol: energy weapons +5 Range or +2 Threat for the scene',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return data.item?.id === item.id && !/overclock/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const opts = { duration: 'encounter', origin: reactorToken, refresh: true };
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: RAD_RANGE, name: 'Radiance (+5 Range)', type: 'range', rangeType: 'Range', rangeMode: 'add', val: 5,
                            condition: (state) => {
                                const w = state?.item, p = w?.system?.active_profile;
                                if (!w || w.type !== 'mech_weapon') return false;
                                return (p?.damage ?? []).some(d => String(d.type).toLowerCase() === 'energy')
                                    && (p?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
                            }
                        }, opts);
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: RAD_THREAT, name: 'Radiance (+2 Threat)', type: 'range', rangeType: 'Threat', rangeMode: 'add', val: 2,
                            condition: (state) => {
                                const w = state?.item, p = w?.system?.active_profile;
                                if (!w || w.type !== 'mech_weapon') return false;
                                return (p?.damage ?? []).some(d => String(d.type).toLowerCase() === 'energy')
                                    && String(p?.type ?? w.system?.type ?? '').toUpperCase() === 'MELEE';
                            }
                        }, opts);
                        await card(reactorToken.actor, 'RADIANCE PROTOCOL', `For the rest of the scene, energy weapons gain <b>+5 Range</b> (ranged) or <b>+2 Threat</b> (melee). While Exposed, Limit Break stacks on top.`, 'sun');
                    }
                }
            ]
        }
    });
}
