// IPS-N Lancaster license automations. [beta]
// Frame: traits and core
//  Insulated: Immunity to burn.
//  Combat Repair (full action): spend 4 Repairs to bring an adjacent destroyed mech back to 1 Structure, 1 Stress
//    and 1 HP. You must own the mech (the GM applies it otherwise; a card says what to set).
//  Redundant Systems: adjacent characters spending the Lancaster's Repairs is a table ruling.
//  Supercharger (core): your Latch Drone clamps onto an allied mech within Range 8. For the rest of the scene they get
//    +1 Accuracy and Immunity to Impaired, Jammed, Slowed, Shredded and Immobilized, and you take 1 Heat at the start
//    of each of your turns. Either of you becoming Stunned ends it. (The "from characters other than itself" nuance
//    is a table ruling.)
// Gear: LL1-3
//  Cable Winch System (LL1): attach to an adjacent character; a hostile that isn't Stunned makes a Hull save. The
//    5-space tether, towing and climbing are table rulings (a card reminds you).
//  Restock Drone (LL1): when someone activates the drone, an adjacent ally clears 1d6 heat and a condition of their
//    choice, and the drone disintegrates. Reloading a Loading weapon is left to the player.
//  MULE Harness (LL2): climbing on and riding are table rulings.
//  Whitewash Sealant Spray (LL2): a hostile makes an Agility save or is Slowed and clears all burn; an ally clears
//    all burn and is Slowed; a free space becomes difficult terrain (a card reminds you to mark it).
//  Aceso Stabilizer (LL3): an ally within Range 5 gains Overshield equal to GRIT + 4 and Impaired/Jammed immunity.
//    (Moved from systems/; its bonus id is unchanged.)
//  Cutter MkII Plasma Torch (LL3): 10 AP energy to objects and terrain is a table ruling; Heat is a Lancer tag.

import { card } from '../common.js';
import { statusOn } from '../helpers/actors.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { useFrame, useSystem, saveOrStatus, statusNextTurn } from '../helpers/reactions.js';

const FRAME = 'mf_lancaster';
const LABEL = 'License: Lancaster';
const ACESO_ID = 'sys-aceso-immunity';
const SUPER = 'lancasterSupercharged';
const superId = (lan) => `lan-supercharger:${lan.id}`;
const CONDITIONS = ['impaired', 'jammed', 'slow', 'shredded', 'immobilized', 'lockon', 'prone', 'hidden'];

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'lan-insulated', name: 'Insulated (burn)', type: 'immunity', subtype: 'damage', damageTypes: ['Burn'] }]
}];

export async function syncLancasterMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

async function endSupercharger(a, lan, why) {
    const id = a.getActorFlags(lan.actor, SUPER);
    if (!id) return;
    await a.removeActorFlags(lan.actor, { [SUPER]: true });
    const t = canvas.tokens.get(id);
    if (t?.actor) await a.removeGlobalBonus(t.actor, (b) => String(b?.id ?? '').startsWith(superId(lan)));
    await card(lan.actor, 'SUPERCHARGER', `The Latch Drone releases ${t ? `<b>${t.name}</b>` : 'its target'} (${why}).`, 'battery-empty');
}

