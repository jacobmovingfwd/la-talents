// IPS-N Nelson license automations. [beta]
// Frame: traits and core
//  Momentum: 1/round, after you Boost, your next melee attack deals +1d6 bonus damage on hit.
//  Skirmisher: after you attack, you're offered a free 1-space move that ignores engagement and provokes no
//    reactions (not while Immobilized or Slowed). 4 spaces while Engage Drive is on.
//  Engage Drive (core): Skirmisher moves 4 spaces for the rest of the scene.
// Gear: LL1-3
//  Bulwark Mods (LL1): ignore difficult terrain.
//  War Pike (LL1): Knockback and Thrown are Lancer tags.
//  Armor-Lock Plating (LL2): Bracing gives +1 difficulty against you and Prone immunity until the end of your next turn.
//  Thermal Charge (LL2, mod): on a hit with the modded weapon, you're offered to expend a charge for +1d6 explosive.
//  Ramjet (LL3): until the start of your next turn, +2 spaces on Boost and Knockback +2 on melee attacks. The
//    straight-line movement restriction is a table ruling.
//  Power Knuckles (LL3): on a crit, Hull save or knocked Prone.
// Bulwark Mods, Armor-Lock Plating and Ramjet moved here from systems/ with their bonus ids unchanged.

import { card } from '../common.js';
import { statusOn } from '../helpers/actors.js';
import { syncSystemBonuses } from '../helpers/bonuses.js';
import { useFrame, weaponHit, saveOrStatus } from '../helpers/reactions.js';

const FRAME = 'mf_nelson';
const LABEL = 'License: Nelson';
const ALP_DIFF_ID = 'sys-armor-lock-difficulty';
const ALP_PRONE_ID = 'sys-armor-lock-prone';
const RAMJET_BOOST = 'sys-ramjet-boost';
const RAMJET_KNOCK = 'sys-ramjet-knockback';
const MOMENTUM_ID = 'nelson-momentum';
const DRIVE = 'nelsonEngageDrive';

// Constant bonuses while the system is installed and working.
const SYSTEMS = [
    {
        lid: 'ms_bulwark_mods',
        bonuses: [{ id: 'sys-bulwark-mods', name: 'Bulwark Mods', type: 'immunity', subtype: 'terrain' }]
    }
];

export async function syncNelsonMech(api, mech) {
    return syncSystemBonuses(api, mech, SYSTEMS);
}

