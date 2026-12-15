// HORUS Minotaur license automations. [beta]
// Frame: traits and core
//  Invert Cockpit, Internal Metafold, Localized Maze: table rulings (no automation).
//  Metafold Maze (core passive): when your tech attack hits, a card offers to escalate the target: Slowed, then
//    Immobilized if already Slowed, then Stunned if already Immobilized (Stunned once per character per combat).
//    Each lasts until the end of your next turn.
//  Maze (core active): pick a character within Sensors: Stunned. At the end of each of their turns they make a Systems
//    save (+3 difficulty, then 1 accuracy better each try) to end it.
// Gear: LL1-3
//  Mesmer Charges (LL1): Mesmer Beacon: pick a target within range 5, Systems save or Slowed-style reminder (they can
//    only move toward you until the end of their next turn). Mesmer Mine: a card for the Burst 2 Systems save or
//    Immobilized; the target picks are yours.
//  Viral Logic Suite (LL1): Logic Bomb: pick characters within burst 2 of the target, Systems save or Slowed (ends when
//    they end a turn not adjacent to anyone: a card reminds them). Banish: a card on the target's sheet; each
//    voluntary move until the end of their next turn deals 2 heat per space (max 6), automatically.
//  Aggressive System Sync (LL2): Chains of Prometheus (4 heat on a hit, then 2 heat at the end of each of their turns
//    while more than range 3 from you) and Excommunicate (the first time each round they start their turn next to, or
//    move next to, one of their allies, both take 3 heat). One target at a time; their Systems save to end it is a
//    table action (a card says so).
//  Metafold Carver (LL2): Ophidian Trek teleports the target 1d6+1 toward you (pre-placed, you confirm). Fold Space
//    hides the target's token until the start of its next turn.
//  Interdiction Field (LL3): toggle. While on, you're Slowed and a burst 3 aura makes hostiles that start their turn in
//    it or first enter it each round make a Systems save or be Slowed until the end of their next turn.
//  Law of Blades (LL3): on a hit, a card names the forced attack or action; the target's player (or the GM) takes it.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from '../common.js';
import { charactersNear, sensorsOf, statusOn } from '../helpers/actors.js';
import { pullToward } from '../helpers/movement.js';
import { toggle } from '../helpers/toggles.js';
import { remind, saveOrStatus, sceneReset, techHit, useFrame, useSystem } from '../helpers/reactions.js';

const FRAME = 'mf_minotaur';
const LABEL = 'License: Minotaur';
const MAZE_STUNNED = 'minoMazeStunned';   // token ids stunned by Metafold Maze this combat
const MAZE = 'minoMaze';                  // { [tokenId]: tries }
const CHAINS = 'minoChains';              // token id
const EXCOM = 'minoExcommunicate';        // token id
const BANISH = 'minoBanish';              // on the target: { by, heat, until }

const yourNextTurn = (a, token) => a.untilEndOfTurn(token);

async function escalate(a, token, t) {
    const dur = { duration: yourNextTurn(a, token) };
    if (statusOn(t.actor, 'immobilized')) {
        const done = new Set(a.getActorFlags(token.actor, MAZE_STUNNED) ?? []);
        if (done.has(t.id)) return remind(token, 'METAFOLD MAZE', `<b>${t.name}</b> has already been Stunned by Metafold Maze this combat.`, 'dungeon');
        done.add(t.id);
        await a.addActorFlags(token.actor, { [MAZE_STUNNED]: [...done] });
        return a.applyEffectsToTokens({ tokens: [t], effectNames: ['stunned'], note: 'Metafold Maze', ...dur });
    }
    if (statusOn(t.actor, 'slow')) return a.applyEffectsToTokens({ tokens: [t], effectNames: ['immobilized'], note: 'Metafold Maze', ...dur });
    return a.applyEffectsToTokens({ tokens: [t], effectNames: ['slow'], note: 'Metafold Maze', ...dur });
}

// One-target scene effects (Chains, Excommunicate): a flag on you naming the target.
async function bind(a, token, key, t, title, body) {
    await a.addActorFlags(token.actor, { [key]: t.id });
    await card(token.actor, title, `${body} <b>${t.name}</b> can end it with a successful <b>Systems save</b> as a full action (clear it by hand on a success).`, 'link');
}

