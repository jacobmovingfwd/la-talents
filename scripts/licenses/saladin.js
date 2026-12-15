// HA Saladin license automations. [beta]
// Frame: traits and core
//  Reinforced Frame: Immunity to Shredded, as a constant bonus while the mech is a Saladin.
//  Guardian (hard cover for adjacent allies) and Warp Shield (+1 difficulty before an attack roll, 1/round): table
//    rulings (add the difficulty in the attack HUD).
//  Tachyon Shield (core): pick an ally within Sensors; a card reminds you of the Defensive Pulse reaction (1/round:
//    the target gains Resistance to all damage from the attack, and a miss can be redirected). Activating again picks
//    a new target.
// Gear: LL1-3
//  ENCLAVE-Pattern Support Shield (LL1): you're Immobilized until the end of your next turn; a card gives the
//    +1 difficulty dome and Blinkfield Intervention (2 heat, Resistance to all damage from one attack).
//  Shatterhead Colony Missiles (LL1): Lancer tags.
//  Flash Anchor (LL2): Flash Lock. When you or an allied character in Sensors would be pushed, pulled, knocked back or
//    knocked Prone, spend your Reaction and take 2 Heat to cancel it; the target is immune to Prone until their next
//    turn starts. (Moved from systems/.)
//  Hardlight Defense System (LL2): toggle. While up you're Immobilized, and a burst 3 aura deals 2 burn to characters
//    that first enter it each round or start their turn in it.
//  NOAH-Class NHP (LL3): Diluvian Ark: you're Slowed until the end of your next turn; a card gives the rest.
//  Paracausal Mod (LL3): the modded weapon's damage can't be reduced.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { sensorsOf } from '../helpers/actors.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { remind, sceneReset, statusNextTurn, useFrame, useSystem } from '../helpers/reactions.js';
import { toggle } from '../helpers/toggles.js';

const FRAME = 'mf_saladin';
const LABEL = 'License: Saladin';
const FLASH_ID = 'sys-flash-anchor';
const SHIELD = 'saladinTachyonTarget';

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'saladin-reinforced-frame', name: 'Reinforced Frame (Shredded)', type: 'immunity', subtype: 'effect', effects: ['Shredded'] }]
}];

export async function syncSaladinMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

