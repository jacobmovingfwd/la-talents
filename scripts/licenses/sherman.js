// HA Sherman license automations. [beta]
//  ASURA-Class NHP (LL3): moved here from systems/ with its ids and flags unchanged.
//  Redundant Systems Upgrade (LL2): the activation (which spends the charge and the quick action) opens Stabilize.
//  ZF4 SOLIDCORE (frame integrated weapon): each Stabilize adds a Charge (2 during COREBURN), up to 4, by stepping the
//    weapon's profile (1 to 4 Charges); after each attack it resets to 1 Charge; a full repair resets it too.
//  COREBURN Protocol (core): the ZF4 gains 3 Charges (max 4), Stabilize gives 2 Charges for the rest of the scene, and
//    deployables hit by the ZF4 take 10 AP energy per Charge (terrain and objects are a table ruling; a card reminds you).
//  Mathur Stop (frame): when you clear all heat, you're offered heat equal to half your Heat Cap.
//  Vent Heat (frame): Stabilizing or overheating gives you soft cover until the start of your next turn.
//  Reactor Stabilizer (LL1): offers a reroll on overheating checks; the second result stands.
//  Superior Reactor (frame) and the SOL/ANDROMEDA lasers are handled by the Lancer system.

import { card } from '../common.js';
import { itemByLid } from '../helpers/actors.js';
import { syncSystemBonuses } from '../helpers/bonuses.js';

const FRAME = 'mf_sherman';
const ZF4 = 'mw_sherman_integrated';
const COREBURN = 'shermanCoreburn';
const VENT_ID = 'sherman-vent-heat';

// Constant bonuses while the system is installed and working. Conditions are serialized: keep them self-contained.
const SYSTEMS = [
    {
        lid: 'ms_reactor_stabilizer',
        bonuses: [{ id: 'sys-reactor-stabilizer', name: 'Reactor Stabilizer', type: 'reroll', subtype: 'retry', rollTypes: ['stressRoll'] }]
    }
];

export async function syncShermanMech(api, mech) {
    return syncSystemBonuses(api, mech, SYSTEMS);
}

const chargesOf = (w) => (Number(w?.system?.selected_profile_index) || 0) + 1;
const setCharges = (w, n) => w.update({ 'system.selected_profile_index': Math.max(0, Math.min(3, n - 1)) });

async function ventHeat(a, token) {
    await a.addGlobalBonus(token.actor, {
        id: VENT_ID, name: 'Vent Heat (soft cover)', type: 'target_modifier', subtype: 'soft_cover',
        rollTypes: ['attack'], applyToTargetter: true
    }, { duration: 'start', durationTurns: 1, origin: token, refresh: true });
    await card(token.actor, 'VENT HEAT', `<b>${token.name}</b> vents: <b>soft cover</b> until the start of its next turn.`, 'cloud');
}