export function registerLancaster(api) {
    api.registerDefaultItemReactions({
        'ms_aceso_stabilizer': {
            category: 'License: Lancaster',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Aceso Stabilizer: an ally within Range 5 gains Overshield (GRIT + 4) and Impaired/Jammed immunity',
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
                    const picked = await a.chooseToken(reactorToken, { title: 'ACESO STABILIZER', description: 'Choose an allied mech within Range 5.', range: 5, count: 1, includeSelf: false });
                    const target = picked?.[0];
                    if (!target) return;
                    const grit = Number(reactorToken.actor?.system?.grit ?? reactorToken.actor?.system?.pilot?.value?.system?.grit) || 0;
                    const amount = grit + 4;
                    const cur = Number(target.actor?.system?.overshield?.value) || 0;
                    await a.removeGlobalBonus(target.actor, (b) => b?.id === ACESO_ID);
                    await target.actor.update({ 'system.overshield.value': Math.max(cur, amount) });
                    await a.addGlobalBonus(target.actor, {
                        id: ACESO_ID, name: 'Aceso Stabilizer (immune to Impaired and Jammed)', type: 'immunity', subtype: 'effect', effects: ['Impaired', 'Jammed']
                    }, { duration: 'indefinite', origin: reactorToken });
                    await card(reactorToken.actor, 'ACESO STABILIZER', `<b>${target.name}</b> gains <b>${amount} Overshield</b> (GRIT ${grit} + 4) and is immune to Impaired and Jammed while it lasts. Remove the immunity bonus when the Overshield is gone.`, 'plus-square');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Combat Repair: 4 Repairs bring an adjacent destroyed mech back',
                    action: /combat repair/i,
                    run: async ({ a, token }) => {
                        const repairs = Number(token.actor.system?.repairs?.value) || 0;
                        if (repairs < 4) return ui.notifications.warn(`Combat Repair needs 4 Repairs (${token.name} has ${repairs}).`);
                        const picked = await a.chooseToken(token, {
                            title: 'COMBAT REPAIR', description: 'Choose an adjacent destroyed mech.', range: 1, count: 1, includeSelf: false,
                            filter: (t) => t.actor?.type === 'mech' && (Number(t.actor.system?.structure?.value) || 0) <= 0,
                            filterWarning: 'Needs a destroyed mech (0 Structure)'
                        });
                        const t = picked?.[0];
                        if (!t) return;
                        await token.actor.update({ 'system.repairs.value': repairs - 4 });
                        if (t.actor.isOwner) {
                            await t.actor.update({ 'system.structure.value': 1, 'system.stress.value': 1, 'system.hp.value': 1 });
                            await a.removeEffectsByNameFromTokens({ tokens: [t], effectNames: ['destroyed'], note: 'Combat Repair' });
                        }
                        await card(token.actor, 'COMBAT REPAIR', `<b>${token.name}</b> spends 4 Repairs and brings <b>${t.name}</b> back online: 1 Structure, 1 Stress, 1 HP.${t.actor.isOwner ? '' : ' GM: set those values on the mech.'}`, 'tools');
                    }
                }),
                useFrame({
                    comments: 'Supercharger: latch onto an allied mech for the scene',
                    action: /supercharger/i,
                    core: true,
                    run: async ({ a, token }) => {
                        const picked = await a.chooseToken(token, { title: 'SUPERCHARGER', description: 'Choose an allied mech within Range 8 and line of sight.', range: 8, count: 1, includeSelf: false, disposition: 'friendly', filter: (t) => t.actor?.type === 'mech' });
                        const t = picked?.[0];
                        if (!t) return;
                        await endSupercharger(a, token, 'switched target');
                        await a.addActorFlags(token.actor, { [SUPER]: t.id });
                        await a.addGlobalBonus(t.actor, { id: `${superId(token)}:acc`, name: 'Supercharger (+1 Accuracy)', type: 'accuracy', val: 1 }, { duration: 'encounter', origin: token });
                        await a.addGlobalBonus(t.actor, { id: `${superId(token)}:imm`, name: 'Supercharger (condition immunity)', type: 'immunity', subtype: 'effect', effects: ['Impaired', 'Jammed', 'Slowed', 'Shredded', 'Immobilized'] }, { duration: 'encounter', origin: token });
                        await card(token.actor, 'SUPERCHARGER', `The Latch Drone clamps onto <b>${t.name}</b>: +1 Accuracy on attacks, checks and saves, and immune to Impaired, Jammed, Slowed, Shredded and Immobilized for the scene. ${token.name} takes 1 Heat at the start of each of its turns. Stunned on either ends it.`, 'battery-full');
                    }
                }),
                {
                    comments: 'Supercharger: 1 Heat at the start of your turn',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'lancasterSupercharged');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.executeDamageRoll(reactorToken, [reactorToken], 1, 'Heat', 'Supercharger');
                    }
                },
                {
                    comments: 'Supercharger: Stunned on either character, or the end of the scene, ends it',
                    triggers: ['onStatusApplied', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'lancasterSupercharged');
                        if (!id) return false;
                        if (triggerType === 'onCombatEnd') return data.triggeringToken?.id === reactorToken.id || !data.triggeringToken;
                        const who = data.triggeringToken?.id;
                        return data.statusId === 'stunned' && (who === id || who === reactorToken.id);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await endSupercharger(a, reactorToken, triggerType === 'onCombatEnd' ? 'the scene ended' : 'Stunned');
                    }
                }
            ]
        },

        'ms_cable_winch_system': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Cable Winch System: attach to an adjacent character (Hull save if unwilling)',
                run: async ({ a, token }) => {
                    const picked = await a.chooseToken(token, { title: 'CABLE WINCH', description: 'Choose an adjacent character.', range: 1, count: 1, includeSelf: false });
                    const t = picked?.[0];
                    if (!t) return;
                    const attach = () => card(token.actor, 'CABLE WINCH', `<b>${token.name}</b> cables onto <b>${t.name}</b>: neither can move more than 5 spaces from the other. Either can tow the other (Slowed while towing). A melee or Improvised Attack hit against Evasion 10 removes the cables.`, 'link');
                    if (!a.isHostile(token, t) || statusOn(t.actor, 'stunned')) return attach();
                    await saveOrStatus(a, token, [t], {
                        stat: 'HULL', title: 'Cable Winch',
                        onFail: attach,
                        onPass: () => card(token.actor, 'CABLE WINCH', `<b>${t.name}</b> shakes off the cables.`, 'unlink')
                    });
                }
            })]
        },

        'ms_restock_drone': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [{
                comments: 'Restock Drone: an adjacent ally clears 1d6 heat and a condition; the drone disintegrates',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const n = String(data.actionName ?? '');
                    if (!/restock/i.test(n) && !/restock/i.test(String(data.deployable?.actor?.name ?? ''))) return false;
                    if (!/activate/i.test(n)) return false;
                    return data.triggeringToken?.id === reactorToken.id || data.triggeringToken?.actor?.type === 'deployable';
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const drone = data.triggeringToken?.actor?.type === 'deployable' ? data.triggeringToken
                        : (data.deployable?.actor?.getActiveTokens?.()[0] ?? null);
                    const from = drone ?? reactorToken;
                    const picked = await a.chooseToken(from, { title: 'RESTOCK DRONE', description: 'Who activated the drone? Choose an allied character next to it.', range: 1, count: 1, includeSelf: !drone, disposition: 'friendly' });
                    const t = picked?.[0];
                    if (!t) return;
                    const roll = await new Roll('1d6').evaluate();
                    await roll.toMessage({ flavor: 'Restock Drone: heat cleared' });
                    const heat = Number(t.actor.system?.heat?.value) || 0;
                    if (t.actor.isOwner) await t.actor.update({ 'system.heat.value': Math.max(0, heat - roll.total) });
                    const have = CONDITIONS.filter(c => statusOn(t.actor, c));
                    let cleared = '';
                    if (have.length) {
                        const pick = await a.startChoiceCard({
                            title: 'RESTOCK DRONE', description: `Clear one condition from <b>${t.name}</b>.`,
                            originToken: from, relatedToken: t, userIdControl: a.getTokenOwnerUserId(t),
                            choices: [...have.map(c => ({ text: c, icon: 'fas fa-eraser', callback: async () => {} })), { text: 'None', icon: 'fas fa-xmark', callback: async () => {} }]
                        });
                        const c = have[pick?.choiceIdx];
                        if (c) { await a.removeEffectsByNameFromTokens({ tokens: [t], effectNames: [c], note: 'Restock Drone' }); cleared = ` and clears <b>${c}</b>`; }
                    }
                    await card(t.actor, 'RESTOCK DRONE', `<b>${t.name}</b> clears <b>${roll.total} heat</b>${cleared}. Reload one Loading weapon. The drone disintegrates.`, 'box-open');
                    if (drone) await a.removeDeployableToken(drone);
                }
            }]
        },

        'ms_whitewash_sealant_spray': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Whitewash Sealant Spray: hostile Agility save or Slowed and burn cleared; ally clears burn and is Slowed',
                run: async ({ a, token }) => {
                    const picked = await a.chooseToken(token, { title: 'WHITEWASH SEALANT', description: 'Choose a character within Range 5 and line of sight. (For a free space, cancel: mark Blast 1 as difficult terrain and put out any fires.)', range: 5, count: 1, includeSelf: true });
                    const t = picked?.[0];
                    if (!t) return card(token.actor, 'WHITEWASH SEALANT', 'Sprayed on a free space: fires within Blast 1 go out and the area is <b>difficult terrain</b> for the rest of the scene.', 'spray-can');
                    const douse = async (x) => {
                        await statusNextTurn(a, [x], ['slow'], 'Whitewash Sealant Spray');
                        if (x.actor.isOwner) await x.actor.update({ 'system.burn': 0 });
                        await card(token.actor, 'WHITEWASH SEALANT', `<b>${x.name}</b> is coated: all burn cleared, <b>Slowed</b> until the end of their next turn.`, 'spray-can');
                    };
                    if (!a.isHostile(token, t)) return douse(t);
                    await saveOrStatus(a, token, [t], { stat: 'AGI', title: 'Whitewash Sealant Spray', onFail: douse });
                }
            })]
        }
    });
}
