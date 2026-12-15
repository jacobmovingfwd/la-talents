// IPS-N Raleigh license automations. [beta]
// Frame: traits and core
//  Full Metal Jacket: at the end of a turn in which you made no attacks, you're offered to reload all Loading
//    weapons. (Forced saves aren't tracked: decline if you forced one.)
//  Shielded Magazines: attacking while Jammed is a table ruling.
//  Thunder God (core): the M35 Mjolnir starts empty and chambers 2 rounds (max 6) at the end of each turn you didn't
//    fire it. Firing it deals 4 kinetic per round; 4 or more rounds make it AP and Shred targets it hits until the end
//    of their next turn. The chambers empty when you fire, and at the end of the scene.
//  The Mjolnir's free shot after a reload is a table ruling.
// Gear: LL1-3
//  BB Breach/Blast Charges (LL1): Thermal Grenade (Blast 1 within Range 5, Agility save or 1d6 energy, half on a
//    save) and the Breaching Charge's Detonate (Burst 1, Agility save or 2d6 AP explosive, half on a save). The 10
//    and 30 AP against objects and terrain are table rulings.
//  Hand Cannon (LL1), Bolt Thrower (LL2), Kinetic Hammer (LL3): Loading and Reliable are Lancer tags.
//  "Roland" Chamber (LL2): after a reload, your next Loading weapon attack deals +1d6 explosive on hit. (Moved from
//    systems/; the Prone save is a table ruling.)
//  UNCLE-Class Comp/Con (LL3, mod): 1/turn, UNCLE attacks with the modded weapon as a free action at +2 difficulty.
//    Not reusing a weapon already fired this turn is a table ruling.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_raleigh';
const LABEL = 'License: Raleigh';
const MJOLNIR = 'mw_raleigh_integrated';
const ROLAND_ID = 'sys-roland-chamber';
const ATTACKED = 'raleighAttackedThisTurn';
const THUNDER = 'raleighThunderGod';   // rounds chambered, while Thunder God is on
const FIRED = 'raleighMjolnirFired';

const isLoading = (w) => (w?.system?.tags ?? []).some(t => t?.is_loading || t?.lid === 'tg_loading');

async function areaSave(a, token, { title, dmg, type, center, radius, ap }) {
    const targets = center ? charactersNear(a, center, radius).filter(t => t.id !== center.id) : (await a.chooseToken(token, {
        title: title.toUpperCase(), description: 'Select every character in the Blast 1 area.', range: 6, count: 99, includeSelf: true
    })) ?? [];
    if (!targets.length) return card(token.actor, title.toUpperCase(), 'No characters caught in the blast.', 'bomb');
    await a.executeSaveVsEffect(targets, {
        stat: 'AGI', title, origin: token,
        halfDamageOnSave: { value: dmg, type, title, ...(ap ? { ap: true } : {}) }
    });
}

