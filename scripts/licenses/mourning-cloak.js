// SSC Mourning Cloak license automations. [beta]
// Frame: traits and core
//  Hunter: 1/round, a melee hit deals +1d6 bonus damage if nobody else is adjacent to the target.
//  Biotic Components is applied by the Lancer system.
//  Blinkspace Jump (full action): roll 3d6 and teleport up to that many spaces (line of sight not needed). Triples
//    mean you vanish until the group rests (a card says so). An occupied destination losing the action is a table
//    ruling.
//  Stabilize Singularity (core): for the rest of the scene your Boosts and standard moves are teleports (a card
//    reminds you; use the teleport move).
// Gear: LL1-3
//  Fold Knife (LL1): on a crit you're offered a 2-space teleport after the attack.
//  Vijaya Rockets (LL1): Lancer tags.
//  Hunter Logic Suite (LL2): Stalk Prey makes the target treat you as Invisible until it next damages you (one target
//    at a time); Terrify Impairs it until the end of its next turn (and a card notes it can't move closer to you).
//  Singularity Motivator (LL2): when you take damage, spend your Reaction to teleport 1d6 spaces. (Moved from systems/.)
//  FADE Cloak (LL3): you become intangible (phasing movement, a status icon) for the scene. At the start of each of
//    your turns roll 1d6: 3 or less and you're back in realspace until your next turn. Using it again deactivates it.
//    Not interacting with anything while intangible is a table ruling.
//  Variable Sword (LL3): +1d6 bonus damage on a crit.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { useFrame, useSystem, weaponHit, statusNextTurn } from '../helpers/reactions.js';

const FRAME = 'mf_mourning_cloak';
const LABEL = 'License: Mourning Cloak';
const STALKED = 'mcStalkPrey';
const STALK_ID = 'mc-stalk-prey';
const FADE = 'mcFadeCloak';
const INTANGIBLE = { name: 'Intangible (FADE Cloak)', icon: 'icons/svg/mystery-man.svg', isCustom: true, description: 'Out of phase: moves through obstructions, can\'t interact or be interacted with.' };
const PHASE_ID = 'mc-fade-phasing';

async function phaseIn(a, token) {
    await a.applyEffectsToTokens({ tokens: [token], effectNames: [INTANGIBLE], note: 'FADE Cloak', notify: false });
    await a.addGlobalBonus(token.actor, { id: PHASE_ID, name: 'FADE Cloak (phasing)', type: 'movement', subtype: 'phasing' }, { duration: 'indefinite', origin: token, refresh: true });
}
async function phaseOut(a, token) {
    await a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: [INTANGIBLE.name], note: 'FADE Cloak' });
    await a.removeGlobalBonus(token.actor, (b) => b?.id === PHASE_ID);
}
async function endStalk(a, token) {
    await a.removeActorFlags(token.actor, { [STALKED]: true });
    await a.removeGlobalBonus(token.actor, (b) => b?.id === STALK_ID);
}

