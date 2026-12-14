// Triggered system automations, registered as item activations keyed by the system's LID. [beta]
//  Kinetic Compensator (SSC): a missed ranged attack gives your next ranged attack +1 Accuracy.
//  Explosive Vents (HA): clearing all heat or taking stress unleashes a Burst 1 for 2 Heat and 2 Burn (1/round).
//  Reactive Weave (SSC): Bracing makes you Invisible until the end of your next turn and offers a free move of up to
//    your Speed.
//  Armor-Lock Plating (IPS-N): Bracing gives +1 difficulty against you and Prone immunity until the end of your next turn.
//  Roland Chamber (IPS-N): after a reload, your next Loading weapon attack deals +1d6 explosive.
//  Flicker Field Projector (SSC): after a voluntary move you gain the Invisible status, removed after the next attack
//    against you resolves (hit or miss). Only one instance at a time.
// Every evaluate() below repeats the installed-and-working check because evaluate functions are serialized.

import { card } from '../common.js';

const KC_ID = 'sys-kinetic-compensator';
const ALP_DIFF_ID = 'sys-armor-lock-difficulty';
const ALP_PRONE_ID = 'sys-armor-lock-prone';
const ROLAND_ID = 'sys-roland-chamber';

export function registerSystemTriggers(api) {
    api.registerDefaultItemReactions({
        'ms_kinetic_compensator': {
            category: 'System',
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

        'ms_explosive_vents': {
            category: 'System',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Explosive Vents: Burst 1, 2 Heat and 2 Burn, when you clear all heat or take stress (1/round)',
                triggers: ['onHeatLoss', 'onStress'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    if (triggerType === 'onHeatLoss') return (data.heatCleared ?? 0) > 0 && (data.currentHeat ?? 1) === 0;
                    return true;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    if (!(await a.consumeOncePerRound(reactorToken, 'sys_explosive_vents'))) return;
                    const targets = a.getTokensInRange(reactorToken, { range: 1 });
                    await card(reactorToken.actor, 'EXPLOSIVE VENTS', `<b>${reactorToken.name}</b>'s vents open: Burst 1, <b>2 Heat</b> and <b>2 Burn</b> to ${targets.length ? targets.map(t => t.name).join(', ') : 'nothing in range'}.`, 'fire');
                    if (!targets.length) return;
                    await a.executeDamageRoll(reactorToken, targets, 2, 'Heat', 'Explosive Vents');
                    await a.executeDamageRoll(reactorToken, targets, 2, 'Burn', 'Explosive Vents');
                }
            }]
        },

        'ms_reactive_weave': {
            category: 'System',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Reactive Weave: Bracing makes you Invisible until the end of your next turn and moves you up to your Speed',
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
                    await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['invisible'], duration: a.untilEndOfTurn(reactorToken) });
                    await card(reactorToken.actor, 'REACTIVE WEAVE', `<b>${reactorToken.name}</b> braces and goes <b>Invisible</b> until the end of their next turn.`, 'user-secret');
                    const speed = Number(reactorToken.actor?.system?.speed) || 4;
                    const { confirmed } = await a.askCard({
                        title: 'REACTIVE WEAVE',
                        description: `Move up to <b>${speed}</b> spaces now?`,
                        yesText: 'Move', noText: 'Stay', owner: reactorToken, originToken: reactorToken
                    });
                    if (!confirmed) return;
                    await a.moveToken(reactorToken, { free: true, range: speed, title: 'REACTIVE WEAVE', description: `Move up to ${speed} spaces.` });
                }
            }]
        },

        'ms_armor_lock_plating': {
            category: 'System',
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

        'ms_roland_chamber': {
            category: 'System',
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

        'ms_flicker_field_projector': {
            category: 'System',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Flicker Field Projector: after you move voluntarily you count as Invisible the next time you are attacked',
                triggers: ['onMove'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    const mi = data.moveInfo ?? {};
                    return !mi.isInvoluntary && !mi.isTeleport && (data.distanceMoved ?? 0) > 0;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    // One instance at a time: skip if the field's Invisible is already up.
                    if (a.findEffectOnToken(reactorToken, (e) => e.flags?.['lancer-automations']?.flickerField)) return;
                    await a.applyEffectsToTokens({
                        tokens: [reactorToken], effectNames: ['invisible'], note: 'Flicker Field Projector', notify: false
                    }, {
                        stack: 1, flickerField: true,
                        consumption: { trigger: ['onHit', 'onMiss'], originId: reactorToken.id, role: 'target' }
                    });
                    await card(reactorToken.actor, 'FLICKER FIELD PROJECTOR', `<b>${reactorToken.name}</b> leaves dazzling afterimages: <b>Invisible</b> the next time they are attacked.`, 'eye-slash');
                }
            }]
        }
    });
    console.info('la-talents | System triggers registered');
}
