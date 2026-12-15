// IPS-N Blackbeard license automations. [beta]
//  Chain Axe (LL1): on a critical hit, the target is Shredded until the end of the current turn.
//  Bristlecrown Flechette Launcher (LL2): deals 3 kinetic instead of 1 to Grappled or Biological targets (a +2 bonus
//    for this attack only). It also ignores the ranged penalty from Engaged: a +1 Accuracy constant bonus on its
//    attacks while you're Engaged cancels the Difficulty the Lancer system adds (skipped if Combined Arms' CQB-Trained
//    already cancels it, so the two don't stack).
//  Grapple Cable (frame): after a successful Grapple against a target that isn't adjacent, the Blackbeard is pulled
//    adjacent to it. If there's no room, the grapple breaks. (Grappling at Range 5 instead of Threat 1 is on you: the
//    attack HUD may warn about range.)
//  Omni-harpoon (core): any number of characters within Range 5 and line of sight make a Hull save or take 2d6 kinetic,
//    are knocked Prone, pulled adjacent to you, and Immobilized until the end of their next turn; half damage on a save.
//  Lock/Kill Subsystem (frame): table ruling. Lancer Automations blocks Boost while grappling; ignore it for the Blackbeard.
//  Synthetic Muscle Netting (LL1): a card on Ram and Grapple showing the Size you count as against each target.
//  Exposed Reactor (frame) is handled by the Lancer system.

import { card } from '../common.js';
import { statusOn } from '../helpers/actors.js';
import { pullToward } from '../helpers/movement.js';

const FRAME = 'mf_blackbeard';
const BRISTLE = 'mw_bristlecrown_flechette_launcher';
const BRISTLE_ENGAGED_ID = 'bristlecrown-ignore-engaged';

// Self-contained on purpose: serialized by lancer-automations.
const BRISTLE_ENGAGED = {
    id: BRISTLE_ENGAGED_ID,
    name: 'Bristlecrown (ignores Engaged)',
    type: 'accuracy',
    val: 1,
    rollTypes: ['attack'],
    condition: (state) => {
        const a = state?.actor;
        if (!a || !(a.statuses?.has?.('engaged') || a.system?.statuses?.engaged)) return false;
        if (state?.item?.system?.lid !== 'mw_bristlecrown_flechette_launcher') return false;
        const ca = a.system?.pilot?.value?.items?.find(i => i.type === 'talent' && String(i.system?.lid ?? '').toLowerCase().includes('combined'));
        return !(ca && (Number(ca.system?.curr_rank) || 1) >= 2);
    }
};

// GM-side sync: the bonus sits on mechs that carry a working Bristlecrown.
export async function syncBlackbeardMech(api, mech) {
    const should = mech.items.some(i => i.type === 'mech_weapon' && i.system?.lid === BRISTLE && !i.system?.destroyed);
    const has = api.getConstantBonuses(mech).some(b => b.id === BRISTLE_ENGAGED_ID);
    if (should && !has) await api.addConstantBonus(mech, BRISTLE_ENGAGED);
    else if (!should && has) await api.removeConstantBonus(mech, BRISTLE_ENGAGED_ID);
}

