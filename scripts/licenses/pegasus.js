// HORUS Pegasus license automations. [beta]
// Frame: traits and core
//  By the Way, I Know Everything: average damage instead of rolling is a table ruling.
//  Ushabti Omnigun (core passive): Fire Omnigun picks a character within Range 15 for 1 AP kinetic, sent as
//    paracausal damage so nothing reduces it. 1/round, or 3/round once Unshackle Ushabti is up.
//  Unshackle Ushabti (core active): 3 Omnigun shots a round for the rest of the scene.
// Gear: LL1-3
//  Hunter Lock (LL1): +3 bonus damage on the first hit each round against the chosen character. (Moved from systems/.)
//  Smartgun (LL1): Lancer tags.
//  Eye of HORUS (LL2): until the end of your next turn, characters within Sensors lose Hidden and Invisible against
//    your attacks. Checking their HP, Evasion, E-Defense and Heat is left to the sheet.
//  Mimic Gun (LL2): at the start of combat (and on Provoke) 3d20 are rolled for its Range cycle; at the start of each
//    of your turns after the first a card gives the current Range and damage (1 + half the Range, kinetic). Set the
//    weapon's range and damage on the sheet to match.
//  SISYPHUS-Class NHP (LL3): Bend Probability rolls 2d20 (X and Y) and keeps them until the end of your next turn.
//    When you or a character within Sensors rolls an attack, tech attack or check, a card offers to replace the d20
//    with X or Y (2 uses before the start of your next turn; each number once).
//  Autogun (LL3): a card at the end of your turn reminds you to fire it as a free action.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { sensorsOf } from '../helpers/actors.js';
import { remind, sceneReset, useFrame, useSystem, useWeapon } from '../helpers/reactions.js';

const FRAME = 'mf_pegasus';
const LABEL = 'License: Pegasus';
const HLOCK_ID = 'sys-hunter-lock';
const UNSHACKLED = 'pegUnshackled';
const SHOTS = 'pegOmnigunShots';   // { round, n }
const MIMIC = 'pegMimicGun';       // { rolls: [x, y, z], i }
const BEND = 'pegBend';            // { x, y, until, used }
const EYE_ID = 'peg-eye-of-horus';

const mimicCard = (token, m) => {
    const r = m.rolls[m.i];
    return card(token.actor, 'MIMIC GUN', `Range <b>${r}</b>, damage <b>${1 + Math.floor(r / 2)} kinetic</b> this turn (cycle ${m.rolls.join(' / ')}).`, 'random');
};

async function rollMimic(a, token) {
    const roll = await new Roll('3d20').evaluate();
    await roll.toMessage({ flavor: 'Mimic Gun' });
    const m = { rolls: roll.dice[0].results.map(r => r.result), i: 0 };
    await a.addActorFlags(token.actor, { [MIMIC]: m });
    await mimicCard(token, m);
}

