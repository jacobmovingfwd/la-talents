// SSC Metalmark license automations. [beta]
// Frame: traits and core
//  Flash Cloak: Invisible while moving; you reappear when the move ends (unless something else made you Invisible).
//  Carapace Adaptation: +2 difficulty instead of +1 for ranged attackers when you're in soft cover is a table ruling
//    (add the extra difficulty in the attack HUD).
//  Tactical Cloak (core): Invisible for the rest of the scene.
// Gear: LL1-3
//  Flash Charges (LL1): the Flash Grenade's Blast 3 zone is a table ruling (a card describes it). A Flash Mine sets
//    off when a character ends a move adjacent to or on it: everyone in Burst 1 makes an Agility save or can only see
//    adjacent spaces until the end of their next turn.
//  Reactive Weave (LL1): Bracing makes you Invisible until the end of your next turn and offers a free move of up to
//    your Speed. (Moved from systems/.)
//  Rail Rifle (LL2), Shock Knife (LL2): Lancer tags.
//  Active Camouflage (LL3): Invisible until you take damage or the end of your next turn. (Moved from systems/.)
//  Shock Wreath (LL3, mod): 1/round on a hit with the modded weapon you're offered to deal 1d6 burn; a target already
//    burning can also only see adjacent spaces until the end of its next turn.

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { useFrame, saveOrStatus } from '../helpers/reactions.js';

const FRAME = 'mf_metalmark';
const LABEL = 'License: Metalmark';
const CAMO_NOTE = 'Active Camouflage';
const FLASHING = 'mmFlashCloak';
const CLOAKED = 'mmTacticalCloak';
const MINES = 'mmFlashMines';
const BLIND = { name: 'Blinded (sees adjacent spaces only)', icon: 'icons/svg/blind.svg', isCustom: true, description: 'Can only draw line of sight to adjacent spaces.' };

