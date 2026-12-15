// HA Barbarossa license automations. [beta]
// Frame: traits and core
//  Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled (Prone is a table ruling).
//  Pressure Plating: Resistance to explosive damage. Colossus (hard cover for adjacent allies) is a table ruling.
//  Slow: applied by the Lancer system.
//  Apocalypse Rail (core): Charge Rail starts an Apocalypse Die at 4. It counts down 1 at the start of each of your
//    turns (min 1) and resets to 4 when you move (even involuntarily) or become Stunned or Jammed. At 1-3 a card says
//    the Rail can fire (full action, no moving). After the integrated weapon attacks, the die resets to 4. It ends
//    with the scene (reminder: regain 1 CP if the Rail wasn't used).
// Gear: LL1-3
//  "Roller" Directed Payload Charges (LL1): reminder cards for the roll path and the bouncing mine.
//  Siege Stabilizers (LL1): while extended, +5 Range on ranged weapons and you're Immobilized (no melee and no attacks
//    within Range 5 are table rulings). (Moved from systems/.)
//  Autoloader Drone (LL2): a reminder of the 1/round quick reload next to it.
//  Flak Launcher (LL2): pick a flying character within Range 15: Agility save or it lands, is Slowed until the end of
//    its next turn, and can't fly (a card says so).
//  External Ammo Feed (LL3): a reminder card (1/round reload; the heat is taken by the Lancer system).
//  Siege Cannon (LL3): Lancer profiles.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { remind, sceneReset, saveOrStatus, useFrame, useSystem } from '../helpers/reactions.js';
import { toggle } from '../helpers/toggles.js';

const FRAME = 'mf_barbarossa';
const LABEL = 'License: Barbarossa';
const SS_RANGE = 'sys-siege-stabilizers';
const DIE = 'barbarossaApocalypseDie';

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'barbarossa-pressure-plating', name: 'Pressure Plating', type: 'resistance', damageTypes: ['Explosive'] }]
}];

export async function syncBarbarossaMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

async function setDie(a, token, v, why) {
    await a.addActorFlags(token.actor, { [DIE]: v });
    const body = v <= 3
        ? `Apocalypse Die: <b>${v}</b>. ${why} The Rail can fire as a full action this turn (no moving or other actions).`
        : `Apocalypse Die: <b>${v}</b>. ${why}`;
    await card(token.actor, 'APOCALYPSE RAIL', body, 'bullseye');
}

const frameReaction = (comments, triggers, evalFn, code, extra = {}) => ({
    comments, triggers,
    triggerSelf: true, triggerOther: false,
    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
    activationType: 'code', activationMode: 'instead',
    evaluate: evalFn, activationCode: code, ...extra
});