export function registerSaladin(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Tachyon Shield: choose the ally it covers', action: /tachyon|retarget/i, core: true,
                    run: async ({ a, token }) => {
                        const t = (await a.chooseToken(token, { title: 'TACHYON SHIELD', description: 'Choose an allied character within Sensors.', range: sensorsOf(token.actor), count: 1, includeSelf: false, disposition: 'friendly' }))?.[0];
                        if (!t) return;
                        await a.addActorFlags(token.actor, { [SHIELD]: t.id });
                        await card(token.actor, 'TACHYON SHIELD', `<b>${t.name}</b> is under the shield. <b>Defensive Pulse</b> (reaction, 1/round, when they're attacked): they gain Resistance to all damage from the attack, and if it misses you may force a reroll against a character or object of your choice, with line of sight and Range from ${t.name}.`, 'shield-alt');
                    }
                }),
                sceneReset('Tachyon Shield ends with the scene', [SHIELD])
            ]
        },
        'ms_enclave_pattern_support_shield': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'ENCLAVE-Pattern Support Shield: Immobilized, dome reminder',
                run: async ({ a, token }) => {
                    await statusNextTurn(a, [token], ['immobilized'], 'ENCLAVE-Pattern Support Shield');
                    await card(token.actor, 'ENCLAVE-PATTERN SUPPORT SHIELD', `Burst 3 dome until the end of ${token.name}'s next turn: ranged and melee attacks from outside against characters inside take <b>+1 difficulty</b>. <b>Blinkfield Intervention</b> (reaction, 1/round, on an attack on someone inside): take 2 heat to give the target Resistance to all damage from it.`, 'dungeon');
                }
            })]
        },
        'ms_flash_anchor': {
            category: 'License: Saladin',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Flash Anchor: cancel a push, pull or knockback on you or an ally in Sensors',
                    triggers: ['onPreInvoluntaryMove'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    isReaction: true, checkReaction: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                        const moved = data.triggeringToken;
                        if (!moved) return false;
                        if (moved.id === reactorToken.id) return true;
                        if (moved.document.disposition !== reactorToken.document.disposition) return false;
                        const sensors = Number(reactorToken.actor?.system?.sensor_range) || 10;
                        return a.getTokenDistance(reactorToken, moved) <= sensors;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const moved = data.triggeringToken;
                        const { confirmed } = await a.askCard({
                            title: 'FLASH LOCK',
                            description: `<b>${moved.name}</b> is about to be pushed, pulled or knocked back. Spend your Reaction and take <b>2 Heat</b> to prevent it?`,
                            yesText: 'Flash Lock', noText: 'Allow', owner: reactorToken, originToken: reactorToken, relatedToken: moved
                        });
                        if (!confirmed) return;
                        await a.setReaction(reactorToken, false);
                        data.cancelTriggeredMove?.(`Flash Lock: ${moved.name} holds its position.`);
                        await a.addGlobalBonus(moved.actor, {
                            id: FLASH_ID, name: 'Flash Anchor (immune to Prone)', type: 'immunity', subtype: 'effect', effects: ['Prone']
                        }, { duration: 'start', durationTurns: 1, origin: moved, refresh: true });
                        await card(reactorToken.actor, 'FLASH LOCK', `<b>${reactorToken.name}</b> anchors <b>${moved.name}</b>: the movement is prevented and they're immune to the effect until the start of their next turn. <b>2 Heat</b> to ${reactorToken.name}.`, 'anchor');
                        await a.executeDamageRoll(reactorToken, [reactorToken], 2, 'Heat', 'Flash Anchor');
                    }
                },
                {
                    comments: 'Flash Anchor: cancel being knocked Prone',
                    triggers: ['onPreStatusApplied'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    isReaction: true, checkReaction: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                        if (data.statusId !== 'prone') return false;
                        const target = data.triggeringToken;
                        if (!target) return false;
                        if (target.id === reactorToken.id) return true;
                        if (target.document.disposition !== reactorToken.document.disposition) return false;
                        const sensors = Number(reactorToken.actor?.system?.sensor_range) || 10;
                        return a.getTokenDistance(reactorToken, target) <= sensors;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const target = data.triggeringToken;
                        const { confirmed } = await a.askCard({
                            title: 'FLASH LOCK',
                            description: `<b>${target.name}</b> is about to be knocked Prone. Spend your Reaction and take <b>2 Heat</b> to prevent it?`,
                            yesText: 'Flash Lock', noText: 'Allow', owner: reactorToken, originToken: reactorToken, relatedToken: target
                        });
                        if (!confirmed) return;
                        await a.setReaction(reactorToken, false);
                        data.cancelChange?.();
                        await card(reactorToken.actor, 'FLASH LOCK', `<b>${reactorToken.name}</b> anchors <b>${target.name}</b>: Prone is prevented. <b>2 Heat</b> to ${reactorToken.name}.`, 'anchor');
                        await a.executeDamageRoll(reactorToken, [reactorToken], 2, 'Heat', 'Flash Anchor');
                    }
                }
            ]
        },
        'ms_hardlight_defense_system': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Hardlight Defense System: toggle the burst 3 shield',
                run: ({ a, token }) => toggle(a, token, 'hardlight', async () => {
                    await a.applyEffectsToTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Hardlight Defense System', notify: false });
                    const burn = async (t, parent) => {
                        if (t.id === parent.id || t.actor?.type === 'deployable') return;
                        await api.executeDamageRoll(parent, [t], 2, 'Burn', 'Hardlight Defense System');
                    };
                    await a.createAura(token, {
                        name: 'Hardlight Shield', radius: 3,
                        macros: [
                            { mode: 'ENTER', scope: { burn }, function: async (t, parent, aura, options) => { if (options.hasEntered && (await api.consumeOncePerRound(t, 'hardlight-' + parent.id))) await burn(t, parent); } },
                            { mode: 'TARGET_TURN_START', scope: { burn }, function: async (t, parent) => { await burn(t, parent); } }
                        ]
                    });
                    await card(token.actor, 'HARDLIGHT DEFENSE SYSTEM', 'A burst 3 hardlight shield blocks line of sight and everything else in both directions. Characters crossing it first each round or starting their turn on its edge take <b>2 burn</b>; those partially inside ignore it.', 'dungeon');
                }, async () => {
                    await a.deleteAuras(token, { name: 'Hardlight Shield' });
                    await a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Hardlight Defense System' });
                    await card(token.actor, 'HARDLIGHT DEFENSE SYSTEM', 'The shield drops.', 'dungeon');
                })
            })]
        },
        'ms_noah_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'NOAH-Class NHP: Diluvian Ark',
                action: /diluvian/i,
                run: async ({ a, token }) => {
                    await statusNextTurn(a, [token], ['slow'], 'Diluvian Ark');
                    await remind(token, 'DILUVIAN ARK', `Until the end of ${token.name}'s next turn: when you or an adjacent ally is targeted by a ranged attack you may take 1 heat and roll <b>1d6</b> first; on 4+ you take 1 more heat and it automatically misses you and adjacent allies. Each ranged attack that fails to hit you or an adjacent ally deals <b>4 kinetic</b> to the attacker.`, 'water');
                }
            })]
        },
        'wm_paracausal_mod': {
            category: LABEL,
            itemType: 'weapon_mod',
            reactions: [{
                comments: 'Paracausal Mod: the weapon\'s damage can\'t be reduced',
                triggers: ['onPreDamage'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (!data.weapon || item.system?.destroyed) return false;
                    const mounts = reactorToken.actor?.system?.loadout?.weapon_mounts ?? [];
                    return mounts.some(m => (m.slots ?? []).some(s => (s.weapon?.value?.id ?? s.weapon?.id) === data.weapon.id
                        && (s.mod?.value?.id ?? s.mod?.id) === item.id));
                },
                activationCode: function (triggerType, data, reactorToken, item, name, a) {
                    if (data.flowState?.data) data.flowState.data.paracausal = true;
                }
            }]
        },
    });
}