export function registerMourningCloak(api) {
    api.registerDefaultItemReactions({
        'ms_singularity_motivator': {
            category: 'License: Mourning Cloak',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Exposed Singularity: teleport 1d6 spaces when your mech takes damage',
                triggers: ['onDamage'],
                triggerSelf: true, triggerOther: true,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                isReaction: true, checkReaction: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return data.target?.id === reactorToken.id && (data.damages ?? []).some(n => Number(n) > 0);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const { confirmed } = await a.askCard({
                        title: 'EXPOSED SINGULARITY',
                        description: `<b>${reactorToken.name}</b> is taking damage. Spend your Reaction to teleport to a free space within 1d6 spaces?`,
                        yesText: 'Teleport', noText: 'Stay', owner: reactorToken, originToken: reactorToken
                    });
                    if (!confirmed) return;
                    await a.setReaction(reactorToken, false);
                    const roll = await new Roll('1d6').evaluate();
                    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: reactorToken.actor }), flavor: 'Exposed Singularity' });
                    const n = roll.total;
                    await card(reactorToken.actor, 'EXPOSED SINGULARITY', `<b>${reactorToken.name}</b> rolls <b>${n}</b>: teleport up to ${n} spaces.`, 'atom');
                    await a.moveToken(reactorToken, { teleport: true, range: n, title: 'EXPOSED SINGULARITY', description: `Teleport to a free space within ${n} spaces.` });
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Hunter: 1/round, +1d6 on a melee hit when nobody else is adjacent to the target',
                    triggers: ['onHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id || !data.weapon) return false;
                        const t = String(data.weapon.system?.active_profile?.type ?? data.weapon.system?.type ?? '').toUpperCase();
                        return t === 'MELEE' && a.checkGate(reactorToken, 'mc_hunter');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const lone = (data.targets ?? []).map(h => h?.target).find(t => t?.actor
                            && !charactersNear(a, t, 1).some(o => o.id !== reactorToken.id));
                        if (!lone) return;
                        a.afterFlow(data, async () => {
                            if (!(await a.consumeOncePerRound(reactorToken, 'mc_hunter'))) return;
                            await a.executeDamageRoll(reactorToken, [lone], '1d6', 'Kinetic', 'Hunter');
                        });
                    }
                },
                useFrame({
                    comments: 'Blinkspace Jump: teleport up to 3d6 spaces',
                    action: /blinkspace/i,
                    run: async ({ a, token }) => {
                        const roll = await new Roll('3d6').evaluate();
                        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: token.actor }), flavor: 'Blinkspace Jump' });
                        const dice = roll.dice[0]?.results?.map(r => r.result) ?? [];
                        if (dice.length === 3 && dice.every(d => d === dice[0])) {
                            return card(token.actor, 'BLINKSPACE JUMP', `Triples (${dice.join(', ')})! <b>${token.name}</b> vanishes into blinkspace until the group rests, then reappears nearby.`, 'atom');
                        }
                        await a.moveToken(token, { teleport: true, range: roll.total, title: 'BLINKSPACE JUMP', description: `Teleport up to ${roll.total} spaces (no line of sight needed). An occupied space means you stay put and lose the action.` });
                    }
                }),
                useFrame({
                    comments: 'Stabilize Singularity: Boosts and standard moves are teleports for the scene',
                    action: /stabilize singularity/i,
                    core: true,
                    run: ({ token }) => card(token.actor, 'STABILIZE SINGULARITY', `For the rest of the scene <b>${token.name}</b> teleports whenever it Boosts or makes a standard move.`, 'atom')
                })
            ]
        },

        'mw_fold_knife': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Fold Knife: teleport 2 spaces after a crit',
                crit: true,
                run: ({ a, token }) => a.moveToken(token, { teleport: true, range: 2, title: 'FOLD KNIFE', description: 'Teleport up to 2 spaces in any direction (or cancel).' })
            })]
        },

        'ms_hunter_logic_suite': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Hunter Logic Suite: Stalk Prey and Terrify invades',
                    triggers: ['onInvadeHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.techItem?.id === item.id && /stalk|terrify/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const targets = (data.targets ?? []).map(h => h.target).filter(t => t?.actor);
                        if (/terrify/i.test(String(data.actionName))) {
                            await statusNextTurn(a, targets, ['impaired'], 'Terrify');
                            return card(reactorToken.actor, 'TERRIFY', `${targets.map(t => `<b>${t.name}</b>`).join(', ')}: <b>Impaired</b> and can't voluntarily move closer to ${reactorToken.name} until the end of their next turn.`, 'ghost');
                        }
                        const t = targets[0];
                        if (!t) return;
                        await endStalk(a, reactorToken);
                        await a.addActorFlags(reactorToken.actor, { [STALKED]: t.id });
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: STALK_ID, name: `Stalk Prey (Invisible to ${t.name})`, type: 'target_modifier', subtype: 'invisible', applyToTargetter: true, applyTo: [t.id]
                        }, { duration: 'indefinite', origin: reactorToken });
                        await card(reactorToken.actor, 'STALK PREY', `<b>${t.name}</b> treats <b>${reactorToken.name}</b> as Invisible until it next damages ${reactorToken.name}.`, 'eye-slash');
                    }
                },
                {
                    comments: 'Stalk Prey: ends when the stalked character damages you, or at the end of the scene',
                    triggers: ['onDamage', 'onCombatEnd'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'mcStalkPrey');
                        if (!id) return false;
                        if (triggerType === 'onCombatEnd') return true;
                        return data.target?.id === reactorToken.id && data.triggeringToken?.id === id && (data.damages ?? []).some(n => Number(n) > 0);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await endStalk(a, reactorToken);
                    }
                }
            ]
        },

        'ms_fade_cloak': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'FADE Cloak: go intangible for the scene (use again to deactivate)',
                    run: async ({ a, token }) => {
                        if (a.getActorFlags(token.actor, FADE)) {
                            await a.removeActorFlags(token.actor, { [FADE]: true });
                            await phaseOut(a, token);
                            return card(token.actor, 'FADE CLOAK', `<b>${token.name}</b> deactivates the cloak and returns to realspace.`, 'ghost');
                        }
                        await a.addActorFlags(token.actor, { [FADE]: true });
                        await phaseIn(a, token);
                        await card(token.actor, 'FADE CLOAK', `<b>${token.name}</b> slips out of phase: <b>intangible</b>. It can move through obstructions (not end its turn in them) and can't interact or be interacted with, including dealing or taking damage. Roll 1d6 at the start of each turn: 3 or less returns it to realspace until its next turn.`, 'ghost');
                    }
                }),
                {
                    comments: 'FADE Cloak: roll 1d6 at the start of your turn',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'mcFadeCloak');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const roll = await new Roll('1d6').evaluate();
                        await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: reactorToken.actor }), flavor: 'FADE Cloak' });
                        if (roll.total <= 3) {
                            await phaseOut(a, reactorToken);
                            return card(reactorToken.actor, 'FADE CLOAK', `${roll.total}: <b>${reactorToken.name}</b> is back in realspace until the start of its next turn.`, 'ghost');
                        }
                        await phaseIn(a, reactorToken);
                        await card(reactorToken.actor, 'FADE CLOAK', `${roll.total}: <b>${reactorToken.name}</b> stays intangible.`, 'ghost');
                    }
                },
                {
                    comments: 'FADE Cloak: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'mcFadeCloak');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [FADE]: true });
                        await phaseOut(a, reactorToken);
                    }
                }
            ]
        },

        'mw_variable_sword': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Variable Sword: +1d6 on a crit',
                crit: true,
                run: ({ a, token, hits }) => a.executeDamageRoll(token, hits, '1d6', 'Kinetic', 'Variable Sword (crit)')
            })]
        }
    });
}