export function registerBarbarossa(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Heavy Frame: cancel forced movement from a smaller character',
                    triggers: ['onPreInvoluntaryMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        if (data.triggeringToken?.id !== reactorToken.id) return false;
                        const src = data.sourceToken;
                        return !!src && src.id !== reactorToken.id && (Number(src.actor?.system?.size) || 1) < (Number(reactorToken.actor?.system?.size) || 1);
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const cancel = data.cancelTriggeredMove ?? data.cancel;
                        cancel?.(`Heavy Frame: ${reactorToken.name} can't be moved by a smaller character.`);
                    }
                },
                useFrame({
                    comments: 'Charge Rail: start the Apocalypse Die at 4', action: /charge rail/i, core: true,
                    run: ({ a, token }) => setDie(a, token, 4, 'The Rail is charging.')
                }),
                frameReaction('Apocalypse Die: counts down at the start of your turn', ['onTurnStart'],
                    function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && Number(a.getActorFlags(reactorToken.actor, 'barbarossaApocalypseDie')) > 0;
                    },
                    async function (triggerType, data, reactorToken, item, name, a) {
                        const v = Math.max(1, Number(a.getActorFlags(reactorToken.actor, DIE)) - 1);
                        await setDie(a, reactorToken, v, 'It ticks down.');
                    }),
                frameReaction('Apocalypse Die: resets to 4 when you move or become Stunned or Jammed', ['onMove', 'onStatusApplied'],
                    function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        if (!(Number(a.getActorFlags(reactorToken.actor, 'barbarossaApocalypseDie')) > 0)) return false;
                        if (triggerType === 'onStatusApplied') return ['stunned', 'jammed'].includes(data.statusId);
                        return Number(data.distanceMoved) > 0;
                    },
                    async function (triggerType, data, reactorToken, item, name, a) {
                        if (Number(a.getActorFlags(reactorToken.actor, DIE)) === 4) return;
                        await setDie(a, reactorToken, 4, 'The charge is disrupted.');
                    }),
                frameReaction('Apocalypse Die: resets to 4 after an Apocalypse Rail attack', ['onHit', 'onMiss'],
                    function (triggerType, data, reactorToken, item, name, a) {
                        return data.weapon?.system?.lid === 'mw_barbarossa_integrated' && Number(a.getActorFlags(reactorToken.actor, 'barbarossaApocalypseDie')) > 0;
                    },
                    async function (triggerType, data, reactorToken, item, name, a) {
                        await setDie(a, reactorToken, 4, 'The Rail has fired.');
                    }),
                frameReaction('Apocalypse Rail: unused charge reminder at the end of the scene', ['onCombatEnd'],
                    function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && !!a.getActorFlags(reactorToken.actor, 'barbarossaApocalypseDie');
                    },
                    async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [DIE]: true });
                        await card(reactorToken.actor, 'APOCALYPSE RAIL', 'The scene ends and the die is lost. If the Rail was never used, <b>regain 1 CP</b>.', 'bullseye');
                    }),
                sceneReset('Apocalypse Die ends with the scene', [DIE])
            ]
        },
        'ms_roller_directed_payload_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Roller charges: reminders',
                run: ({ token, action }) => /mine|bounc/i.test(action)
                    ? remind(token, 'BOUNCING MINE', 'Detonates when a flier passes over or adjacent (up to 10 high): Systems save or <b>2d6 explosive</b> and it lands (no fall damage) and can\'t fly until the end of its next turn; half and no other effect on a success.', 'bomb')
                    : remind(token, 'ROLLER GRENADE', 'Rolls a <b>line 10</b> from you and detonates adjacent to the first character: Agility save or <b>1d6+3 explosive</b> and knocked 3 spaces along the roll; half and no knockback on a success.', 'bomb')
            })]
        },
        'ms_siege_stabilizers': {
            category: 'License: Barbarossa',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Siege Stabilizers: extend or retract',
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
                    await toggle(a, reactorToken, 'stabilizers', async () => {
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: SS_RANGE, name: 'Siege Stabilizers (+5 Range)', type: 'range', rangeType: 'Range', rangeMode: 'add', val: 5,
                            condition: (state) => {
                                const w = state?.item;
                                return !!w && w.type === 'mech_weapon' && (w.system?.active_profile?.range ?? []).some(r => String(r.type).toLowerCase() === 'range');
                            }
                        }, { duration: 'indefinite', origin: reactorToken });
                        await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['immobilized'], note: 'Siege Stabilizers', notify: false });
                        await card(reactorToken.actor, 'SIEGE STABILIZERS', `<b>${reactorToken.name}</b> extends the stabilizers: ranged attacks gain <b>+5 Range</b>, but they're <b>Immobilized</b>, can't make melee attacks and can't attack anything within Range 5.`, 'anchor');
                    }, async () => {
                        await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === SS_RANGE);
                        await a.removeEffectsByNameFromTokens({ tokens: [reactorToken], effectNames: ['immobilized'], note: 'Siege Stabilizers' });
                        await card(reactorToken.actor, 'SIEGE STABILIZERS', `<b>${reactorToken.name}</b> retracts the stabilizers.`, 'anchor');
                    });
                }
            }]
        },
        'ms_autoloader_drone': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Autoloader Drone: reminder',
                run: ({ token }) => remind(token, 'AUTOLOADER DRONE', '1/round, one character adjacent to the drone may reload a Loading weapon as a quick action. It deactivates at the end of the scene.', 'robot')
            })]
        },
        'ms_flak_launcher': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Flak Launcher: flying target, Agility save or grounded and Slowed',
                run: async ({ a, token }) => {
                    const t = (await a.chooseToken(token, {
                        title: 'FLAK LAUNCHER', description: 'Choose a flying character within Range 15 and line of sight.', range: 15, count: 1, includeSelf: false,
                        filter: (x) => (Number(x.document?.elevation) || 0) > 0 || !!x.actor?.statuses?.has?.('flying'),
                        filterWarning: 'Not flying.'
                    }))?.[0];
                    if (!t) return;
                    await saveOrStatus(a, token, [t], {
                        stat: 'AGI', statuses: ['slow'], title: 'Flak Launcher',
                        onFail: (x) => card(token.actor, 'FLAK LAUNCHER', `<b>${x.name}</b> lands immediately (no fall damage), is Slowed until the end of its next turn and can't fly until then.`, 'plane-arrival')
                    });
                }
            })]
        },
        'ms_external_ammo_feed': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'External Ammo Feed: reminder',
                run: ({ token }) => remind(token, 'EXTERNAL AMMO FEED', '1/round, reload a Loading weapon (reload it on its sheet).', 'redo')
            })]
        },
    });
}
