// SSC Monarch license automations. [beta]
// Frame: traits and core
//  Avenger Silos: 1/round, on a ranged crit you're offered 3 explosive to a different character within Range 15 and
//    line of sight.
//  Seeking Payload: a Launcher attack that consumes Lock On deals damage that can't be reduced. Attacking as if it had
//    Seeking (ignoring cover and line of sight) is a table ruling.
//  Divine Punishment (core): choose any number of characters within Range 50; each makes an Agility save or takes
//    1d6+4 explosive (half on a save).
// Gear: LL1-3
//  Javelin Rockets (LL1): if the rockets are placed as tokens, a character ending a move on one takes 3 kinetic and
//    the rocket is gone; the rest disappear at the start of your next turn. Passing above a space mid-move is a
//    table ruling.
//  Sharanga Missiles (LL1), Gandiva Missiles (LL2), Stabilizer Mod (LL2): Lancer tags and mod bonuses.
//  TLALOC-Class NHP (LL3): you're Immobilized until the start of your next turn; a card explains the rerolls (re-make
//    each missed attack once against a new target in range).
//  Pinaka Missiles (LL3): the delayed impact (3d6 at the end of next round, Slowed) is a table ruling.

import { card } from '../common.js';
import { useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_monarch';
const LABEL = 'License: Monarch';
const ROCKETS = 'monarchJavelins';

export function registerMonarch(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Avenger Silos: 1/round, 3 explosive to another character on a ranged crit',
                    triggers: ['onHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id || !data.weapon) return false;
                        const t = String(data.weapon.system?.active_profile?.type ?? data.weapon.system?.type ?? '').toUpperCase();
                        return t !== 'MELEE' && (data.targets ?? []).some(h => h?.crit) && a.checkGate(reactorToken, 'monarch_avenger');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const hitIds = (data.targets ?? []).map(h => h?.target?.id);
                        a.afterFlow(data, async () => {
                            const picked = await a.chooseToken(reactorToken, {
                                title: 'AVENGER SILOS', description: 'Critical hit! Choose a different character within Range 15 and line of sight for 3 explosive (or cancel).',
                                range: 15, count: 1, includeSelf: false, filter: (t) => !hitIds.includes(t.id) && a.hasLineOfSight(reactorToken, t)
                            });
                            const t = picked?.[0];
                            if (!t || !(await a.consumeOncePerRound(reactorToken, 'monarch_avenger'))) return;
                            await a.executeDamageRoll(reactorToken, [t], 3, 'Explosive', 'Avenger Silos');
                        });
                    }
                },
                {
                    comments: 'Seeking Payload: a Launcher attack that used Lock On can\'t have its damage reduced',
                    triggers: ['onPreDamage'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id || !data.weapon) return false;
                        const t = String(data.weapon.system?.active_profile?.type ?? data.weapon.system?.type ?? '').toUpperCase();
                        return t === 'LAUNCHER' && (data.flowState?.data?.hit_results ?? []).some(h => h?.usedLockOn);
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        if (data.flowState?.data) data.flowState.data.paracausal = true;
                    }
                },
                useFrame({
                    comments: 'Divine Punishment: any number of characters in Range 50, Agility save or 1d6+4 explosive',
                    action: /divine punishment/i,
                    core: true,
                    run: async ({ a, token }) => {
                        const targets = await a.chooseToken(token, { title: 'DIVINE PUNISHMENT', description: 'Choose any number of characters within Range 50.', range: 50, count: 99, includeSelf: false });
                        if (!targets?.length) return;
                        await a.executeSaveVsEffect(targets, { stat: 'AGI', title: 'Divine Punishment', origin: token, halfDamageOnSave: { value: '1d6+4', type: 'Explosive', title: 'Divine Punishment' } });
                    }
                })
            ]
        },

        'ms_javelin_rockets': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Javelin Rockets: remember the marked spaces',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.item?.id === item.id && (data.deployedTokens ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const ids = (data.deployedTokens ?? []).map(d => (d?.document ?? d)?.id).filter(Boolean);
                        const live = (a.getActorFlags(reactorToken.actor, ROCKETS) ?? []).filter(id => canvas.tokens.get(id));
                        await a.addActorFlags(reactorToken.actor, { [ROCKETS]: [...live, ...ids] });
                    }
                },
                {
                    comments: 'Javelin Rockets: 3 kinetic to a character ending a move on a marked space',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const ids = a.getActorFlags(reactorToken.actor, 'monarchJavelins') ?? [];
                        const mover = data.triggeringToken;
                        if (!ids.length || !mover?.actor || mover.actor.type === 'deployable') return false;
                        return ids.some(id => { const r = canvas.tokens.get(id); return r && a.getTokenDistance(r, mover) === 0; });
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const ids = a.getActorFlags(reactorToken.actor, ROCKETS) ?? [];
                        const rocket = ids.map(id => canvas.tokens.get(id)).find(r => r && a.getTokenDistance(r, data.triggeringToken) === 0);
                        if (!rocket) return;
                        await a.addActorFlags(reactorToken.actor, { [ROCKETS]: ids.filter(id => id !== rocket.id) });
                        await a.executeDamageRoll(reactorToken, [data.triggeringToken], 3, 'Kinetic', 'Javelin Rockets');
                        await a.removeDeployableToken(rocket);
                    }
                },
                {
                    comments: 'Javelin Rockets: leftover rockets vanish at the start of your next turn',
                    triggers: ['onTurnStart', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return (a.getActorFlags(reactorToken.actor, 'monarchJavelins') ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        for (const id of a.getActorFlags(reactorToken.actor, ROCKETS) ?? []) {
                            const r = canvas.tokens.get(id);
                            if (r) await a.removeDeployableToken(r);
                        }
                        await a.removeActorFlags(reactorToken.actor, { [ROCKETS]: true });
                    }
                }
            ]
        },

        'ms_tlaloc_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'TLALOC Protocol: Immobilized until your next turn, retarget missed attacks',
                run: async ({ a, token }) => {
                    await a.applyEffectsToTokens({ tokens: [token], effectNames: ['immobilized'], note: 'TLALOC Protocol', duration: { label: 'start', turns: 1, overrideTurnOriginId: token.id } });
                    await card(token.actor, 'TLALOC PROTOCOL', `<b>${token.name}</b> is <b>Immobilized</b> until the start of its next turn. Until then, each missed melee or ranged attack roll may be rerolled once against a new target within the attack's Range (same area for area attacks; no target hit twice by the same action).`, 'robot');
                }
            })]
        }
    });
}