export function registerSherman(api) {
    api.registerDefaultItemReactions({
        'ms_asura_class_nhp': {
            category: 'License: Sherman',
            itemType: 'mech_system',
            reactions: [{
                comments: 'ASURA Protocol: two extra quick actions or one extra full action',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return /asura/i.test(String(data.actionName ?? ''));
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const { confirmed } = await a.askCard({
                        title: 'ASURA PROTOCOL',
                        description: `Take <b>two additional quick actions</b> or <b>one additional full action</b> this turn?`,
                        yesText: 'Two quick', noText: 'One full', owner: reactorToken, originToken: reactorToken
                    });
                    if (confirmed) { await a.gainAction(reactorToken, 'quick'); await a.gainAction(reactorToken, 'quick'); }
                    else await a.gainAction(reactorToken, 'full');
                    await card(reactorToken.actor, 'ASURA PROTOCOL', `<b>${reactorToken.name}</b> takes ${confirmed ? 'two additional quick actions' : 'one additional full action'}. They must still obey the duplicate-action restrictions.`, 'bolt');
                }
            }]
        },

        'ms_redundant_systems_upgrade': {
            category: 'License: Sherman',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Redundant Systems Upgrade: Stabilize as a quick action',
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
                    await reactorToken.actor.beginStabilizeFlow();
                }
            }]
        },

        [ZF4]: {
            category: 'License: Sherman',
            itemType: 'mech_weapon',
            reactions: [
                {
                    comments: 'ZF4 SOLIDCORE: Stabilize adds a Charge (2 during COREBURN)',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !item.system?.destroyed && String(data.actionName ?? '').toLowerCase() === 'stabilize';
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const add = a.getActorFlags(reactorToken.actor, COREBURN) ? 2 : 1;
                        const before = chargesOf(item);
                        const after = Math.min(4, before + add);
                        if (after === before) return;
                        await setCharges(item, after);
                        await card(reactorToken.actor, 'ZF4 SOLIDCORE', `Stabilize charges the ZF4: <b>${before} → ${after} Charges</b>.`, 'battery-three-quarters');
                    }
                },
                {
                    comments: 'ZF4 SOLIDCORE: COREBURN damage to deployables hit',
                    triggers: ['onHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.id === item.id && !!a.getActorFlags(reactorToken.actor, 'shermanCoreburn');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const dmg = 10 * chargesOf(item);
                        const deps = (data.targets ?? []).map(h => h.target).filter(t => t?.actor?.type === 'deployable');
                        await card(reactorToken.actor, 'COREBURN', `Terrain, objects and deployables hit take <b>${dmg} AP energy</b> (10 per Charge).${deps.length ? '' : ' Apply it to any terrain or objects in the line.'}`, 'fire');
                        if (deps.length) a.afterFlow(data, () => a.executeDamageRoll(reactorToken, deps, dmg, 'Energy', 'COREBURN', { ap: true }));
                    }
                },
                {
                    comments: 'ZF4 SOLIDCORE: resets to 1 Charge after each attack',
                    triggers: ['onAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.id === item.id && (Number(item.system?.selected_profile_index) || 0) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        a.afterFlow(data, () => setCharges(item, 1));
                    }
                },
                {
                    comments: 'ZF4 SOLIDCORE: a full repair resets it to 1 Charge',
                    triggers: ['onFullRepair'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return (Number(item.system?.selected_profile_index) || 0) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await setCharges(item, 1);
                    }
                }
            ]
        },

        [FRAME]: {
            category: 'License: Sherman',
            itemType: 'frame',
            reactions: [
                {
                    comments: 'COREBURN Protocol: +3 Charges, Stabilize gives 2 for the scene',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return data.item?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const zf4 = itemByLid(reactorToken.actor, ZF4);
                        await a.addActorFlags(reactorToken.actor, { [COREBURN]: true });
                        let line = '';
                        if (zf4) {
                            const before = chargesOf(zf4);
                            const after = Math.min(4, before + 3);
                            await setCharges(zf4, after);
                            line = ` ZF4: <b>${before} → ${after} Charges</b>.`;
                        }
                        await card(reactorToken.actor, 'COREBURN PROTOCOL', `For the rest of the scene, Stabilize gives <b>2 Charges</b> and the ZF4 deals <b>10 AP energy per Charge</b> to terrain, objects and deployables it hits.${line}`, 'radiation');
                    }
                },
                {
                    comments: 'COREBURN Protocol: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'shermanCoreburn');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [COREBURN]: true });
                    }
                },
                {
                    comments: 'Mathur Stop: after clearing all heat, offer heat equal to half the Heat Cap',
                    triggers: ['onHeatLoss'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return (data.heatCleared ?? 0) > 0 && (data.currentHeat ?? 1) === 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const cap = Number(reactorToken.actor.system?.heat?.max) || 0;
                        const half = Math.floor(cap / 2);
                        if (!half) return;
                        const { confirmed } = await a.askCard({
                            title: 'MATHUR STOP',
                            description: `${reactorToken.name} cleared all heat. Take <b>${half} Heat</b> (half your Heat Cap) to drop straight into the Danger Zone?`,
                            yesText: `Take ${half} Heat`, noText: 'Stay cool', owner: reactorToken, originToken: reactorToken, item
                        });
                        if (!confirmed) return;
                        await reactorToken.actor.update({ 'system.heat.value': half });
                        await card(reactorToken.actor, 'MATHUR STOP', `<b>${reactorToken.name}</b> runs hot on purpose: <b>${half} Heat</b>, now in the Danger Zone.`, 'thermometer-half');
                    }
                },
                {
                    comments: 'Vent Heat: soft cover after Stabilize',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return String(data.actionName ?? '').toLowerCase() === 'stabilize';
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await ventHeat(a, reactorToken);
                    }
                },
                {
                    comments: 'Vent Heat: soft cover after overheating',
                    triggers: ['onStress'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await ventHeat(a, reactorToken);
                    }
                }
            ]
        }
    });
}
