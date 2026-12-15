// HA Napoleon license automations. [beta]
// Frame: traits and core
//  Heavy Shielding, Flash Aegis: table rulings (half damage on a save becomes 1; Brace reduces damage to 1 instead of
//    Resistance). Roll or apply the damage by hand.
//  Trueblack Aegis (core): Activate Aegis for the rest of the scene: every HP loss is reduced to 1 (damage that ignores
//    reduction is a table ruling: confirm the change when it applies), and a card lists the lost actions and
//    systems and that tech effects on you end. Activating again ends it.
// Gear: LL1-3
//  Stasis Bolt (LL1): charging it is tracked; a card reminds you of the Interdiction Point reaction (contested ranged
//    roll, 1/round).
//  Stasis Generator (LL1): pick a character within range 5. Each character once per scene. Hostiles save (Engineering)
//    to ignore it; otherwise they or the ally are Stunned until the end of their next turn and take no damage or effects.
//  Stasis Barrier (LL2): a reminder card (soft cover; attacks consumed on a 1d6 of 4+).
//  Phase-Ready Mod (LL2): Lancer tags and a table ruling.
//  Blinkshield (LL3): a reminder card (burst 4, nothing crosses; 4 heat is taken by the Lancer system).
//  Displacer (LL3): Lancer tags.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { sceneReset, useFrame, useSystem, remind, saveOrStatus } from '../helpers/reactions.js';

const FRAME = 'mf_napoleon';
const LABEL = 'License: Napoleon';
const AEGIS = 'napoleonAegis';
const BOLT = 'napoleonStasisBolt';
const STASIS = 'napoleonStasisUsed';   // token ids
const STASIS_ID = 'napoleon-stasis';

export function registerNapoleon(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Activate Aegis: toggle the Trueblack Aegis', action: /aegis/i, core: true,
                    run: async ({ a, token }) => {
                        if (a.getActorFlags(token.actor, AEGIS)) {
                            await a.removeActorFlags(token.actor, { [AEGIS]: true });
                            return card(token.actor, 'TRUEBLACK AEGIS', 'The aegis drops.', 'shield-alt');
                        }
                        await a.addActorFlags(token.actor, { [AEGIS]: true });
                        await card(token.actor, 'TRUEBLACK AEGIS', `<b>${token.name}</b> is cloaked in the Aegis for the scene: damage is reduced to <b>1</b>; immune to all tech actions (current tech effects end: clear them by hand); only Shield systems work; no quick or full actions or reactions except standard moves, Grapple, Ram, Improvised Attack, Activate (Shield systems), Skill Check and Boost; no Overcharge; no comms.`, 'shield-alt');
                    }
                }),
                {
                    comments: 'Trueblack Aegis: reduce all damage to 1',
                    triggers: ['onPreHpChange'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'napoleonAegis') && Number(data.delta) < -1;
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        data.modifyHpChange?.(data.previousHP - 1, 'Trueblack Aegis reduces the damage to 1.', false, a.getTokenOwnerUserId(reactorToken));
                    }
                },
                sceneReset('Trueblack Aegis and Stasis Generator uses end with the scene', [AEGIS, STASIS, BOLT])
            ]
        },
        'ms_stasis_bolt': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Stasis Bolt: charge it',
                run: async ({ a, token }) => {
                    await a.addActorFlags(token.actor, { [BOLT]: true });
                    await remind(token, 'STASIS BOLT', 'Charged until used or the scene ends. <b>Interdiction Point</b> (reaction, 1/round): when you or an ally within range 5 is targeted by a ranged attack, make a contested ranged attack roll; if you win, the attack automatically misses and the bolt discharges.', 'bolt');
                }
            })]
        },
        'ms_stasis_generator': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Stasis Generator: Stun a character within range 5 and make it immune to everything',
                run: async ({ a, token }) => {
                    const t = (await a.chooseToken(token, { title: 'STASIS GENERATOR', description: 'Choose a hostile or willing allied character within range 5 and line of sight.', range: 5, count: 1, includeSelf: false }))?.[0];
                    if (!t) return;
                    const used = new Set(a.getActorFlags(token.actor, STASIS) ?? []);
                    if (used.has(t.id)) return remind(token, 'STASIS GENERATOR', `<b>${t.name}</b> has already been affected this scene.`, 'hourglass');
                    used.add(t.id);
                    await a.addActorFlags(token.actor, { [STASIS]: [...used] });
                    const apply = async (x) => {
                        await a.applyEffectsToTokens({ tokens: [x], effectNames: ['stunned'], note: 'Stasis Generator', duration: a.untilEndOfTurn(x) });
                        await a.addGlobalBonus(x.actor, { id: STASIS_ID, name: 'Stasis Generator (Immunity to all damage)', type: 'immunity', subtype: 'damage', damageTypes: ['all'] }, { duration: 'end', durationTurns: 1, origin: x });
                        await card(token.actor, 'STASIS GENERATOR', `<b>${x.name}</b> is Stunned and immune to all damage and effects until the end of its next turn; it can't be moved, targeted or affected by anyone.`, 'hourglass');
                    };
                    if (a.isHostile(token, t)) await saveOrStatus(a, token, [t], { stat: 'ENG', title: 'Stasis Generator', onFail: apply, onPass: () => card(token.actor, 'STASIS GENERATOR', `<b>${t.name}</b> resists.`, 'hourglass') });
                    else await apply(t);
                }
            })]
        },
        'ms_stasis_barrier': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Stasis Barrier: reminder',
                run: ({ token }) => remind(token, 'STASIS BARRIER', 'Line 4 barrier, 4 spaces high, with at least one space adjacent to you: an obstruction with soft cover that doesn\'t block line of sight. When an attack is made against a character benefiting from its cover, roll <b>1d6</b>: on 4+ the attack is consumed. Lasts for the scene or until you deactivate it.', 'border-all')
            })]
        },
        'ms_blinkshield': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Blinkshield: reminder',
                run: ({ token }) => remind(token, 'BLINKSHIELD', 'A burst 4 bubble: nothing enters or leaves, no line of sight crosses it, and everything inside is immune to damage and effects. Characters partially inside choose when it activates whether to be in or out.', 'circle')
            })]
        },
    });
}