export function registerRaleigh(api) {
    api.registerDefaultItemReactions({
        'ms_roland_chamber': {
            category: 'License: Raleigh',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Roland Chamber: after a reload, your next Loading weapon attack deals +1d6 explosive on hit',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return String(data.actionName ?? '').toLowerCase() === 'reload';
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === ROLAND_ID);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: ROLAND_ID, name: 'Roland Chamber (+1d6 explosive)', type: 'damage', damageMode: 'add',
                        damage: [{ type: 'Explosive', val: '1d6' }], rollTypes: ['damage'],
                        uses: 1, consumeOnUsage: true,
                        condition: (state) => {
                            const w = state?.item;
                            return !!w && w.type === 'mech_weapon' && (w.system?.tags ?? []).some(t => t?.is_loading || t?.lid === 'tg_loading');
                        }
                    }, { duration: 'indefinite', origin: reactorToken });
                    await card(reactorToken.actor, 'ROLAND CHAMBER', `<b>${reactorToken.name}</b> reloaded: the next Loading weapon attack deals <b>+1d6 explosive</b> on hit. Targets must pass a Hull save or be knocked Prone (table ruling).`, 'bomb');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Full Metal Jacket / Thunder God: track attacks and Mjolnir shots this turn',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const set = { [ATTACKED]: true };
                        if (data.weapon?.system?.lid === MJOLNIR) set[FIRED] = true;
                        await a.addActorFlags(reactorToken.actor, set);
                    }
                },
                {
                    comments: 'Full Metal Jacket: reload all Loading weapons at the end of a turn with no attacks; Thunder God chambers 2 rounds',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const actor = reactorToken.actor;
                        const attacked = !!a.getActorFlags(actor, ATTACKED);
                        const fired = !!a.getActorFlags(actor, FIRED);
                        await a.removeActorFlags(actor, { [ATTACKED]: true, [FIRED]: true });
                        const rounds = a.getActorFlags(actor, THUNDER);
                        if (typeof rounds === 'number' && !fired && rounds < 6) {
                            const n = Math.min(6, rounds + 2);
                            await a.addActorFlags(actor, { [THUNDER]: n });
                            await card(actor, 'THUNDER GOD', `The M35 Mjolnir chambers 2 rounds: <b>${n}/6</b>.`, 'bolt');
                        }
                        if (attacked) return;
                        const empty = actor.items.filter(w => w.type === 'mech_weapon' && isLoading(w) && !w.system?.loaded && !w.system?.destroyed);
                        if (!empty.length) return;
                        const { confirmed } = await a.askCard({
                            title: 'FULL METAL JACKET',
                            description: `No attacks this turn. Reload ${empty.map(w => `<b>${w.name}</b>`).join(', ')} as a free action? (Decline if you forced a save.)`,
                            yesText: 'Reload all', noText: 'Skip', owner: reactorToken, originToken: reactorToken, item
                        });
                        if (!confirmed) return;
                        for (const w of empty) await w.update({ 'system.loaded': true });
                        await card(actor, 'FULL METAL JACKET', `<b>${reactorToken.name}</b> reloads all Loading weapons.`, 'redo');
                    }
                },
                useFrame({
                    comments: 'Thunder God: start chambering the Mjolnir for the scene',
                    action: /thunder god/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [THUNDER]: 0 });
                        await card(token.actor, 'THUNDER GOD', `<b>${token.name}</b> spins up the M35 Mjolnir with empty chambers. It loads 2 rounds at the end of each turn you don't fire it (max 6); firing deals 4 kinetic per round, AP and Shred at 4+.`, 'bolt');
                    }
                }),
                {
                    comments: 'Thunder God: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return a.getActorFlags(reactorToken.actor, 'raleighThunderGod') !== undefined && a.getActorFlags(reactorToken.actor, 'raleighThunderGod') !== null;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [THUNDER]: true, [ATTACKED]: true, [FIRED]: true });
                    }
                }
            ]
        },

        [MJOLNIR]: {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [
                {
                    comments: 'Thunder God: 4 kinetic per chambered round (AP at 4+)',
                    triggers: ['onPreDamage'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.id === item.id && typeof a.getActorFlags(reactorToken.actor, 'raleighThunderGod') === 'number';
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const n = a.getActorFlags(reactorToken.actor, THUNDER);
                        const fd = data.flowState?.data;
                        if (!fd) return;
                        fd.damage = [{ type: 'Kinetic', val: String(4 * n) }];
                        if (n >= 4) fd.ap = true;
                    }
                },
                {
                    comments: 'Thunder God: 4+ rounds Shred targets hit; the chambers empty',
                    triggers: ['onAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.id === item.id && typeof a.getActorFlags(reactorToken.actor, 'raleighThunderGod') === 'number';
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const n = a.getActorFlags(reactorToken.actor, THUNDER);
                        const run = async () => {
                            await a.addActorFlags(reactorToken.actor, { [THUNDER]: 0, [FIRED]: true });
                            const hits = (data.flowState?.data?.hit_results ?? []).filter(h => h?.hit).map(h => h.target).filter(t => t?.actor);
                            if (n >= 4 && hits.length) {
                                for (const t of hits) await a.applyEffectsToTokens({ tokens: [t], effectNames: ['shredded'], note: 'Thunder God', duration: a.untilEndOfTurn(t) });
                            }
                            await card(reactorToken.actor, 'THUNDER GOD', `All <b>${n}</b> chambers fire: ${4 * n} kinetic${n >= 4 ? ', AP, and targets hit are <b>Shredded</b> until the end of their next turn' : ''}. Chambers empty.`, 'bolt');
                        };
                        if (!a.afterFlow(data, run)) await run();
                    }
                }
            ]
        },

        'ms_bb_breach_blast_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Thermal Grenade: Blast 1, Agility save or 1d6 energy (half on a save)',
                    action: /thermal/i,
                    run: ({ a, token }) => areaSave(a, token, { title: 'Thermal Grenade', dmg: '1d6', type: 'Energy' })
                }),
                {
                    comments: 'Breaching Charge: Detonate, Burst 1, Agility save or 2d6 AP explosive (half on a save)',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!/detonate/i.test(String(data.actionName ?? ''))) return false;
                        const t = data.triggeringToken;
                        if (/breach/i.test(String(data.deployable?.actor?.name ?? ''))) return t?.id === reactorToken.id;
                        return !!t && t.actor?.type === 'deployable' && /breach/i.test(String(t.name ?? '')) && t.actor?.isOwner && reactorToken.actor?.isOwner;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        let charge = data.triggeringToken?.actor?.type === 'deployable' ? data.triggeringToken : null;
                        if (!charge) {
                            const all = data.deployable?.actor?.getActiveTokens?.() ?? [];
                            charge = all.length > 1 ? (await a.chooseToken(reactorToken, { title: 'BREACHING CHARGE', description: 'Which charge detonates?', count: 1, filter: (x) => all.some(y => y.id === x.id) }))?.[0] : all[0];
                        }
                        if (!charge) return;
                        await areaSave(a, reactorToken, { title: 'Breaching Charge', dmg: '2d6', type: 'Explosive', center: charge, radius: 1, ap: true });
                        await a.removeDeployableToken(charge);
                    }
                }
            ]
        },

        'wm_uncle_class_comp_con': {
            category: LABEL,
            itemType: 'weapon_mod',
            reactions: [{
                comments: 'UNCLE: 1/turn free attack with the modded weapon at +2 difficulty',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return data.item?.id === item.id && !item.system?.destroyed;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const mounts = reactorToken.actor.system?.loadout?.weapon_mounts ?? [];
                    const slot = mounts.flatMap(m => m.slots ?? []).find(s => (s.mod?.value?.id ?? s.mod?.id) === item.id);
                    const w = slot?.weapon?.value;
                    if (!w) return ui.notifications.warn('UNCLE isn\'t fitted to a weapon.');
                    if (!(await a.consumeOncePerTurn(reactorToken, 'raleigh_uncle'))) return ui.notifications.warn('UNCLE has already attacked this turn.');
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: 'raleigh-uncle', name: 'UNCLE (+2 difficulty)', type: 'difficulty', val: 2, rollTypes: ['attack'],
                        itemLids: [w.system?.lid], uses: 1, consumeOnUsage: true
                    }, { duration: 'end', durationTurns: 0, origin: reactorToken, refresh: true });
                    await card(reactorToken.actor, 'UNCLE', `UNCLE takes the <b>${w.name}</b>: attack with it now as a free action at <b>+2 difficulty</b>. It can't be used again until the start of your next turn.`, 'robot');
                }
            }]
        }
    });
}