export function registerBlackbeard(api) {
    api.registerDefaultItemReactions({
        'ms_synthetic_muscle_netting': {
            category: 'License: Blackbeard',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Synthetic Muscle Netting: shows the effective Size when you Ram or Grapple',
                triggers: ['onAttack'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    const n = String(data.actionName ?? '').toLowerCase();
                    return (n === 'ram' || n === 'grapple') && (data.targets ?? []).length > 0;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const own = Number(reactorToken.actor?.system?.size) || 1;
                    const verb = String(data.actionName ?? '').toLowerCase() === 'ram' ? 'Ram' : 'Grapple';
                    const fmt = (n) => n === 0.5 ? '1/2' : String(n);
                    const lines = (data.targets ?? []).map(t => t?.target ?? t).filter(Boolean).map(t => {
                        const theirs = Number(t.actor?.system?.size) || 1;
                        // Larger target: count as that Size. Same or smaller: count as at least one Size larger.
                        const effective = theirs > own ? theirs : Math.max(own < 1 ? 1 : own + 1, own);
                        const note = theirs > own ? `larger target, you count as Size ${fmt(effective)}` : `you count as at least Size ${fmt(effective)}`;
                        return `<b>${t.name}</b> (Size ${fmt(theirs)}): ${note}.`;
                    });
                    await card(reactorToken.actor, 'SYNTHETIC MUSCLE NETTING', `<b>${reactorToken.name}</b> (Size ${fmt(own)}) makes a ${verb}. You may target characters larger than you.<br>${lines.join('<br>')}`, 'dumbbell');
                }
            }]
        },

        'mw_chain_axe': {
            category: 'License: Blackbeard',
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Chain Axe: Shredded until the end of the turn on a crit',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (item.system?.destroyed || data.weapon?.id !== item.id) return false;
                    return (data.targets ?? []).some(h => h?.crit);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const crits = (data.targets ?? []).filter(h => h?.crit && h.target?.actor).map(h => h.target);
                    if (!crits.length) return;
                    await a.applyEffectsToTokens({ tokens: crits, effectNames: ['shredded'], note: 'Chain Axe', duration: { label: 'anyTurnEnd', turns: 1, rounds: 0 } });
                    await card(reactorToken.actor, 'CHAIN AXE', `Critical hit: ${crits.map(t => `<b>${t.name}</b>`).join(', ')} ${crits.length > 1 ? 'are' : 'is'} <b>Shredded</b> until the end of the current turn.`, 'cut');
                }
            }]
        },

        'mw_bristlecrown_flechette_launcher': {
            category: 'License: Blackbeard',
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Bristlecrown: 3 kinetic instead of 1 to Grappled or Biological targets',
                triggers: ['onAttack'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (item.system?.destroyed || data.weapon?.id !== item.id) return false;
                    return (data.targets ?? []).some(t => t?.actor);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const bio = (t) => t.actor?.type === 'pilot' || /biological/i.test(JSON.stringify(t.actor?.system?.tags ?? t.actor?.system?.class ?? ''));
                    const soft = (data.targets ?? []).filter(t => t?.actor && (statusOn(t.actor, 'grappled') || bio(t)));
                    if (!soft.length) return;
                    const id = `bristlecrown-${item.id}`;
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === id);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id, name: 'Bristlecrown (+2 vs Grappled or Biological)', type: 'damage', damageMode: 'add',
                        damage: [{ type: 'Kinetic', val: '2' }], rollTypes: ['damage'], itemLids: ['mw_bristlecrown_flechette_launcher'],
                        applyTo: soft.map(t => t.id)
                    }, { duration: 'indefinite', origin: reactorToken });
                    a.afterFlow(data, async () => { await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === id); });
                }
            }]
        },

        [FRAME]: {
            category: 'License: Blackbeard',
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Grapple Cable: pulled adjacent to a grappled target',
                    triggers: ['onHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        if (String(data.actionName ?? '') !== 'Grapple') return false;
                        return (data.targets ?? []).some(h => h?.target && a.getTokenDistance(reactorToken, h.target) > 1);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const far = (data.targets ?? []).map(h => h.target).filter(t => t && a.getTokenDistance(reactorToken, t) > 1);
                        a.afterFlow(data, async () => {
                            for (const t of far) {
                                await pullToward(a, reactorToken, t, 99, {
                                    source: t, item, actionName: 'Grapple', title: 'GRAPPLE CABLE',
                                    description: `${reactorToken.name} is pulled adjacent to ${t.name} by the most direct path.`
                                });
                                if (a.getTokenDistance(reactorToken, t) > 1) {
                                    await a.removeEffectsByNameFromTokens({ tokens: [t], effectNames: ['grappled'], note: 'Grapple Cable' });
                                    await card(reactorToken.actor, 'GRAPPLE CABLE', `No room next to <b>${t.name}</b> (or the pull was cancelled): the grapple breaks.`, 'link');
                                }
                            }
                        });
                    }
                },
                {
                    comments: 'Omni-harpoon: Hull save or 2d6 kinetic, Prone, pulled adjacent and Immobilized',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return data.item?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const targets = await a.chooseToken(reactorToken, {
                            title: 'OMNI-HARPOON', description: 'Choose any number of characters within Range 5 and line of sight.',
                            range: 5, count: -1, includeSelf: false
                        });
                        if (!targets?.length) return;
                        await a.executeSaveVsEffect(targets, {
                            stat: 'HULL', title: 'Omni-harpoon', origin: reactorToken, against: ['prone'],
                            halfDamageOnSave: { value: '2d6', type: 'Kinetic', title: 'Omni-harpoon' },
                            onFail: async (t) => {
                                await a.applyEffectsToTokens({ tokens: [t], effectNames: ['prone'], note: 'Omni-harpoon' });
                                await pullToward(a, t, reactorToken, 99, {
                                    item, actionName: 'Omni-harpoon', title: 'OMNI-HARPOON: PULL',
                                    description: `Pull ${t.name} adjacent to ${reactorToken.name}, or as close as possible.`
                                });
                                await a.applyEffectsToTokens({ tokens: [t], effectNames: ['immobilized'], note: 'Omni-harpoon', duration: a.untilEndOfTurn(t) });
                            }
                        });
                        await card(reactorToken.actor, 'OMNI-HARPOON', `Harpoons fly at ${targets.map(t => `<b>${t.name}</b>`).join(', ')}. Failed saves: 2d6 kinetic, Prone, pulled adjacent, Immobilized until the end of their next turn. Successful saves: half damage only.`, 'anchor');
                    }
                }
            ]
        }
    });
}
