// HA Iskander license automations. [beta]
// Frame: traits and core
//  Assault Launcher, Mine Deployers, Skeleton Key: table rulings (mine placement and proximity are manual); Deploy
//    Additional Mines gets a reminder card when you plant a mine.
//  Death Cloud (core): hostile characters within range 50 take 3 AP explosive damage when they make any movement other
//    than their standard move (boosts and forced movement count), once per round each. Applied to every hostile
//    token on the map when you activate it, for the rest of the scene.
// Gear: LL1-3
//  Grounding Charges (LL1): reminder cards for the gravity grenade and the grounding mine.
//  Stub Cannon (LL1), Gravity Gun (LL2): Lancer tags. The Gravity Gun's area save lists the characters it hit.
//  Repulser Field (LL2): burst 2: Hull save or knocked 2 spaces away (pre-placed for you to confirm). A card reminds
//    you that mines in the area detonate and you're immune to what they force.
//  Clamp Bombs (LL3): Engineering save at a target within Sensors, or the bombs clamp on and explode at the end of
//    their next turn for 1d6+3 AP explosive (half to adjacent characters, a card). Detaching them by moving 4 spaces
//    is a table ruling: clear the flag by hand.
//  Tesseract (LL3): reminder cards for the zero-g area and the floating target.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { charactersNear, sensorsOf } from '../helpers/actors.js';
import { remind, saveOrStatus, sceneReset, useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_iskander';
const LABEL = 'License: Iskander';
const CLOUD = 'iskanderDeathCloud';
const BOMBED = 'iskanderClamp';    // token id

export function registerIskander(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Death Cloud: arm the micromines for the scene', action: /death cloud/i, core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [CLOUD]: true });
                        await card(token.actor, 'DEATH CLOUD', `Hostile characters within range 50 take <b>3 AP explosive</b> the first time each round they make any movement other than their standard move, for the rest of the scene.`, 'cloud');
                    }
                }),
                {
                    comments: 'Death Cloud: non-standard movement by a hostile deals 3 AP explosive, 1/round',
                    triggers: ['onMove'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!a.getActorFlags(reactorToken.actor, 'iskanderDeathCloud')) return false;
                        const t = data.triggeringToken;
                        if (!t || t.id === reactorToken.id || !a.isHostile(reactorToken, t)) return false;
                        if ((a.getTokenDistance(reactorToken, t) ?? 99) > 50) return false;
                        return !!data.moveInfo?.isInvoluntary || !!data.moveLeg?.boosted || !!data.moveInfo?.isTeleport;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        if (!(await a.consumeOncePerRound(t, 'iskander-death-cloud'))) return;
                        await a.executeDamageRoll(reactorToken, [t], 3, 'Explosive', 'Death Cloud', { ap: true });
                    }
                },
                sceneReset('Death Cloud and Clamp Bombs end with the scene', [CLOUD, BOMBED])
            ]
        },
        'ms_grounding_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Grounding Charges: reminders',
                run: ({ token, action }) => /mine|detonate/i.test(action)
                    ? remind(token, 'GROUNDING MINE', 'Detonated remotely as a quick action on one character within range 5 of the mine: Hull save or pulled as far as possible toward it and knocked Prone (fliers also land, no damage).', 'bomb')
                    : remind(token, 'GRAVITY GRENADE', 'Throw within Range 5: Agility save or Slowed until they make no voluntary movement for a full turn on their own turn.', 'bomb')
            })]
        },
        'ms_repulser_field': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Repulser Field: burst 2 Hull save or knocked back 2',
                run: async ({ a, token }) => {
                    const caught = charactersNear(a, token, 2);
                    await remind(token, 'REPULSER FIELD', 'All mines in the area detonate simultaneously. You are immune to any damage or effects immediately forced by them (persistent effects still apply).', 'bomb');
                    if (!caught.length) return;
                    await a.executeSaveVsEffect(caught, {
                        stat: 'HULL', title: 'Repulser Field', origin: token,
                        onFail: (t) => a.knockBackToken([t], 2, { triggeringToken: token, actionName: 'Repulser Field', title: 'REPULSER FIELD', description: `Knock ${t.name} 2 spaces directly away from ${token.name}.` })
                    });
                }
            })]
        },
        'ms_clamp_bombs': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Clamp Bombs: Engineering save or the bombs clamp on',
                    run: async ({ a, token }) => {
                        const t = (await a.chooseToken(token, { title: 'CLAMP BOMBS', description: 'Choose a character within Sensors.', range: sensorsOf(token.actor), count: 1, includeSelf: false }))?.[0];
                        if (!t) return;
                        await saveOrStatus(a, token, [t], {
                            stat: 'ENG', title: 'Clamp Bombs',
                            onFail: async (x) => {
                                await a.addActorFlags(token.actor, { [BOMBED]: x.id });
                                await card(token.actor, 'CLAMP BOMBS', `The bombs clamp onto <b>${x.name}</b> and detonate at the end of its next turn. It can detach them by voluntarily moving at least 4 spaces before then (clear it by hand).`, 'bomb');
                            }
                        });
                    }
                }),
                {
                    comments: 'Clamp Bombs: detonate at the end of the target\'s turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!data.triggeringToken && a.getActorFlags(reactorToken.actor, 'iskanderClamp') === data.triggeringToken.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        await a.removeActorFlags(reactorToken.actor, { [BOMBED]: true });
                        await a.executeDamageRoll(reactorToken, [t], '1d6+3', 'Explosive', 'Clamp Bombs', { ap: true });
                        const near = charactersNear(a, t, 1);
                        if (near.length) await card(reactorToken.actor, 'CLAMP BOMBS', `Adjacent characters (${near.map(n => n.name).join(', ')}) take <b>half</b> of that damage: roll it for them by hand.`, 'bomb');
                    }
                }
            ]
        },
        'ms_tesseract': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Tesseract: reminders',
                run: ({ token, action }) => /pinpoint/i.test(action)
                    ? remind(token, 'PINPOINT FOCUS', 'An ally within Sensors floats 6 spaces up (Immobilized, counts as flying, can\'t fall; sinks down at will). A hostile does so on a failed Engineering save, and sinks at the end of its next turn (1/scene each).', 'arrows-up-down')
                    : remind(token, 'SPREAD FOCUS', 'A blast 3 area within Sensors, 6 spaces high, becomes zero-g until you make a new one or the scene ends. Mark it on the map.', 'arrows-up-down')
            })]
        },
    });
}
