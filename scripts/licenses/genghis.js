// HA Genghis license automations. [beta]
// Frame: traits and core
//  Insulated: Immunity to burn, as a constant bonus while the mech is a Genghis.
//  Emergency Vent: when you take structure damage, all your heat clears.
//  Expose Power Cells (core): the next time you exceed your Heat Cap this scene, all heat clears and a burst 3 cloud of
//    burning matter is vented from you. Until the start of your next turn, characters other than you in it take 2 burn
//    and 2 heat when they start their turn in it or first enter it each round; a card reminds you they're Invisible
//    to everyone but you. The turn after, it gives soft cover (you ignore), then disperses.
// Gear: LL1-3
//  Krakatoa Thermobaric Flamethrower (LL1), Plasma Thrower (LL3): Lancer profiles and tags. The Plasma Thrower's three
//    lasting fire spaces are a table ruling (a card reminds you after it hits).
//  Explosive Vents (LL1): clearing all heat or taking stress unleashes a Burst 1 for 2 Heat and 2 Burn (1/round).
//  HAVOK Charges (LL2): reminder cards for the napalm line and the mine.
//  Auto-Cooler (LL2): activate; at the start of your next turn you clear all heat if you haven't taken damage, moved or
//    overheated since.
//  AGNI-Class NHP (LL3): AGNI Protocol (1/scene): clears all heat and vents a burst 2 wave: Engineering save or 2 burn
//    and pushed out of the area (pre-placed for you to confirm).
// Moved here from systems/; bonus ids and flags are unchanged, so effects already on a mech keep working.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { remind, sceneReset, useFrame, useSystem, weaponHit } from '../helpers/reactions.js';

const FRAME = 'mf_genghis';
const LABEL = 'License: Genghis';
const AUTO_FLAG = 'autoCoolerArmed';
const CELLS = 'genghisPowerCells';    // 'armed' | { phase }
const AGNI = 'genghisAgniUsed';

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'genghis-insulated', name: 'Insulated (burn)', type: 'immunity', subtype: 'damage', damageTypes: ['Burn'] }]
}];

export async function syncGenghisMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

const frameOnly = function (triggerType, data, reactorToken, item, name, a) {
    return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
};