const heat = (a, src, targets, n, title) => a.executeDamageRoll(src, targets, n, 'Heat', title);

export function registerMinotaur(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Metafold Maze: escalate a target hit by your tech attack',
                    triggers: ['onTechHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id && (data.targets ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const hits = (data.targets ?? []).map(h => h?.target).filter(t => t?.actor);
                        const go = async () => {
                            const pick = hits.length > 1
                                ? (await a.chooseToken(reactorToken, { title: 'METAFOLD MAZE', description: 'Escalate one target hit, or confirm with none to skip.', selection: hits, count: 1, allowEmptyConfirm: true }))?.[0]
                                : (await a.startChoiceCard({ title: 'METAFOLD MAZE', description: `Escalate ${hits[0]?.name}? (Slowed, then Immobilized, then Stunned)`, choices: [{ text: 'Escalate' }, { text: 'Skip' }] })) === 0 ? hits[0] : null;
                            if (pick) await escalate(a, reactorToken, pick);
                        };
                        if (!a.afterFlow(data, go)) await go();
                    }
                },
                useFrame({
                    comments: 'Maze: Stun a character within Sensors', action: /^maze$/i, core: true,
                    run: async ({ a, token }) => {
                        const t = (await a.chooseToken(token, { title: 'MAZE', description: 'Choose a character within Sensors.', range: sensorsOf(token.actor), count: 1, includeSelf: false }))?.[0];
                        if (!t) return;
                        await a.applyEffectsToTokens({ tokens: [t], effectNames: ['stunned'], note: 'Maze' });
                        await a.addActorFlags(token.actor, { [MAZE]: { ...(a.getActorFlags(token.actor, MAZE) ?? {}), [t.id]: 0 } });
                        await card(token.actor, 'MAZE', `<b>${t.name}</b> is <b>Stunned</b> in the maze. At the end of each of their turns they make a Systems save at +3 difficulty, 1 accuracy better each try.`, 'dungeon');
                    }
                }),
                {
                    comments: 'Maze: the trapped character saves at the end of each of their turns',
                    triggers: ['onTurnEnd'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const m = a.getActorFlags(reactorToken.actor, 'minoMaze') ?? {};
                        return !!data.triggeringToken && m[data.triggeringToken.id] !== undefined;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        const m = { ...(a.getActorFlags(reactorToken.actor, MAZE) ?? {}) };
                        const tries = Number(m[t.id]) || 0;
                        const net = 3 - tries;
                        await a.executeSaveVsEffect([t], {
                            stat: 'SYS', title: 'Maze', origin: reactorToken,
                            ...(net > 0 ? { difficulty: net } : net < 0 ? { accuracy: -net } : {}),
                            onPass: async (x) => {
                                await a.removeEffectsByNameFromTokens({ tokens: [x], effectNames: ['stunned'], note: 'Maze' });
                                delete m[x.id];
                                await a.removeActorFlags(reactorToken.actor, { [MAZE]: true });
                                if (Object.keys(m).length) await a.addActorFlags(reactorToken.actor, { [MAZE]: m });
                            },
                            onFail: async (x) => { m[x.id] = tries + 1; await a.addActorFlags(reactorToken.actor, { [MAZE]: m }); }
                        });
                    }
                },
                sceneReset('Metafold Maze, Maze, Chains and Excommunicate end with the scene', [MAZE_STUNNED, MAZE, CHAINS, EXCOM])
            ]
        },
        'ms_mesmer_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Mesmer Charges: Beacon save; Mine reminder',
                run: async ({ a, token, action }) => {
                    if (/mine/i.test(action)) return remind(token, 'MESMER MINE', 'When the mine detonates: characters in the <b>Burst 2</b> area make a Systems save or are <b>Immobilized</b> until the end of their next turn.', 'bomb');
                    const t = (await a.chooseToken(token, { title: 'MESMER BEACON', description: 'Choose a target within Range 5.', range: 5, count: 1, includeSelf: false }))?.[0];
                    if (!t) return;
                    await saveOrStatus(a, token, [t], {
                        stat: 'SYS', title: 'Mesmer Beacon',
                        onFail: (x) => card(token.actor, 'MESMER BEACON', `Until the end of their next turn, <b>${x.name}</b>'s only voluntary movement is toward <b>${token.name}</b>.`, 'magnet')
                    });
                }
            })]
        },
        'ms_viral_logic_suite': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                techHit({
                    comments: 'Viral Logic Suite: Logic Bomb saves; Banish marks the target', invade: true,
                    run: async ({ a, token, hits, action }) => {
                        const t = hits[0];
                        if (/banish/i.test(action)) {
                            const r = game.combat?.round ?? 0;
                            await a.addActorFlags(t.actor, { [BANISH]: { by: token.id, heat: 0, round: r } });
                            return card(token.actor, 'BANISH', `Until the end of its next turn, <b>${t.name}</b> takes <b>2 heat per space</b> it voluntarily moves (max 6).`, 'door-open');
                        }
                        const near = charactersNear(a, t, 2).concat([t]).filter(c => c.id !== token.id);
                        const picked = await a.chooseToken(token, { title: 'LOGIC BOMB', description: `Choose characters within burst 2 of ${t.name}.`, selection: near, preSelected: near.filter(c => a.isHostile(token, c)), count: -1, allowEmptyConfirm: true });
                        if (picked?.length) await saveOrStatus(a, token, picked, {
                            stat: 'SYS', statuses: ['slow'], title: 'Logic Bomb', duration: 'indefinite',
                            onFail: (x) => card(x.actor, 'LOGIC BOMB', `<b>${x.name}</b> is Slowed until they end one of their turns not adjacent to any character (remove it then).`, 'virus')
                        });
                    }
                }),
                {
                    comments: 'Banish: 2 heat per space the target voluntarily moves, max 6; ends after its next turn',
                    triggers: ['onMove', 'onTurnEnd'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        const b = t?.actor ? a.getActorFlags(t.actor, 'minoBanish') : null;
                        if (!b || b.by !== reactorToken.id) return false;
                        if (triggerType === 'onTurnEnd') return true;
                        return !data.moveInfo?.isInvoluntary && Number(data.distanceMoved) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        const b = a.getActorFlags(t.actor, BANISH);
                        if (triggerType === 'onTurnEnd') {
                            if ((game.combat?.round ?? 0) > b.round || game.combat?.combatant?.tokenId === t.id) await a.removeActorFlags(t.actor, { [BANISH]: true });
                            return;
                        }
                        const add = Math.min(6 - (Number(b.heat) || 0), 2 * Math.round(Number(data.distanceMoved)));
                        if (add <= 0) return;
                        await a.addActorFlags(t.actor, { [BANISH]: { ...b, heat: (Number(b.heat) || 0) + add } });
                        await heat(a, reactorToken, [t], add, 'Banish');
                    }
                }
            ]
        },
        'ms_aggressive_system_sync': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                techHit({
                    comments: 'Aggressive System Sync: Chains of Prometheus and Excommunicate',
                    run: async ({ a, token, hits, action }) => {
                        const t = hits[0];
                        if (/excommunicate/i.test(action)) return bind(a, token, EXCOM, t, 'EXCOMMUNICATE', `For the rest of the scene, the first time each round <b>${t.name}</b> starts its turn next to, or moves next to, one of its allies, both take <b>3 heat</b>.`);
                        await heat(a, token, [t], 4, 'Chains of Prometheus');
                        await bind(a, token, CHAINS, t, 'CHAINS OF PROMETHEUS', `For the rest of the scene, <b>${t.name}</b> takes <b>2 heat</b> whenever it ends its turn more than range 3 from you.`);
                    }
                }),
                {
                    comments: 'Chains of Prometheus: 2 heat at the end of the bound target\'s turn beyond range 3; Excommunicate: 3 heat to it and an adjacent ally, 1/round',
                    triggers: ['onTurnEnd', 'onTurnStart', 'onMove'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = data.triggeringToken?.id;
                        if (!id) return false;
                        if (triggerType === 'onTurnEnd') return a.getActorFlags(reactorToken.actor, 'minoChains') === id;
                        return a.getActorFlags(reactorToken.actor, 'minoExcommunicate') === id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        if (triggerType === 'onTurnEnd') {
                            if ((a.getTokenDistance(reactorToken, t) ?? 0) > 3) await heat(a, reactorToken, [t], 2, 'Chains of Prometheus');
                            return;
                        }
                        if (triggerType === 'onMove' && game.combat?.combatant?.tokenId !== t.id) return;
                        const ally = canvas.tokens.placeables.find(c => c.id !== t.id && c.actor && c.actor.type !== 'deployable' && a.isFriendly(t, c) && (a.getTokenDistance(t, c) ?? 99) <= 1);
                        if (!ally) return;
                        if (!(await a.consumeOncePerRound(t, 'mino_excommunicate'))) return;
                        await heat(a, reactorToken, [t, ally], 3, 'Excommunicate');
                    }
                }
            ]
        },
        'ms_metafold_carver': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [techHit({
                comments: 'Metafold Carver: Ophidian Trek teleport toward you; Fold Space hides the target', invade: true,
                run: async ({ a, token, hits, action }) => {
                    const t = hits[0];
                    if (/fold space/i.test(action)) {
                        await t.document.update({ hidden: true });
                        await a.addActorFlags(token.actor, { minoFolded: t.id });
                        return card(token.actor, 'FOLD SPACE', `<b>${t.name}</b> vanishes until the start of its next turn, then returns to the same space (or the nearest free one of its choice).`, 'eye-slash');
                    }
                    const roll = await new Roll('1d6+1').evaluate();
                    await roll.toMessage({ flavor: 'Ophidian Trek' });
                    await pullToward(a, t, token, roll.total, { title: 'OPHIDIAN TREK', description: `Teleport ${t.name} ${roll.total} spaces directly toward ${token.name}. If the space is occupied, the teleport fails.` });
                }
            }), {
                comments: 'Fold Space: the target returns at the start of its next turn',
                triggers: ['onTurnStart'],
                triggerSelf: false, triggerOther: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return !!data.triggeringToken && a.getActorFlags(reactorToken.actor, 'minoFolded') === data.triggeringToken.id;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.removeActorFlags(reactorToken.actor, { minoFolded: true });
                    await data.triggeringToken.document.update({ hidden: false });
                }
            }]
        },
        'ms_interdiction_field': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'Interdiction Field: toggle a burst 3 Slowing field; you are Slowed while it is up',
                run: async ({ a, token }) => toggle(a, token, 'interdiction', async () => {
                    await a.applyEffectsToTokens({ tokens: [token], effectNames: ['slow'], note: 'Interdiction Field' });
                    const hit = async (t, parent) => {
                        if (t.id === parent.id || t.actor?.type === 'deployable' || !api.isHostile(parent, t)) return;
                        await api.executeSaveVsEffect([t], {
                            stat: 'SYS', title: 'Interdiction Field', origin: parent,
                            onFail: (x) => api.applyEffectsToTokens({ tokens: [x], effectNames: ['slow'], note: 'Interdiction Field', duration: api.untilEndOfTurn(x) })
                        });
                    };
                    await a.createAura(token, {
                        name: 'Interdiction Field', radius: 3,
                        macros: [
                            { mode: 'ENTER', scope: { hit }, function: async (t, parent, aura, options) => { if (options.hasEntered && (await api.consumeOncePerRound(t, 'interdiction-' + parent.id))) await hit(t, parent); } },
                            { mode: 'TARGET_TURN_START', scope: { hit }, function: async (t, parent) => { await hit(t, parent); } }
                        ]
                    });
                    await card(token.actor, 'INTERDICTION FIELD', 'Burst 3 field up; you are Slowed. Only characters you choose can teleport into or within it.', 'ban');
                }, async () => {
                    await a.deleteAuras(token, { name: 'Interdiction Field' });
                    await a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['slow'], note: 'Interdiction Field' });
                    await card(token.actor, 'INTERDICTION FIELD', 'Field down.', 'ban');
                })
            })]
        },
        'ms_law_of_blades': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [techHit({
                comments: 'Law of Blades: reminder of the forced reaction',
                run: async ({ token, hits, action }) => {
                    const t = hits[0];
                    if (/slave/i.test(action)) return remind(token, 'SLAVE SYSTEMS', `<b>${t.name}</b> takes your choice of Boost, Stabilize, Improvised Attack, Grapple or Ram as a reaction, at a target you pick.`, 'user-cog');
                    return remind(token, 'PREDATOR/PREY CONCEPTS', `<b>${t.name}</b> attacks a different character or object of your choice with one weapon you pick, as a reaction.`, 'user-cog');
                }
            })]
        },
    });
}
