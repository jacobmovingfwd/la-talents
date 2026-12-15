// SSC Swallowtail license automations. [beta]
// Frame: traits and core
//  Integrated Cloak: at the end of a turn in which you didn't move, you become Invisible until you move or the start
//    of your next turn. Ending it when you take a reaction is a table ruling.
//  Prophetic Scanners: 1/round, when your Lock On (or Markerlight) lands, the target is also Shredded until the end of
//    its next turn.
//  Prophetic Interjection (core): for the rest of the scene, when an ally in line of sight is hit you're offered the
//    Tactical Simulation reaction: roll 1d6; on 4+ they gain Resistance to that attack's damage and may teleport up to
//    3 spaces, otherwise they may teleport up to 6.
// Gear: LL1-3
//  Lotus Projector (LL1): hostiles within 2 of the drone lose Hidden. (Moved from systems/; ignoring Invisible there is
//    not automated yet.)
//  Markerlight (LL1): on a tech hit, 2 heat and Lock On, and a card notes they can't benefit from soft cover until the
//    Lock On clears. Once before the start of your next turn, when an ally hits them, you're offered Weak Spot (your
//    reaction): the hit becomes a crit.
//  Retractable Profile (LL2): while on, +1 difficulty on ranged and tech attacks against you and you're Slowed.
//    (Moved from systems/.)
//  Oracle LMG-I (LL2): Lancer tags.
//  ATHENA-Class NHP (LL3): Simulacrum places a Blast 3 zone within Range 50 for the scene. Hostiles who end their turn
//    in it gain Lock On and lose Invisible and Hidden. Seeing everything inside and their lack of cover are table
//    rulings (a card lists them).
//  LB/OC Cloaking Field (LL3): you're Slowed, and you and allies within Burst 2 become Invisible until the end of your
//    next turn. Using it again ends it early; leaving the area, Stunned or taking damage are table rulings.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { useFrame, useSystem } from '../helpers/reactions.js';
import { toggle, slowEffect, clearEffect } from '../helpers/toggles.js';

const FRAME = 'mf_swallowtail';
const LABEL = 'License: Swallowtail';
const RP_ID = 'sys-retractable-profile';
const FLAG_LOTUS = 'lotusDroneId';
const MOVED = 'stMovedThisTurn';
const CLOAK = 'stIntegratedCloak';
const INTERJECT = 'stPropheticInterjection';
const MARKED = 'stMarkerlight';      // target id, for the Weak Spot reaction
const ATHENA = 'stAthenaZone';
const LBOC = 'stCloakingField';      // token ids made Invisible

async function shredOnLockOn(a, token, targets) {
    if (!targets.length || !(await a.consumeOncePerRound(token, 'st_prophetic_scanners'))) return;
    for (const t of targets) await a.applyEffectsToTokens({ tokens: [t], effectNames: ['shredded'], note: 'Prophetic Scanners', duration: a.untilEndOfTurn(t) });
    await card(token.actor, 'PROPHETIC SCANNERS', `${targets.map(t => `<b>${t.name}</b>`).join(', ')} also <b>Shredded</b> until the end of their next turn.`, 'satellite-dish');
}

async function dropField(a, token, why) {
    const ids = a.getActorFlags(token.actor, LBOC) ?? [];
    const toks = ids.map(id => canvas.tokens.get(id)).filter(Boolean);
    if (toks.length) await a.removeEffectsByNameFromTokens({ tokens: toks, effectNames: ['invisible'], note: 'LB/OC Cloaking Field' });
    await clearEffect(a, token, 'LB/OC Cloaking Field');
    await a.removeActorFlags(token.actor, { [LBOC]: true, stCloakingFieldArmed: true });
    await card(token.actor, 'LB/OC CLOAKING FIELD', `The cloaking field drops (${why}).`, 'eye');
}