export function registerPegasus(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Ushabti Omnigun: 1 AP kinetic within Range 15, 1/round (3/round unshackled); Unshackle Ushabti', action: /omnigun|unshackle/i, core: true,
                    run: async ({ a, token, action }) => {
                        if (!action || /unshackle/i.test(action)) {
                            await a.addActorFlags(token.actor, { [UNSHACKLED]: true });
                            return card(token.actor, 'UNSHACKLE USHABTI', `<b>${token.name}</b> can fire the Ushabti Omnigun <b>3/round</b> for the rest of the scene.`, 'infinity');
                        }
                        const round = game.combat?.round ?? 0;
                        const max = a.getActorFlags(token.actor, UNSHACKLED) ? 3 : 1;
                        const s = a.getActorFlags(token.actor, SHOTS);
                        const n = s?.round === round ? Number(s.n) || 0 : 0;
                        if (game.combat?.started && n >= max) return ui.notifications.warn(`The Ushabti Omnigun has fired ${n}/${max} times this round.`);
                        const t = (await a.chooseToken(token, { title: 'USHABTI OMNIGUN', description: 'Choose a character within Range 15 and line of sight.', range: 15, count: 1, includeSelf: false }))?.[0];
                        if (!t) return;
                        await a.addActorFlags(token.actor, { [SHOTS]: { round, n: n + 1 } });
                        await a.executeDamageRoll(token, [t], 1, 'Kinetic', 'Ushabti Omnigun', { ap: true, paracausal: true });
                    }
                }),
                sceneReset('Unshackle Ushabti ends with the scene', [UNSHACKLED, SHOTS])
            ]
        },
        'ms_hunter_lock': {
            category: 'License: Pegasus',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Hunter Lock: +3 bonus damage on your first successful attack against the chosen character each round',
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
                    const picked = await a.chooseToken(reactorToken, {
                        title: 'HUNTER LOCK', description: 'Choose a character within Sensors.',
                        range: Number(reactorToken.actor?.system?.sensor_range) || 10, count: 1, includeSelf: false
                    });
                    const target = picked?.[0];
                    if (!target) return;
                    await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === HLOCK_ID);
                    await a.addGlobalBonus(reactorToken.actor, {
                        id: HLOCK_ID, name: `Hunter Lock (${target.name}, +3 damage)`, type: 'damage', damageMode: 'add',
                        damage: [{ type: 'Variable', val: '3' }], rollTypes: ['damage'], applyTo: [target.id], frequency: 'round'
                    }, { duration: 'encounter', origin: reactorToken });
                    await card(reactorToken.actor, 'HUNTER LOCK', `<b>${reactorToken.name}</b> locks on to <b>${target.name}</b>: the first successful attack each round deals <b>+3 bonus damage</b> for the rest of the scene.`, 'crosshairs');
                }
            }]
        },
        'ms_eye_of_horus': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Eye of HORUS: characters within Sensors lose Hidden and Invisible against you until the end of your next turn',
                run: async ({ a, token }) => {
                    await a.removeGlobalBonus(token.actor, (b) => b?.id === EYE_ID);
                    await a.addGlobalBonus(token.actor, {
                        id: EYE_ID, name: 'Eye of HORUS', type: 'target_modifier', subtype: 'no_invisible',
                        applyToCondition: (target, state, reactorToken) => {
                            const api = game.modules.get('lancer-automations')?.api;
                            const d = api?.getTokenDistance(reactorToken, target);
                            return typeof d === 'number' && d <= (Number(reactorToken.actor?.system?.sensor_range) || 10);
                        }
                    }, { duration: 'end', durationTurns: 1, origin: token });
                    await card(token.actor, 'EYE OF HORUS', `Until the end of ${token.name}'s next turn, characters within Sensors (${sensorsOf(token.actor)}) don't benefit from Hidden or Invisible against it. Check hostile HP, Evasion, E-Defense and Heat on their sheets.`, 'eye');
                }
            })]
        },
        'mw_mimic_gun': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [
                {
                    comments: 'Mimic Gun: roll the 3d20 Range cycle at the start of combat',
                    triggers: ['onCombatStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !item.system?.destroyed && (reactorToken.actor?.items ?? []).some(i => i.id === item.id);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await rollMimic(a, reactorToken);
                    }
                },
                {
                    comments: 'Mimic Gun: cycle to the next Range at the start of each of your turns after the first',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !item.system?.destroyed && !!a.getActorFlags(reactorToken.actor, 'pegMimicGun');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const m = a.getActorFlags(reactorToken.actor, MIMIC);
                        if (m.started) m.i = (m.i + 1) % m.rolls.length;
                        m.started = true;
                        await a.addActorFlags(reactorToken.actor, { [MIMIC]: m });
                        await mimicCard(reactorToken, m);
                    }
                },
                useWeapon({ comments: 'Mimic Gun: Provoke rolls a new cycle', action: /provoke/i, run: ({ a, token }) => rollMimic(a, token) }),
                sceneReset('Mimic Gun cycle ends with combat', [MIMIC])
            ]
        },
        'ms_sisyphus_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'SISYPHUS: Bend Probability rolls X and Y', action: /bend/i,
                    run: async ({ a, token }) => {
                        const roll = await new Roll('2d20').evaluate();
                        await roll.toMessage({ flavor: 'Bend Probability' });
                        const [x, y] = roll.dice[0].results.map(r => r.result);
                        await a.addActorFlags(token.actor, { [BEND]: { x, y, round: game.combat?.round ?? 0, used: 0, spent: [] } });
                        await card(token.actor, 'BEND PROBABILITY', `X = <b>${x}</b>, Y = <b>${y}</b> until the end of ${token.name}'s next turn. Probabilistic Cannibalism is up (2 uses before the start of your next turn).`, 'dice-d20');
                    }
                }),
                {
                    comments: 'SISYPHUS: Probabilistic Cannibalism replaces a d20 within Sensors with X or Y',
                    triggers: ['onRoll'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    isReaction: true, actionType: 'Reaction',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const b = a.getActorFlags(reactorToken.actor, 'pegBend');
                        if (!b || (Number(b.used) || 0) >= 2 || (b.spent ?? []).length >= 2) return false;
                        if (!['attackRoll', 'techAttackRoll', 'skillRoll'].includes(data.rollType)) return false;
                        if (!(data.roll?.dice ?? []).some(d => d.faces === 20)) return false;
                        const t = data.triggeringToken;
                        if (!t || t.id === reactorToken.id) return true;
                        const d = a.getTokenDistance(reactorToken, t);
                        return typeof d === 'number' && d <= (Number(reactorToken.actor?.system?.sensor_range) || 10);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const b = a.getActorFlags(reactorToken.actor, BEND);
                        const d20 = (data.roll?.dice ?? []).find(d => d.faces === 20);
                        const face = Number(d20?.total) || 0;
                        const left = [['X', b.x], ['Y', b.y]].filter(([k]) => !(b.spent ?? []).includes(k));
                        const who = data.triggeringToken?.name ?? 'Someone';
                        const choice = await a.startChoiceCard({
                            title: 'PROBABILISTIC CANNIBALISM',
                            description: `${who} rolled a d20 of <b>${face}</b> (total ${data.total}).`,
                            choices: [...left.map(([k, v]) => ({ text: `Make it ${v} (${k})` })), { text: 'Leave it' }]
                        });
                        if (choice === null || choice === undefined || choice >= left.length) return;
                        const [k, v] = left[choice];
                        await a.addActorFlags(reactorToken.actor, { [BEND]: { ...b, used: (Number(b.used) || 0) + 1, spent: [...(b.spent ?? []), k] } });
                        data.changeRoll(Number(data.total) - face + v);
                    }
                },
                {
                    comments: 'SISYPHUS: X and Y are lost at the end of your next turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const b = a.getActorFlags(reactorToken.actor, 'pegBend');
                        return !!b && (game.combat?.round ?? 0) > (Number(b.round) || 0);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [BEND]: true });
                    }
                },
                sceneReset('Bend Probability ends with the scene', [BEND])
            ]
        },
        'mw_autogun': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Autogun: end-of-turn reminder',
                triggers: ['onTurnEnd'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: false, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return !item.system?.destroyed && (reactorToken.actor?.items ?? []).some(i => i.id === item.id);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await remind(reactorToken, 'AUTOGUN', 'Fire the <b>Autogun</b> now as a free action (Range 15, 3 kinetic; no talents).', 'crosshairs');
                }
            }]
        },
    });
}
