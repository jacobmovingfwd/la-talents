// HORUS Manticore license automations. [beta]
// Frame: traits and core
//  Slag Carapace: Resistance to energy and burn, as a constant bonus while the mech is a Manticore.
//  Unstable System, Castigate the Enemies of the Godhead: when the Manticore is destroyed a card reminds you of the
//    reactor meltdown at the end of its next turn (or, in the Castigation State, the burst 2 explosion: Agility save or
//    8d6 explosive, half on a success). Entering the Castigation State is a table ruling.
//  Charged Exoskeleton (core passive): 1/round, when you take heat, you can pick a character within range 3 for
//    2 AP energy (confirm with nothing picked to skip).
//  Destruction of the Temple of the Enemies of RA (core active): Resistance to heat for the scene and a Charge Die at 1.
//    Each time you take heat or energy damage it goes up by 1; at 6 it discharges: a burst 2 Engineering save or
//    6d6 AP energy, half on a success. Objects in the area are a table ruling.
// Gear: LL1-3
//  Beckoner (LL1): Beckon deals 1d6+2 AP energy to you and swaps you and the target (Size is a table check). Summon
//    pulls everyone within range 3 of the target next to it (each pull is pre-placed for you to confirm).
//  Catalyst Pistol (LL1): Lancer tags.
//  Smite (LL2): Smite deals 1d6 AP energy to you, then the target makes a Systems save or is Stunned until the end of
//    their next turn (once per character per scene). Sear deals 1d6 AP energy to you and 2 heat to the target for each
//    character of Size 1+ adjacent to them, you included (max 6).
//  Arc Projector (LL2): on a hit, a card lists the characters within range 3 of the first target for the secondary
//    attack and reminds you that each one costs 1 heat.
//  EMP Pulse (LL3): you're Stunned until the end of your next turn; characters within burst 1 without the Biological
//    tag make a Systems save or are Stunned too (once per character per scene).
//  Lightning Generator (LL3): 2 energy to everything adjacent; automatic in the Danger Zone for 4 AP energy and 1 Heat.
//    (Moved from systems/.)
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { pullToward } from '../helpers/movement.js';
import { remind, saveOrStatus, sceneReset, statusNextTurn, techHit, useFrame, useSystem, weaponHit } from '../helpers/reactions.js';

const FRAME = 'mf_manticore';
const LABEL = 'License: Manticore';
const CHARGE = 'manticoreChargeDie';     // number while Destruction of the Temple is up
const SMITTEN = 'manticoreSmitten';      // token ids stunned by Smite this scene
const EMPED = 'manticoreEmpStunned';     // token ids stunned by EMP Pulse this scene
const TEMPLE_ID = 'manticore-temple-heat';

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'manticore-slag-carapace', name: 'Slag Carapace', type: 'resistance', damageTypes: ['Energy', 'Burn'] }]
}];

export async function syncManticoreMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

async function raiseCharge(a, token) {
    const v = Number(a.getActorFlags(token.actor, CHARGE)) || 0;
    if (!v) return;
    const next = v + 1;
    if (next < 6) {
        await a.addActorFlags(token.actor, { [CHARGE]: next });
        return card(token.actor, 'CHARGE DIE', `Charge Die: <b>${next}</b>.`, 'bolt');
    }
    await a.removeActorFlags(token.actor, { [CHARGE]: true });
    await a.removeGlobalBonus(token.actor, (b) => b?.id === TEMPLE_ID);
    await card(token.actor, 'DESTRUCTION OF THE TEMPLE', `The Charge Die hits 6: a <b>burst 2</b> inferno. Engineering save or <b>6d6 AP energy</b>, half on a success. Objects in the area are hit automatically.`, 'sun');
    const caught = charactersNear(a, token, 2);
    if (caught.length) await a.executeSaveVsEffect(caught, { stat: 'ENG', title: 'Destruction of the Temple', origin: token, halfDamageOnSave: { value: '6d6', type: 'Energy', title: 'Destruction of the Temple', ap: true } });
}