export function registerSwallowtail(api) {
    api.registerDefaultItemReactions({
        'ms_lotus_projector': {
            category: 'License: Swallowtail',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Lotus Projector: Burst 2 field that exposes Hidden',
                triggers: ['onDeploy'],
                triggerSelf: true, triggerOther: false, onlyOnSourceMatch: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    return inst && !item.system?.destroyed && !item.system?.disabled && !!data.deployedTokens?.length;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const drone = data.deployedTokens[0];
                    await a.addActorFlags(reactorToken.actor, { [FLAG_LOTUS]: drone.id });
                    await a.createAura(drone, {
                        name: 'Lotus Projector', radius: 2, elevationAware: true,
                        macros: [{
                            mode: 'ENTER_LEAVE',
                            function: async (token, parent, aura, options) => {
                                    const api = game.modules.get('lancer-automations').api;
                                if (!options.hasEntered || token.id === parent.id || api.isFriendly(parent, token)) return;
                                await api.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['hidden'] });
                            }
                        }]
                    });
                    await card(reactorToken.actor, 'LOTUS PROJECTOR', `<b>${reactorToken.name}</b> deploys a scout drone: Burst 2. Hostiles inside lose <b>Hidden</b>. You know their location, HP, Evasion, E-Defense and Heat.`, 'eye');
                }
            }]
        },

        'ms_retractable_profile': {
            category: 'License: Swallowtail',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Retractable Profile: toggle',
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
                    await toggle(a, reactorToken, 'retractable', async () => {
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: RP_ID, name: 'Retractable Profile (+1 difficulty vs ranged and tech)', type: 'difficulty', val: 1,
                            rollTypes: ['attack'], applyToTargetter: true,
                            condition: (state) => {
                                const w = state?.item;
                                if (!w) return true;
                                return String(w.system?.active_profile?.type ?? w.system?.type ?? '').toUpperCase() !== 'MELEE';
                            }
                        }, { duration: 'indefinite', origin: reactorToken });
                        await slowEffect(a, reactorToken, 'Retractable Profile');
                        await card(reactorToken.actor, 'RETRACTABLE PROFILE', `<b>${reactorToken.name}</b> pulls in: ranged and tech attacks against them get <b>+1 difficulty</b>, they're <b>Slowed</b> and can't attack. Use the system again to end it.`, 'compress-arrows-alt');
                    }, async () => {
                        await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === RP_ID);
                        await clearEffect(a, reactorToken, 'Retractable Profile');
                        await card(reactorToken.actor, 'RETRACTABLE PROFILE', `<b>${reactorToken.name}</b> extends their profile again.`, 'expand-arrows-alt');
                    });
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Integrated Cloak: track movement on your turn; moving ends the cloak',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (game.combat?.combatant?.tokenId === reactorToken.id) await a.addActorFlags(reactorToken.actor, { [MOVED]: true });
                        if (!a.getActorFlags(reactorToken.actor, CLOAK)) return;
                        await a.removeActorFlags(reactorToken.actor, { [CLOAK]: true });
                        await a.removeEffectsByNameFromTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Integrated Cloak' });
                    }
                },
                {
                    comments: 'Integrated Cloak: Invisible at the end of a turn without moving',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const moved = !!a.getActorFlags(reactorToken.actor, MOVED);
                        await a.removeActorFlags(reactorToken.actor, { [MOVED]: true });
                        if (moved) return;
                        await a.addActorFlags(reactorToken.actor, { [CLOAK]: true });
                        await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Integrated Cloak', duration: { label: 'start', turns: 1, overrideTurnOriginId: reactorToken.id } });
                    }
                },
                {
                    comments: 'Prophetic Scanners: Lock On also Shreds (1/round)',
                    triggers: ['onTechHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return /lock ?on/i.test(String(data.actionName ?? '')) && a.checkGate(reactorToken, 'st_prophetic_scanners');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await shredOnLockOn(a, reactorToken, (data.targets ?? []).map(h => h?.target).filter(t => t?.actor));
                    }
                },
                useFrame({
                    comments: 'Prophetic Interjection: Tactical Simulation for the rest of the scene',
                    action: /prophetic interjection/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [INTERJECT]: true });
                        await card(token.actor, 'PROPHETIC INTERJECTION', `For the rest of the scene, when an ally in line of sight is hit, <b>${token.name}</b> may use <b>Tactical Simulation</b> as a reaction.`, 'dice-d6');
                    }
                }),
                {
                    comments: 'Tactical Simulation: when an ally in line of sight is hit, roll for Resistance and a teleport',
                    actionType: 'Reaction',
                    triggers: ['onHit'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, checkReaction: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!a.getActorFlags(reactorToken.actor, 'stPropheticInterjection')) return false;
                        if (!data.triggeringToken || !a.isHostile(reactorToken, data.triggeringToken)) return false;
                        return (data.targets ?? []).some(h => h?.target && h.target.id !== reactorToken.id && a.isFriendly(reactorToken, h.target) && a.hasLineOfSight(reactorToken, h.target));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const ally = (data.targets ?? []).map(h => h?.target).find(t => t && t.id !== reactorToken.id && a.isFriendly(reactorToken, t) && a.hasLineOfSight(reactorToken, t));
                        const { confirmed } = await a.askCard({
                            title: 'TACTICAL SIMULATION', description: `<b>${ally.name}</b> is hit by ${data.triggeringToken.name}. Spend your reaction to declare it a simulation?`,
                            yesText: 'Simulate', noText: 'Let it land', owner: reactorToken, originToken: reactorToken, relatedToken: ally, item
                        });
                        if (!confirmed) return;
                        await a.setReaction(reactorToken, false);
                        const roll = await new Roll('1d6').evaluate();
                        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: reactorToken.actor }), flavor: 'Tactical Simulation' });
                        const good = roll.total >= 4;
                        if (good) {
                            await a.addGlobalBonus(ally.actor, { id: 'st-tactical-sim', name: 'Tactical Simulation (Resistance)', type: 'resistance', damageTypes: ['all'], uses: 1, consumeOnUsage: true }, { duration: 'end', durationTurns: 0, origin: data.triggeringToken, refresh: true });
                        }
                        const n = good ? 3 : 6;
                        await card(reactorToken.actor, 'TACTICAL SIMULATION', `${roll.total}: ${good ? `it was a simulation. <b>${ally.name}</b> has Resistance to this attack's damage and` : `a glitch: no Resistance, but <b>${ally.name}</b>`} may teleport up to <b>${n}</b> spaces.`, 'dice-d6');
                        const mover = ally.document.isOwner ? a : a.asOwner(ally);
                        a.afterFlow(data, () => mover.moveToken(ally, { teleport: true, range: n, title: 'TACTICAL SIMULATION', description: `Teleport up to ${n} spaces to your "true" location (or cancel).` }));
                    }
                },
                {
                    comments: 'Prophetic Interjection and Integrated Cloak: end with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [INTERJECT]: true, [MOVED]: true, [CLOAK]: true });
                    }
                }
            ]
        },

        'ms_markerlight': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Markerlight: 2 heat and Lock On on a tech hit',
                    triggers: ['onTechHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.techItem?.id === item.id && (data.targets ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const targets = (data.targets ?? []).map(h => h?.target).filter(t => t?.actor);
                        await a.applyEffectsToTokens({ tokens: targets, effectNames: ['lockon'], note: 'Markerlight' });
                        await a.executeDamageRoll(reactorToken, targets, 2, 'Heat', 'Markerlight');
                        await a.addActorFlags(reactorToken.actor, { [MARKED]: targets[0].id });
                        await card(reactorToken.actor, 'MARKERLIGHT', `${targets.map(t => `<b>${t.name}</b>`).join(', ')}: 2 heat and <b>Lock On</b>, and no benefit from soft cover until the Lock On clears. Once before your next turn, an ally's hit on them can become a crit (Weak Spot).`, 'crosshairs');
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.system?.lid === FRAME) await shredOnLockOn(a, reactorToken, targets);
                    }
                },
                {
                    comments: 'Markerlight: Weak Spot, an ally\'s hit on the marked target becomes a crit',
                    actionType: 'Reaction',
                    triggers: ['onHit'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, checkReaction: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'stMarkerlight');
                        if (!id || !data.triggeringToken || !a.isFriendly(reactorToken, data.triggeringToken)) return false;
                        return (data.targets ?? []).some(h => h?.target?.id === id && !h.crit);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, MARKED);
                        const t = canvas.tokens.get(id);
                        const { confirmed } = await a.askCard({
                            title: 'WEAK SPOT', description: `${data.triggeringToken.name} hit <b>${t?.name}</b>. Spend your reaction to make it a critical hit?`,
                            yesText: 'Weak spot!', noText: 'Not yet', owner: reactorToken, originToken: reactorToken, relatedToken: t, item
                        });
                        if (!confirmed) return;
                        await a.setReaction(reactorToken, false);
                        await a.removeActorFlags(reactorToken.actor, { [MARKED]: true });
                        for (const h of data.flowState?.data?.hit_results ?? []) if (h?.target?.id === id) h.crit = true;
                        for (const h of data.targets ?? []) if (h?.target?.id === id) h.crit = true;
                        await card(reactorToken.actor, 'WEAK SPOT', `<b>${t?.name}</b> is hit in a weak spot: the attack is a <b>critical hit</b>. (If the damage card doesn't show crit damage, roll it as a crit.)`, 'crosshairs');
                    }
                },
                {
                    comments: 'Markerlight: Weak Spot expires at the start of your next turn',
                    triggers: ['onTurnStart', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'stMarkerlight');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [MARKED]: true });
                    }
                }
            ]
        },

        'ms_athena_class_nhp': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Simulacrum: a Blast 3 zone within Range 50 for the scene',
                    run: async ({ a, token }) => {
                        const old = a.getActorFlags(token.actor, ATHENA);
                        if (old && canvas.scene.templates.get(old)) await canvas.scene.deleteEmbeddedDocuments('MeasuredTemplate', [old]);
                        const placed = await a.placeZone(token, { range: 50, size: 3, type: 'Blast', fillColor: '#66ddff', los: false, title: 'SIMULACRUM' });
                        const tpl = (Array.isArray(placed) ? placed[0] : placed);
                        const id = tpl?.id ?? tpl?.document?.id;
                        if (id) await a.addActorFlags(token.actor, { [ATHENA]: id });
                        await card(token.actor, 'SIMULACRUM', `ATHENA models the area for the scene. ${token.name} sees everything inside (not line of sight) and knows every character's stats, weapons and systems. Hostiles inside get no cover and can't Hide or turn Invisible; those ending their turn inside gain <b>Lock On</b> and lose Invisible and Hidden.`, 'cube');
                    }
                }),
                {
                    comments: 'Simulacrum: hostiles ending their turn in the zone gain Lock On and lose Invisible and Hidden',
                    triggers: ['onTurnEnd'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'stAthenaZone');
                        return !!id && !!canvas.scene?.templates?.get(id) && !!data.triggeringToken && a.isHostile(reactorToken, data.triggeringToken);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const tpl = canvas.scene.templates.get(a.getActorFlags(reactorToken.actor, ATHENA));
                        const inside = (a.tokensInTemplate?.(tpl) ?? []).some(t => (t?.id ?? t) === data.triggeringToken.id);
                        if (!inside) return;
                        const t = data.triggeringToken;
                        await a.removeEffectsByNameFromTokens({ tokens: [t], effectNames: ['invisible', 'hidden'], note: 'Simulacrum' });
                        await a.applyEffectsToTokens({ tokens: [t], effectNames: ['lockon'], note: 'Simulacrum' });
                    }
                },
                {
                    comments: 'Simulacrum: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'stAthenaZone');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, ATHENA);
                        if (canvas.scene.templates.get(id)) await canvas.scene.deleteEmbeddedDocuments('MeasuredTemplate', [id]);
                        await a.removeActorFlags(reactorToken.actor, { [ATHENA]: true });
                    }
                }
            ]
        },

        'ms_lb_oc_cloaking_field': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'LB/OC Cloaking Field: you and allies in Burst 2 Invisible, you Slowed (use again to end it)',
                    run: async ({ a, token }) => {
                        if (a.getActorFlags(token.actor, LBOC)) return dropField(a, token, 'deactivated');
                        const allies = [token, ...charactersNear(a, token, 2).filter(t => a.isFriendly(token, t))];
                        const dur = { label: 'end', turns: 1, overrideTurnOriginId: token.id };
                        await a.applyEffectsToTokens({ tokens: allies, effectNames: ['invisible'], note: 'LB/OC Cloaking Field', duration: dur });
                        await slowEffect(a, token, 'LB/OC Cloaking Field');
                        await a.addActorFlags(token.actor, { [LBOC]: allies.map(t => t.id) });
                        await card(token.actor, 'LB/OC CLOAKING FIELD', `${allies.map(t => `<b>${t.name}</b>`).join(', ')} turn Invisible while fully inside Burst 2, until the end of ${token.name}'s next turn. ${token.name} is <b>Slowed</b>. Stunned or taking damage ends it.`, 'eye-slash');
                    }
                }),
                {
                    comments: 'LB/OC Cloaking Field: ends at the end of your next turn',
                    triggers: ['onTurnEnd', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'stCloakingField');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (triggerType === 'onTurnEnd' && !a.getActorFlags(reactorToken.actor, 'stCloakingFieldArmed')) {
                            return a.addActorFlags(reactorToken.actor, { stCloakingFieldArmed: true });
                        }
                        await a.removeActorFlags(reactorToken.actor, { stCloakingFieldArmed: true });
                        await dropField(a, reactorToken, triggerType === 'onCombatEnd' ? 'the scene ended' : 'end of your next turn');
                    }
                }
            ]
        }
    });
}
