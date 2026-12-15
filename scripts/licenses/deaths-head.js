// SSC Death's Head license automations. [beta]
// Frame: traits and core
//  Neurolink: 1/round you're offered a reroll on a ranged attack roll; the second result stands.
//  Perfected Targeting is applied by the Lancer system.
//  Neural Shunt (core): for the rest of the scene you have Mark for Death (full action) and Cease Focus (protocol).
//    Mark for Death: focus on a character within Range 30 and beyond Range 5. While focusing you're Immobilized and
//    can't take reactions, and your ranged crits against them deal bonus damage by weapon size (Auxiliary 1d6, Main
//    2d6, Heavy or larger 3d6) unless they're within Range 5. The "not in cover" condition is a table ruling (the card
//    reminds you). One target at a time.
// Gear: LL1-3
//  High-Stress Mag Clamps (LL1): you climb without the Speed penalty (Climber). Falling when Prone is a table ruling.
//  Tracking Bug (LL1): on a tech hit, you ignore the target's Invisible for the rest of the scene and a card notes
//    they can't Hide and you know their location, HP, Structure and Speed. Removing it (Engineering check, quick
//    action) is a table ruling.
//  Core Siphon (LL2): +1 Accuracy on your first attack this turn, +1 difficulty on the rest. (Moved from systems/.)
//  Vulture DMR (LL2), Railgun (LL3): Lancer tags.
//  Kinetic Compensator (LL3): a missed ranged attack gives your next ranged attack +1 Accuracy. (Moved from systems/.)

