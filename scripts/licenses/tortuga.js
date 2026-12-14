// IPS-N Tortuga license automations. [beta]
//  Siege Ram (LL1): a Ram that hits deals 2 kinetic damage. (The 10 AP against objects and terrain is a table ruling.)
//  HyperDense Armor (LL3): toggle. While on, Resistance to damage from attackers beyond Range 3, you deal half damage
//    beyond Range 3, and you're Slowed. Using the system again, or Deactivate, turns it off.
//  Deck-Sweeper Automatic Shotgun (LL1) needs nothing beyond the Lancer system's tag handling.
// Moved here from systems/; bonus ids and the toggle flag are unchanged, so a mech with the armor already on keeps working.
// evaluate() functions are serialized, so each repeats the installed-and-working check.

import { card } from './common.js';

const FLAG = (lid) => `toggle_${lid}`;
const HD_RES = 'sys-hyperdense-resist';
const HD_HALF = 'sys-hyperdense-half';

async function toggle(a, token, lid, on, off) {
    const key = FLAG(lid);
    const active = !!a.getActorFlags(token.actor, key);
    if (active) {
        await off();
        await a.removeActorFlags(token.actor, { [key]: true });
    } else {
        await on();
        await a.addActorFlags(token.actor, { [key]: true });
    }
}

const slowEffect = (a, token, note) => a.applyEffectsToTokens({ tokens: [token], effectNames: ['slow'], note, notify: false });
const clearEffect = (a, token, note) => a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['slow'], note });

export function registerTortuga(api) {
    api.registerDefaultItemReactions({
        'ms_siege_ram': {
            category: 'License: Tortuga',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Siege Ram: a Ram that hits deals 2 kinetic damage',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    return String(data.actionName ?? '').toLowerCase() === 'ram' && (data.targets ?? []).length > 0;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const hit = (data.targets ?? []).map(t => t?.target ?? t).filter(Boolean);
                    const run = async () => {
                        await card(reactorToken.actor, 'SIEGE RAM', `<b>${reactorToken.name}</b>'s Ram connects: <b>2 kinetic</b> damage to ${hit.map(t => t.name).join(', ')}. (10 AP kinetic against objects and terrain is a table ruling.)`, 'hammer');
                        await a.executeDamageRoll(reactorToken, hit, 2, 'Kinetic', 'Siege Ram');
                    };
                    if (!a.afterFlow(data, run)) await run();
                }
            }]
        },

        'ms_hyperdense_armor': {
            category: 'License: Tortuga',
            itemType: 'mech_system',
            reactions: [{
                comments: 'HyperDense Armor: toggle',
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
                    const forceOff = /deactivate/i.test(String(data.actionName ?? ''));
                    const on = !!a.getActorFlags(reactorToken.actor, FLAG('hyperdense'));
                    if (forceOff && !on) return;
                    await toggle(a, reactorToken, 'hyperdense', async () => {
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: HD_RES, name: 'HyperDense Armor (Resistance beyond Range 3)', type: 'resistance', damageTypes: ['all'],
                            applyToCondition: (target, state, reactorTok) => {
                                const api = game.modules.get('lancer-automations')?.api;
                                const d = api?.getTokenDistance(reactorTok, target);
                                return typeof d === 'number' && d > 3;
                            }
                        }, { duration: 'indefinite', origin: reactorToken });
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: HD_HALF, name: 'HyperDense Armor (half damage beyond Range 3)', type: 'target_modifier', subtype: 'half_damage',
                            applyToCondition: (target, state, reactorTok) => {
                                const api = game.modules.get('lancer-automations')?.api;
                                const d = api?.getTokenDistance(reactorTok, target);
                                return typeof d === 'number' && d > 3;
                            }
                        }, { duration: 'indefinite', origin: reactorToken });
                        await slowEffect(a, reactorToken, 'HyperDense Armor');
                        await card(reactorToken.actor, 'HYPERDENSE ARMOR', `<b>${reactorToken.name}</b> hardens: Resistance to attacks from beyond Range 3, half damage dealt beyond Range 3, and <b>Slowed</b>. Deactivate with its action.`, 'shield-alt');
                    }, async () => {
                        await a.removeGlobalBonus(reactorToken.actor, (b) => b?.id === HD_RES || b?.id === HD_HALF);
                        await clearEffect(a, reactorToken, 'HyperDense Armor');
                        await card(reactorToken.actor, 'HYPERDENSE ARMOR', `<b>${reactorToken.name}</b> deactivates the armor.`, 'shield-alt');
                    });
                }
            }]
        }
    });
}