// Once-per-scene stun lists, kept on the user's actor.
async function onceThisScene(a, actor, key, targets) {
    const seen = new Set(a.getActorFlags(actor, key) ?? []);
    const fresh = targets.filter(t => !seen.has(t.id));
    return { fresh, mark: async (t) => { seen.add(t.id); await a.addActorFlags(actor, { [key]: [...seen] }); } };
}

const hurtSelf = (a, token, dice, title) => a.executeDamageRoll(token, [token], dice, 'Energy', title, { ap: true });

export function registerManticore(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Charged Exoskeleton: 1/round on taking heat, 2 AP energy to a character within range 3; also raises the Charge Die',
                    triggers: ['onHeatGain'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && Number(data.heatChange) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await raiseCharge(a, reactorToken);
                        if (!(await a.consumeOncePerRound(reactorToken, 'manticore_exoskeleton'))) return;
                        const picked = await a.chooseToken(reactorToken, {
                            title: 'CHARGED EXOSKELETON', description: 'You took heat: pick a character within range 3 for 2 AP energy, or confirm with none to skip.',
                            range: 3, count: 1, includeSelf: false, allowEmptyConfirm: true
                        });
                        if (picked?.[0]) await a.executeDamageRoll(reactorToken, [picked[0]], 2, 'Energy', 'Charged Exoskeleton', { ap: true });
                    }
                },
                {
                    comments: 'Destruction of the Temple: energy damage taken raises the Charge Die',
                    triggers: ['onDamage'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (data.target?.id !== reactorToken.id) return false;
                        if (!Number(a.getActorFlags(reactorToken.actor, 'manticoreChargeDie'))) return false;
                        return (data.types ?? []).some((t, i) => String(t).toLowerCase() === 'energy' && Number(data.damages?.[i]) > 0);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const go = () => raiseCharge(a, reactorToken);
                        if (!a.afterFlow(data, go)) await go();
                    }
                },
                useFrame({
                    comments: 'Destruction of the Temple: Resistance to heat and a Charge Die at 1', action: /destruction|temple/i, core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [CHARGE]: 1 });
                        await a.removeGlobalBonus(token.actor, (b) => b?.id === TEMPLE_ID);
                        await a.addGlobalBonus(token.actor, { id: TEMPLE_ID, name: 'Destruction of the Temple (Resist Heat)', type: 'resistance', damageTypes: ['Heat'] }, { duration: 'encounter', origin: token });
                        await card(token.actor, 'DESTRUCTION OF THE TEMPLE', `<b>${token.name}</b> crackles with energy: <b>Resistance to heat</b> for the scene and a Charge Die at <b>1</b>. Heat or energy taken raises it; at 6 it discharges.`, 'sun');
                    }
                }),
                {
                    comments: 'Unstable System / Castigation: meltdown reminder when destroyed',
                    triggers: ['onDestroyed'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await card(reactorToken.actor, 'UNSTABLE SYSTEM', `<b>${reactorToken.name}</b> is destroyed: it suffers a <b>reactor meltdown at the end of its next turn</b>. In the Castigation State it explodes now instead: burst 2, Agility save or <b>8d6 explosive</b> (half on a success).`, 'radiation');
                    }
                },
                sceneReset('Destruction of the Temple and once-per-scene stuns end with the scene', [CHARGE, SMITTEN, EMPED])
            ]
        },
        'ms_beckoner': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [techHit({
                comments: 'Beckoner: Beckon swaps places, Summon pulls characters to the target', invade: true,
                run: async ({ a, token, hits, action }) => {
                    const t = hits[0];
                    if (/summon/i.test(action)) {
                        for (const c of charactersNear(a, t, 3)) await pullToward(a, c, t, 3, { title: 'SUMMON' });
                        return;
                    }
                    await hurtSelf(a, token, '1d6+2', 'Beckon');
                    const mine = { x: token.center.x, y: token.center.y };
                    const theirs = { x: t.center.x, y: t.center.y };
                    await a.moveToken(t, { destination: mine, teleport: true });
                    await a.moveToken(token, { destination: theirs, teleport: true });
                    await remind(token, 'BECKON', `Swapped with <b>${t.name}</b>. The target must be a mech of your Size or larger, and each must be able to stand in the other's space, or Beckon fails: undo the move if not.`, 'exchange-alt');
                }
            })]
        },
        'ms_smite': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [techHit({
                comments: 'Smite: self-damage, then Stun (Smite) or heat by adjacent characters (Sear)', invade: true,
                run: async ({ a, token, hits, action }) => {
                    const t = hits[0];
                    if (/sear/i.test(action)) {
                        await hurtSelf(a, token, '1d6', 'Sear');
                        const n = canvas.tokens.placeables.filter(c => c.id !== t.id && c.actor && c.actor.type !== 'deployable'
                            && (Number(c.actor.system?.size) || 1) >= 1 && (a.getTokenDistance(t, c) ?? 99) <= 1).length;
                        const heat = Math.min(6, 2 * n);
                        if (heat) await a.executeDamageRoll(token, [t], heat, 'Heat', 'Sear');
                        return;
                    }
                    await hurtSelf(a, token, '1d6', 'Smite');
                    const { fresh, mark } = await onceThisScene(a, token.actor, SMITTEN, [t]);
                    if (!fresh.length) return remind(token, 'SMITE', `<b>${t.name}</b> has already been Stunned by Smite this scene.`, 'bolt');
                    await saveOrStatus(a, token, fresh, { stat: 'SYS', statuses: ['stunned'], title: 'Smite', onFail: mark });
                }
            })]
        },
        'mw_arc_projector': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Arc Projector: secondary attack reminder',
                run: async ({ a, token, hits }) => {
                    const near = charactersNear(a, hits[0], 3).filter(c => c.id !== token.id && !hits.some(h => h.id === c.id));
                    const list = near.length ? near.map(c => `<b>${c.name}</b>`).join(', ') : 'none';
                    await remind(token, 'ARC PROJECTOR', `Arc to a different character within range 3 of ${hits[0].name} (no one twice, no bonus damage), <b>1 heat</b> per secondary attack. In range: ${list}.`, 'bolt');
                }
            })]
        },
        'ms_emp_pulse': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'EMP Pulse: you and non-Biological characters in burst 1 (on a failed Systems save) are Stunned',
                run: async ({ a, token }) => {
                    await statusNextTurn(a, [token], ['stunned'], 'EMP Pulse');
                    const bio = (c) => (c.actor?.items ?? []).some(i => (i.system?.tags ?? []).some(g => /biological/i.test(String(g?.lid ?? g?.id ?? g?.name ?? ''))));
                    const caught = charactersNear(a, token, 1).filter(c => !bio(c));
                    const { fresh, mark } = await onceThisScene(a, token.actor, EMPED, caught);
                    if (fresh.length) await saveOrStatus(a, token, fresh, { stat: 'SYS', statuses: ['stunned'], title: 'EMP Pulse', onFail: mark });
                }
            })]
        },
        'ms_lightning_generator': {
            category: 'License: Manticore',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Lightning Generator: 2 energy to everything adjacent when activated',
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
                        const targets = a.getTokensInRange(reactorToken, { range: 1, includeDeployables: true });
                        await card(reactorToken.actor, 'LIGHTNING GENERATOR', `<b>${reactorToken.name}</b> discharges: <b>2 energy</b> to ${targets.length ? targets.map(t => t.name).join(', ') : 'nothing adjacent'}.`, 'bolt');
                        if (targets.length) await a.executeDamageRoll(reactorToken, targets, 2, 'Energy', 'Lightning Generator');
                    }
                },
                {
                    comments: 'Lightning Generator: fires automatically for 4 AP energy at the start of a turn in the Danger Zone',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                        return a.inDangerZone(reactorToken);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const targets = a.getTokensInRange(reactorToken, { range: 1, includeDeployables: true });
                        await card(reactorToken.actor, 'LIGHTNING GENERATOR', `<b>${reactorToken.name}</b> starts the turn in the Danger Zone: the generator fires on its own for <b>4 AP energy</b> and <b>1 Heat</b> to ${reactorToken.name}.`, 'bolt');
                        if (targets.length) await a.executeDamageRoll(reactorToken, targets, 4, 'Energy', 'Lightning Generator', { ap: true });
                        await a.executeDamageRoll(reactorToken, [reactorToken], 1, 'Heat', 'Lightning Generator');
                    }
                }
            ]
        },
    });
}