import { card } from '../common.js';
import { syncFrameBonuses, syncSystemBonuses } from '../helpers/bonuses.js';
import { useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_deaths_head';
const LABEL = 'License: Death’s Head';
const KC_ID = 'sys-kinetic-compensator';
const SIPHON_ACC = 'sys-core-siphon-accuracy';
const SIPHON_DIFF = 'sys-core-siphon-difficulty';
const FLAG_SIPHON = 'coreSiphonArmed';
const MARK = 'dhMarkForDeath';
const SHUNT = 'dhNeuralShunt';
const bugId = (t) => `dh-tracking-bug:${t.id}`;

const TABLE = [{
    frame: FRAME,
    bonuses: [{
        id: 'dh-neurolink', name: 'Neurolink (reroll a ranged attack)', type: 'reroll', subtype: 'retry', rollTypes: ['attackRoll'], frequency: 'round',
        condition: (state) => {
            const w = state?.item;
            const t = String(w?.system?.active_profile?.type ?? w?.system?.type ?? '').toUpperCase();
            return !!w && w.type === 'mech_weapon' && t !== 'MELEE';
        }
    }]
}];

const SYSTEMS = [{
    lid: 'ms_high_stress_mag_clamps',
    bonuses: [{ id: 'dh-mag-clamps', name: 'High-Stress Mag Clamps', type: 'movement', subtype: 'climber' }]
}];

export async function syncDeathsHeadMech(api, mech) {
    await syncFrameBonuses(api, mech, TABLE);
    await syncSystemBonuses(api, mech, SYSTEMS);
}

const sizeDice = (w) => {
    const s = String(w?.system?.size ?? '').toLowerCase();
    if (s.startsWith('aux')) return '1d6';
    if (s.startsWith('main')) return '2d6';
    return '3d6';
};

async function ceaseFocus(a, token, why) {
    if (!a.getActorFlags(token.actor, MARK)) return;
    await a.removeActorFlags(token.actor, { [MARK]: true });
    await a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Mark for Death' });
    await card(token.actor, 'MARK FOR DEATH', `<b>${token.name}</b> ceases focus (${why}).`, 'eye-slash');
}

export function registerDeathsHead(api) {
    api.registerDefaultItemReactions({
        'ms_core_siphon': {
            category: 'License: Death’s Head',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Core Siphon: arm +1 Accuracy for the first attack this turn',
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
                        await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === SIPHON_ACC || b?.id === SIPHON_DIFF);
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: SIPHON_ACC, name: 'Core Siphon (+1 Accuracy)', type: 'accuracy', val: 1, rollTypes: ['attack'],
                            uses: 1, consumeOnUsage: true
                        }, { duration: 'end', durationTurns: 0, origin: reactorToken });
                        await a.addActorFlags(reactorToken.actor, { [FLAG_SIPHON]: true });
                        await card(reactorToken.actor, 'CORE SIPHON', `<b>${reactorToken.name}</b>: <b>+1 Accuracy</b> on the first attack roll this turn, then <b>+1 difficulty</b> on every other attack until the end of the turn.`, 'bolt');
                    }
                },
                {
                    comments: 'Core Siphon: after the first attack, +1 difficulty on the rest of the turn',
                    triggers: ['onAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'coreSiphonArmed');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [FLAG_SIPHON]: true });
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: SIPHON_DIFF, name: 'Core Siphon (+1 difficulty)', type: 'difficulty', val: 1, rollTypes: ['attack']
                        }, { duration: 'end', durationTurns: 0, origin: reactorToken });
                    }
                }
            ]
        },

        'ms_kinetic_compensator': {
            category: 'License: Death’s Head',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Kinetic Compensator: +1 Accuracy on your next ranged attack after a ranged miss',
                triggers: ['onMiss'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    const w = data.weapon;
                    return !!w && w.type === 'mech_weapon' && (w.system?.active_profile?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === KC_ID);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: KC_ID, name: 'Kinetic Compensator +1', type: 'accuracy', val: 1, rollTypes: ['attack'],
                        uses: 1, consumeOnUsage: true,
                        condition: (state) => {
                            const w = state?.item;
                            return !!w && w.type === 'mech_weapon' && (w.system?.active_profile?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
                        }
                    }, { duration: 'indefinite', origin: reactorToken });
                    await card(reactorToken.actor, 'KINETIC COMPENSATOR', `<b>${reactorToken.name}</b> missed: the next ranged attack gains <b>+1 Accuracy</b>.`, 'crosshairs');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Mark for Death: focus on a character beyond Range 5',
                    action: /mark for death/i,
                    run: async ({ a, token }) => {
                        const picked = await a.chooseToken(token, {
                            title: 'MARK FOR DEATH', description: 'Choose a character within Range 30 but further than Range 5.', range: 30, count: 1, includeSelf: false,
                            filter: (t) => a.getTokenDistance(token, t) > 5, filterWarning: 'Must be further than Range 5'
                        });
                        const t = picked?.[0];
                        if (!t) return;
                        await ceaseFocus(a, token, 'new target');
                        await a.addActorFlags(token.actor, { [MARK]: t.id });
                        await a.applyEffectsToTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Mark for Death', duration: { label: 'encounter' } });
                        await a.setReaction(token, false);
                        await card(token.actor, 'MARK FOR DEATH', `<b>${token.name}</b> focuses on <b>${t.name}</b>: Immobilized and no reactions while focusing. Ranged crits against them deal bonus damage by weapon size while they're beyond Range 5 and <b>not in cover</b>.`, 'crosshairs');
                    }
                }),
                useFrame({
                    comments: 'Cease Focus: end Mark for Death',
                    action: /cease focus/i,
                    run: ({ a, token }) => ceaseFocus(a, token, 'by choice')
                }),
                useFrame({
                    comments: 'Neural Shunt: Mark for Death for the rest of the scene',
                    action: /neural shunt/i,
                    core: true,
                    run: async ({ a, token, action }) => {
                        if (action && !/neural shunt/i.test(action)) return;
                        await a.addActorFlags(token.actor, { [SHUNT]: true });
                        await card(token.actor, 'NEURAL SHUNT', `<b>${token.name}</b> shunts into precognition: <b>Mark for Death</b> (full action) and <b>Cease Focus</b> (protocol) are available for the rest of the scene.`, 'brain');
                    }
                }),
                {
                    comments: 'Mark for Death: bonus damage on ranged crits against the marked target beyond Range 5',
                    triggers: ['onHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'dhMarkForDeath');
                        if (!id || !data.weapon) return false;
                        const t = String(data.weapon.system?.active_profile?.type ?? data.weapon.system?.type ?? '').toUpperCase();
                        if (t === 'MELEE') return false;
                        return (data.targets ?? []).some(h => h?.crit && h.target?.id === id && a.getTokenDistance(reactorToken, h.target) > 5);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, MARK);
                        const t = (data.targets ?? []).find(h => h?.crit && h.target?.id === id)?.target;
                        const dice = sizeDice(data.weapon);
                        a.afterFlow(data, async () => {
                            const { confirmed } = await a.askCard({
                                title: 'MARK FOR DEATH', description: `Critical hit on <b>${t.name}</b>. Is it out of cover? If so, deal <b>${dice}</b> bonus damage.`,
                                yesText: `Deal ${dice}`, noText: 'In cover', owner: reactorToken, originToken: reactorToken, relatedToken: t, item
                            });
                            if (confirmed) await a.executeDamageRoll(reactorToken, [t], dice, 'Kinetic', 'Mark for Death');
                        });
                    }
                },
                {
                    comments: 'Neural Shunt and Mark for Death: end with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'dhNeuralShunt') || !!a.getActorFlags(reactorToken.actor, 'dhMarkForDeath');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await ceaseFocus(a, reactorToken, 'the scene ended');
                        await a.removeActorFlags(reactorToken.actor, { [SHUNT]: true });
                    }
                }
            ]
        },

        'ms_tracking_bug': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [{
                comments: 'Tracking Bug: on a tech hit, ignore the target\'s Invisible for the scene',
                triggers: ['onTechHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return data.techItem?.id === item.id && (data.targets ?? []).length > 0;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    for (const t of (data.targets ?? []).map(h => h?.target).filter(x => x?.actor)) {
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: bugId(t), name: `Tracking Bug (${t.name})`, type: 'target_modifier', subtype: 'no_invisible', applyTo: [t.id]
                        }, { duration: 'encounter', origin: reactorToken });
                        await card(reactorToken.actor, 'TRACKING BUG', `<b>${t.name}</b> is bugged for the scene: ${reactorToken.name} knows its exact location, HP, Structure and Speed, it can't Hide, and its Invisible is ignored. It can remove the bug with an Engineering check (quick action).`, 'bug');
                    }
                }
            }]
        }
    });
}