export function registerNelson(api) {
    api.registerDefaultItemReactions({
        'ms_armor_lock_plating': {
            category: 'License: Nelson',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Armor-Lock Plating: Bracing grants +1 difficulty against you and Prone immunity until the end of your following turn',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return String(data.actionName ?? '').toLowerCase() === 'brace';
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const actor = reactorToken.actor;
                    await a.removeGlobalBonus(actor, (b) => b?.id === ALP_DIFF_ID || b?.id === ALP_PRONE_ID);
                    const opts = { duration: 'end', durationTurns: 1, origin: reactorToken };
                    await a.addGlobalBonus(actor, { id: ALP_DIFF_ID, name: 'Armor-Lock Plating (+1 difficulty against you)', type: 'difficulty', val: 1, rollTypes: ['attack'], applyToTargetter: true }, opts);
                    await a.addGlobalBonus(actor, { id: ALP_PRONE_ID, name: 'Armor-Lock Plating (immune to Prone)', type: 'immunity', subtype: 'effect', effects: ['Prone'] }, opts);
                    await card(actor, 'ARMOR-LOCK PLATING', `<b>${reactorToken.name}</b> locks down until the end of their next turn: attacks against them get <b>+1 difficulty</b> and they can't be knocked <b>Prone</b>. Also ended: any grapples on them. Table rulings: can't fail Agility or Hull saves or contested checks, immune to Knockback, Grapple and forced movement by anything smaller than Size 5. The system's 2 Heat is not applied automatically.`, 'lock');
                }
            }]
        },

        'ms_ramjet': {
            category: 'License: Nelson',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Ramjet: +2 Boost and melee Knockback 2 until the start of your next turn',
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
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === RAMJET_BOOST || b?.id === RAMJET_KNOCK);
                    const opts = { duration: 'start', durationTurns: 1, origin: reactorToken };
                    await a.addGlobalBonus(reactorToken.actor, { id: RAMJET_BOOST, name: 'Ramjet (+2 Boost)', type: 'movement_extra', subtype: 'boost', val: 2 }, opts);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: RAMJET_KNOCK, name: 'Ramjet (Knockback 2)', type: 'tag', tagId: 'tg_knockback', tagName: 'Knockback', tagMode: 'add', val: 2,
                        rollTypes: ['attack'],
                        condition: (state) => {
                            const w = state?.item;
                            if (!w) return true; // Ram, Grapple and other basic melee attacks
                            return w.type === 'mech_weapon' && String(w.system?.active_profile?.type ?? w.system?.type ?? '').toUpperCase() === 'MELEE';
                        }
                    }, opts);
                    await card(reactorToken.actor, 'RAMJET', `<b>${reactorToken.name}</b> lights the ramjet until the start of their next turn: <b>+2 spaces</b> on Boost and melee attacks gain <b>Knockback 2</b>. Table ruling: you must move your full Speed in a straight line.`, 'rocket');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Momentum: after a Boost, +1d6 on your next melee hit (1/round)',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return /^boost$/i.test(String(data.actionName ?? '').trim());
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (!(await a.consumeOncePerRound(reactorToken, 'nelson-momentum'))) return;
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: MOMENTUM_ID, name: 'Momentum (+1d6 melee)', type: 'damage', damageMode: 'add',
                            damage: [{ type: 'Variable', val: '1d6' }], rollTypes: ['damage'], uses: 1, consumeOnUsage: true,
                            condition: (state) => {
                                const w = state?.item;
                                const t = String(w?.system?.active_profile?.type ?? w?.system?.type ?? '').toUpperCase();
                                return !!w && w.type === 'mech_weapon' && t === 'MELEE';
                            }
                        }, { duration: 'end', durationTurns: 1, origin: reactorToken, refresh: true });
                        await card(reactorToken.actor, 'MOMENTUM', `<b>${reactorToken.name}</b> builds momentum: the next melee hit deals <b>+1d6</b> bonus damage.`, 'angle-double-right');
                    }
                },
                {
                    comments: 'Skirmisher: free 1-space move after attacking (4 with Engage Drive)',
                    triggers: ['onAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        a.afterFlow(data, async () => {
                            if (statusOn(reactorToken.actor, 'immobilized') || statusOn(reactorToken.actor, 'slow')) return;
                            const n = a.getActorFlags(reactorToken.actor, DRIVE) ? 4 : 1;
                            await a.moveTokenRuler(reactorToken, {
                                free: true, disengage: true, range: n, title: n > 1 ? 'EMPOWERED SKIRMISHER' : 'SKIRMISHER',
                                description: `Move up to ${n} space${n > 1 ? 's' : ''} in any direction. Ignores engagement and provokes no reactions. Cancel to stay put.`
                            });
                        });
                    }
                },
                useFrame({
                    comments: 'Engage Drive: Skirmisher moves 4 spaces for the scene',
                    action: /engage drive/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [DRIVE]: true });
                        await card(token.actor, 'ENGAGE DRIVE', `<b>${token.name}</b> dumps its stored charge: Skirmisher moves <b>4 spaces</b> for the rest of the scene.`, 'tachometer-alt');
                    }
                }),
                {
                    comments: 'Engage Drive: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'nelsonEngageDrive');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [DRIVE]: true });
                    }
                }
            ]
        },

        'wm_thermal_charge': {
            category: LABEL,
            itemType: 'weapon_mod',
            reactions: [{
                comments: 'Thermal Charge: expend a charge on a hit for +1d6 explosive',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (!data.weapon || item.system?.destroyed) return false;
                    if ((Number(item.system?.uses?.value) || 0) <= 0) return false;
                    const mounts = reactorToken.actor?.system?.loadout?.weapon_mounts ?? [];
                    return mounts.some(m => (m.slots ?? []).some(s => (s.weapon?.value?.id ?? s.weapon?.id) === data.weapon.id
                        && (s.mod?.value?.id ?? s.mod?.id) === item.id));
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const hits = (data.targets ?? []).map(h => h?.target ?? h).filter(t => t?.actor);
                    if (!hits.length) return;
                    a.afterFlow(data, async () => {
                        const left = Number(item.system?.uses?.value) || 0;
                        const { confirmed } = await a.askCard({
                            title: 'THERMAL CHARGE', description: `Hit with ${data.weapon.name}. Detonate a thermal charge for <b>+1d6 explosive</b> (${left} left)?`,
                            yesText: 'Detonate', noText: 'Hold', owner: reactorToken, originToken: reactorToken, item
                        });
                        if (!confirmed) return;
                        await item.update({ 'system.uses.value': left - 1 });
                        await a.executeDamageRoll(reactorToken, hits, '1d6', 'Explosive', 'Thermal Charge');
                    });
                }
            }]
        },

        'mw_power_knuckles': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Power Knuckles: on a crit, Hull save or Prone',
                crit: true,
                run: ({ a, token, hits }) => saveOrStatus(a, token, hits, { stat: 'HULL', statuses: ['prone'], title: 'Power Knuckles', duration: 'indefinite' })
            })]
        }
    });
}