export function registerMetalmark(api) {
    api.registerDefaultItemReactions({
        'ms_reactive_weave': {
            category: 'License: Metalmark',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Reactive Weave: Bracing makes you Invisible until the end of your next turn and moves you up to your Speed',
                triggers: ['onActivation'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return String(data.actionName ?? '').toLowerCase() === 'brace';
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['invisible'], duration: a.untilEndOfTurn(reactorToken) });
                    await card(reactorToken.actor, 'REACTIVE WEAVE', `<b>${reactorToken.name}</b> braces and goes <b>Invisible</b> until the end of their next turn.`, 'user-secret');
                    const speed = Number(reactorToken.actor?.system?.speed) || 4;
                    const { confirmed } = await a.askCard({
                        title: 'REACTIVE WEAVE',
                        description: `Move up to <b>${speed}</b> spaces now?`,
                        yesText: 'Move', noText: 'Stay', owner: reactorToken, originToken: reactorToken
                    });
                    if (!confirmed) return;
                    await a.moveToken(reactorToken, { free: true, range: speed, title: 'REACTIVE WEAVE', description: `Move up to ${speed} spaces.` });
                }
            }]
        },

        'ms_active_camouflage': {
            category: 'License: Metalmark',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Active Camouflage: Invisible until you take damage or the end of your next turn',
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
                    await a.applyEffectsToTokens({
                        tokens: [reactorToken], effectNames: ['invisible'], note: CAMO_NOTE, duration: a.untilEndOfTurn(reactorToken)
                    }, {
                        stack: 1, consumption: { trigger: 'onDamage', originId: reactorToken.id, role: 'target' }
                    });
                    await card(reactorToken.actor, 'ACTIVE CAMOUFLAGE', `<b>${reactorToken.name}</b> is <b>Invisible</b> until they take damage or the end of their next turn.`, 'user-secret');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Flash Cloak: Invisible while moving',
                    triggers: ['onPreMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return !reactorToken.actor?.statuses?.has?.('invisible');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [FLASHING]: true });
                        await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Flash Cloak', notify: false });
                    }
                },
                {
                    comments: 'Flash Cloak: reappear when stationary',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'mmFlashCloak');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [FLASHING]: true });
                        if (a.getActorFlags(reactorToken.actor, CLOAKED)) return;
                        await a.removeEffectsByNameFromTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Flash Cloak' });
                    }
                },
                useFrame({
                    comments: 'Tactical Cloak: Invisible for the rest of the scene',
                    action: /tactical cloak/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [CLOAKED]: true });
                        await a.applyEffectsToTokens({ tokens: [token], effectNames: ['invisible'], note: 'Tactical Cloak', duration: { label: 'encounter' } });
                        await card(token.actor, 'TACTICAL CLOAK', `<b>${token.name}</b> vanishes: <b>Invisible</b> for the rest of the scene.`, 'user-secret');
                    }
                }),
                {
                    comments: 'Tactical Cloak: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'mmTacticalCloak');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [CLOAKED]: true });
                    }
                }
            ]
        },

        'ms_flash_charges': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Flash Charges: remember mines; describe a grenade\'s zone',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.item?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const docs = (data.deployedTokens ?? []).map(d => d?.document ?? d);
                        const mines = docs.filter(d => /mine/i.test(String(d?.name ?? ''))).map(d => d.id);
                        if (mines.length) {
                            const live = (a.getActorFlags(reactorToken.actor, MINES) ?? []).filter(id => canvas.tokens.get(id));
                            return a.addActorFlags(reactorToken.actor, { [MINES]: [...live, ...mines] });
                        }
                        await card(reactorToken.actor, 'FLASH GRENADE', 'Until the end of your next turn, a <b>Blast 3</b> zone of blinding light: characters other than you at least partly inside can\'t draw line of sight out of it.', 'sun');
                    }
                },
                {
                    comments: 'Flash Mine: Burst 1, Agility save or sight limited to adjacent spaces',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const ids = a.getActorFlags(reactorToken.actor, 'mmFlashMines') ?? [];
                        const mover = data.triggeringToken;
                        if (!ids.length || !mover?.actor || mover.actor.type === 'deployable') return false;
                        return ids.some(id => { const m = canvas.tokens.get(id); return m && a.getTokenDistance(m, mover) <= 1; });
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const ids = a.getActorFlags(reactorToken.actor, MINES) ?? [];
                        const mine = ids.map(id => canvas.tokens.get(id)).find(m => m && a.getTokenDistance(m, data.triggeringToken) <= 1);
                        if (!mine) return;
                        await a.addActorFlags(reactorToken.actor, { [MINES]: ids.filter(id => id !== mine.id) });
                        const caught = charactersNear(a, mine, 1);
                        await card(reactorToken.actor, 'FLASH MINE', `The mine detonates: ${caught.map(t => `<b>${t.name}</b>`).join(', ') || 'no one'} in Burst 1.`, 'sun');
                        await saveOrStatus(a, reactorToken, caught, { stat: 'AGI', statuses: [BLIND], title: 'Flash Mine' });
                        await a.removeDeployableToken(mine);
                    }
                }
            ]
        },

        'wm_shock_wreath': {
            category: LABEL,
            itemType: 'weapon_mod',
            reactions: [{
                comments: 'Shock Wreath: 1/round, 1d6 burn on a hit; already burning targets see only adjacent spaces',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (!data.weapon || item.system?.destroyed) return false;
                    const mounts = reactorToken.actor?.system?.loadout?.weapon_mounts ?? [];
                    return mounts.some(m => (m.slots ?? []).some(s => (s.weapon?.value?.id ?? s.weapon?.id) === data.weapon.id
                        && (s.mod?.value?.id ?? s.mod?.id) === item.id));
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const hits = (data.targets ?? []).map(h => h?.target ?? h).filter(t => t?.actor);
                    if (!hits.length || !a.checkGate(reactorToken, 'mm_shock_wreath')) return;
                    a.afterFlow(data, async () => {
                        const t = hits[0];
                        const { confirmed } = await a.askCard({
                            title: 'SHOCK WREATH', description: `Hit <b>${t.name}</b>. Activate the wreath (quick action, 1/round) for <b>1d6 burn</b>?`,
                            yesText: 'Shock', noText: 'Not now', owner: reactorToken, originToken: reactorToken, relatedToken: t, item
                        });
                        if (!confirmed || !(await a.consumeOncePerRound(reactorToken, 'mm_shock_wreath'))) return;
                        const burning = (Number(t.actor.system?.burn) || 0) > 0;
                        await a.executeDamageRoll(reactorToken, [t], '1d6', 'Burn', 'Shock Wreath');
                        if (burning) {
                            await a.applyEffectsToTokens({ tokens: [t], effectNames: [BLIND], note: 'Shock Wreath', duration: a.untilEndOfTurn(t) });
                            await card(reactorToken.actor, 'SHOCK WREATH', `<b>${t.name}</b> was already burning: it can only see adjacent spaces until the end of its next turn.`, 'bolt');
                        }
                    });
                }
            }]
        }
    });
}