export function registerGenghis(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Emergency Vent: structure damage clears all heat',
                    triggers: ['onStructure'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: frameOnly,
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await reactorToken.actor.update({ 'system.heat.value': 0 });
                        await card(reactorToken.actor, 'EMERGENCY VENT', `<b>${reactorToken.name}</b> took structure damage: <b>all heat clears</b>.`, 'wind');
                    }
                },
                useFrame({
                    comments: 'Expose Power Cells: arm the vent for the next time you exceed your Heat Cap', action: /expose/i, core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [CELLS]: 'armed' });
                        await card(token.actor, 'EXPOSE POWER CELLS', `The next time <b>${token.name}</b> exceeds its Heat Cap this scene, all heat clears and a burst 3 cloud vents.`, 'fire-alt');
                    }
                }),
                {
                    comments: 'Expose Power Cells: exceeding the Heat Cap clears heat and vents the cloud',
                    triggers: ['onPreStress'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && a.getActorFlags(reactorToken.actor, 'genghisPowerCells') === 'armed';
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [CELLS]: { phase: 1 } });
                        await reactorToken.actor.update({ 'system.heat.value': 0 });
                        const burn = async (t, parent) => {
                            if (t.id === parent.id || t.actor?.type === 'deployable') return;
                            await api.executeDamageRoll(parent, [t], 2, 'Burn', 'Expose Power Cells');
                            await api.executeDamageRoll(parent, [t], 2, 'Heat', 'Expose Power Cells');
                        };
                        await a.createAura(reactorToken, {
                            name: 'Power Cell Cloud', radius: 3,
                            macros: [
                                { mode: 'ENTER', scope: { burn }, function: async (t, parent, aura, options) => { if (options.hasEntered && (await api.consumeOncePerRound(t, 'genghis-cloud-' + parent.id))) await burn(t, parent); } },
                                { mode: 'TARGET_TURN_START', scope: { burn }, function: async (t, parent) => { await burn(t, parent); } }
                            ]
                        });
                        await card(reactorToken.actor, 'EXPOSE POWER CELLS', `A burst 3 cloud vents: until the start of ${reactorToken.name}'s next turn everyone in it counts as <b>Invisible</b> to all but ${reactorToken.name}, and others take <b>2 burn and 2 heat</b> on starting a turn in it or entering it each round.`, 'fire-alt');
                    }
                },
                {
                    comments: 'Expose Power Cells: the cloud turns to soft cover, then disperses',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const c = a.getActorFlags(reactorToken.actor, 'genghisPowerCells');
                        return !!c && typeof c === 'object';
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const c = a.getActorFlags(reactorToken.actor, CELLS);
                        if (c.phase === 1) {
                            await a.addActorFlags(reactorToken.actor, { [CELLS]: { phase: 2 } });
                            await a.deleteAuras(reactorToken, { name: 'Power Cell Cloud' });
                            return card(reactorToken.actor, 'EXPOSE POWER CELLS', 'The cloud thins: characters in the area have <b>soft cover</b> (you ignore it) until the start of your next turn. The burning stops.', 'fire-alt');
                        }
                        await a.removeActorFlags(reactorToken.actor, { [CELLS]: true });
                        await card(reactorToken.actor, 'EXPOSE POWER CELLS', 'The cloud disperses.', 'fire-alt');
                    }
                },
                sceneReset('Expose Power Cells and AGNI end with the scene', [CELLS, AGNI])
            ]
        },
        'ms_explosive_vents': {
            category: 'License: Genghis',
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
        'ms_havok_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'HAVOK Charges: reminders',
                run: ({ token, action }) => /mine/i.test(action)
                    ? remind(token, 'HAVOK MINE', 'When a character moves over or adjacent, it detonates in a line 5 toward them: Agility save or <b>4 burn</b>, 2 on a success.', 'bomb')
                    : remind(token, 'NAPALM GRENADE', 'Throw within Range 5; napalm sprays a line 5 path of your choice: Agility save or <b>2 burn</b>, 1 on a success.', 'bomb')
            })]
        },
        'ms_auto_cooler': {
            category: 'License: Genghis',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Auto-Cooler: arm the protocol',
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
                        await a.addActorFlags(reactorToken.actor, { [AUTO_FLAG]: true });
                        await card(reactorToken.actor, 'AUTO-COOLER', `<b>${reactorToken.name}</b> primes the cooler: all heat clears at the start of their next turn unless they take damage, move or exceed their Heat Cap first.`, 'snowflake');
                    }
                },
                {
                    comments: 'Auto-Cooler: damage, movement or stress breaks it',
                    triggers: ['onDamage', 'onMove', 'onStress'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!a.getActorFlags(reactorToken.actor, 'autoCoolerArmed')) return false;
                        if (triggerType === 'onDamage') return data.target?.id === reactorToken.id && (data.damages ?? []).some(n => Number(n) > 0);
                        return data.triggeringToken?.id === reactorToken.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [AUTO_FLAG]: true });
                        await card(reactorToken.actor, 'AUTO-COOLER', `<b>${reactorToken.name}</b>'s Auto-Cooler is interrupted.`, 'snowflake');
                    }
                },
                {
                    comments: 'Auto-Cooler: clear all heat at the start of your turn',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'autoCoolerArmed');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [AUTO_FLAG]: true });
                        await reactorToken.actor.update({ 'system.heat.value': 0 });
                        await card(reactorToken.actor, 'AUTO-COOLER', `<b>${reactorToken.name}</b> clears <b>all heat</b>.`, 'snowflake');
                    }
                }
            ]
        },
        'ms_agni_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'AGNI Protocol: clear all heat, burst 2 wave (Engineering save or 2 burn and pushed out)', action: /agni/i,
                run: async ({ a, token }) => {
                    await a.addActorFlags(token.actor, { [AGNI]: true });
                    await token.actor.update({ 'system.heat.value': 0 });
                    const caught = charactersNear(a, token, 2);
                    await card(token.actor, 'AGNI PROTOCOL', `<b>${token.name}</b> vents all heat in a burst 2 wave. Characters in the area have soft cover until the end of your next turn.`, 'fire-alt');
                    if (caught.length) await a.executeSaveVsEffect(caught, {
                        stat: 'ENG', title: 'AGNI Protocol', origin: token,
                        onFail: async (t) => {
                            await a.executeDamageRoll(token, [t], 2, 'Burn', 'AGNI Protocol');
                            await a.knockBackToken([t], 2, { triggeringToken: token, actionName: 'AGNI Protocol', title: 'AGNI PROTOCOL: PUSH', description: `Push ${t.name} out of the area (or as far as possible).` });
                        }
                    });
                }
            })]
        },
        'mw_plasma_thrower': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Plasma Thrower: lasting fire reminder',
                run: ({ token }) => remind(token, 'PLASMA THROWER', 'White-hot flames burn in <b>3 free spaces</b> of your choice in the area for the rest of the scene: characters that start a turn in one or enter one for the first time in a round take <b>1d6 energy</b>.', 'fire')
            })]
        },
    });
}
