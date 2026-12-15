// SSC Black Witch license automations. [beta]
//  Black ICE (frame-integrated tech): moved here from systems/; see the Black ICE section of TODO.md.
//  Magnetic Cannon (LL1): on a hit, every character hit makes a Hull save or is pulled 1d3+1 spaces toward you
//    (as close as possible). One 1d3+1 roll for the whole attack.
//  Ferrous Lash (LL1): choose a character within Range 8 and line of sight. Allies are pulled up to 5 spaces in any
//    direction; hostiles make an Agility save or are pulled 5 spaces in a direction you choose. The pull is forced
//    movement (ignores engagement, no reactions). A hostile that stops against an obstruction or another mech is
//    knocked Prone (one-click prompt after the move).

import { card } from '../common.js';
import { hasSystem } from '../helpers/actors.js';
import { pullToward } from '../helpers/movement.js';

export function registerBlackWitch(api) {
    registerBlackIce(api);
    api.registerDefaultItemReactions({
        'ms_ferrous_lash': {
            category: 'License: Black Witch',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Ferrous Lash: pull an ally 5, or a hostile 5 on a failed Agility save (Prone if it hits something)',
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
                    const picked = await a.chooseToken(reactorToken, { title: 'FERROUS LASH', description: 'Choose a character within Range 8 and line of sight.', range: 8, count: 1, includeSelf: false });
                    const target = picked?.[0];
                    if (!target) return;
                    const hostile = typeof a.isHostile === 'function'
                        ? a.isHostile(reactorToken, target)
                        : target.document.disposition !== reactorToken.document.disposition;
                    const pull = (desc) => a.knockBackToken([target], 5, {
                        triggeringToken: reactorToken, actionName: 'Ferrous Lash', item,
                        title: 'FERROUS LASH: PULL', description: desc
                    });
                    if (!hostile) {
                        await pull(`Pull ${target.name} up to 5 spaces in any direction. Ignores engagement and provokes no reactions.`);
                        await card(reactorToken.actor, 'FERROUS LASH', `<b>${reactorToken.name}</b> lashes <b>${target.name}</b> and pulls them up to <b>5 spaces</b>.`, 'magnet');
                        return;
                    }
                    await a.executeSaveVsEffect([target], {
                        stat: 'AGI', title: 'Ferrous Lash', origin: reactorToken,
                        onFail: async (t) => {
                            await pull(`Pull ${t.name} 5 spaces in a direction you choose. Ignores engagement and provokes no reactions.`);
                            const { confirmed } = await a.askCard({
                                title: 'FERROUS LASH',
                                description: `Did <b>${t.name}</b> stop early against an obstruction or another mech? If so they're knocked <b>Prone</b>.`,
                                yesText: 'Knock Prone', noText: 'No', owner: reactorToken, originToken: reactorToken, relatedToken: t
                            });
                            if (confirmed) await a.applyEffectsToTokens({ tokens: [t], effectNames: ['prone'], note: 'Ferrous Lash' });
                        },
                        onPass: async (t) => {
                            await card(reactorToken.actor, 'FERROUS LASH', `<b>${t.name}</b> resists the lash and stays put.`, 'magnet');
                        }
                    });
                }
            }]
        },

        'mw_magnetic_cannon': {
            category: 'License: Black Witch',
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Magnetic Cannon: Hull save or pulled 1d3+1 toward you',
                triggers: ['onHit'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (item.system?.destroyed || data.weapon?.id !== item.id) return false;
                    return (data.targets ?? []).some(h => h?.target);
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const hit = (data.targets ?? []).map(h => h.target).filter(t => t?.actor && t.id !== reactorToken.id);
                    if (!hit.length) return;
                    a.afterFlow(data, async () => {
                        const roll = await new Roll('1d3+1').evaluate();
                        const n = roll.total;
                        await card(reactorToken.actor, 'MAGNETIC CANNON', `The magnetic field reaches for ${hit.map(t => `<b>${t.name}</b>`).join(', ')}: Hull save or be pulled <b>${n} spaces</b> toward ${reactorToken.name} (1d3+1 = ${n}).`, 'magnet');
                        await a.executeSaveVsEffect(hit, {
                            stat: 'HULL', title: 'Magnetic Cannon', origin: reactorToken,
                            onFail: async (t) => pullToward(a, t, reactorToken, n, {
                                item, actionName: 'Magnetic Cannon', title: 'MAGNETIC CANNON: PULL',
                                description: `Pull ${t.name} ${n} spaces toward ${reactorToken.name}, or as close as possible.`
                            })
                        });
                    });
                }
            }]
        }
    });
}

// Black ICE Module (LL3). The owner's level is a flag on the mech; the GM-side sync below keeps the matching
// "Black ICE +N" bonus on the owner and every adjacent ally.
const BLACK_ICE = 'ms_black_ice_module';
const FLAG_LEVEL = 'blackIceLevel';
const FLAG_HOLDERS = 'blackIceHolders';
const bonusId = (owner) => `sys-black-ice:${owner.id}`;

const level = (api, actor) => {
    const n = Number(api.getActorFlags(actor, FLAG_LEVEL));
    return Number.isFinite(n) && n >= 1 && n <= 3 ? n : 1;
};

// Put the right "Black ICE +N" bonus on the owner and the adjacent allies, and take it off everyone else.
// GM only (it edits other players' actors).
export async function syncBlackWitchMech(api, mech) {
    const owner = mech.getActiveTokens?.()[0];
    if (!owner) return;
    const works = hasSystem(mech, BLACK_ICE);
    const lvl = works ? level(api, mech) : 0;
    const wanted = new Set();
    if (works) {
        wanted.add(owner.id);
        for (const t of api.getTokensInRange(owner, { range: 1, disposition: 'friendly' })) if (t.actor) wanted.add(t.id);
    }
    let holders = {};
    try { holders = JSON.parse(api.getActorFlags(mech, FLAG_HOLDERS) || '{}'); } catch { holders = {}; }
    const id = bonusId(owner);
    let changed = false;

    for (const tok of canvas.tokens.placeables) {
        if (!tok.actor) continue;
        const have = holders[tok.id];
        const want = wanted.has(tok.id) ? lvl : 0;
        if ((have ?? 0) === want) continue;
        if (have) await api.removeGlobalBonus(tok.actor, (b) => b?.id === id);
        if (want) {
            await api.addGlobalBonus(tok.actor, {
                id, name: `Black ICE +${want}`, type: 'difficulty', val: want, rollTypes: ['tech'], applyToTargetter: true
            }, { duration: 'indefinite', origin: owner });
            holders[tok.id] = want;
        } else delete holders[tok.id];
        changed = true;
    }
    // Stored as a JSON string so removed tokens really disappear (flag objects merge on update).
    if (changed) await api.addActorFlags(mech, { [FLAG_HOLDERS]: JSON.stringify(holders) });
}

function registerBlackIce(api) {
    api.registerDefaultItemReactions({
        [BLACK_ICE]: {
            category: 'License: Black Witch',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Black ICE: a tech attack against the owner or an adjacent ally steps the buff up one level (3 rolls over to 1)',
                    triggers: ['onTechAttack'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                        if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                        const attacker = data.triggeringToken;
                        if (!attacker || attacker.id === reactorToken.id) return false;
                        return (data.targets ?? []).some(t => {
                            const tok = t?.target ?? t;
                            if (!tok) return false;
                            if (tok.id === reactorToken.id) return true;
                            return a.getTokenDistance(reactorToken, tok) <= 1 && tok.document.disposition === reactorToken.document.disposition;
                        });
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const run = async () => {
                            const next = level(a, reactorToken.actor) + 1;
                            await a.addActorFlags(reactorToken.actor, { [FLAG_LEVEL]: next > 3 ? 1 : next });
                        };
                        if (!a.afterFlow(data, run)) await run();
                    }
                },
                {
                    comments: 'Black ICE: resets to +1 when the scene (combat) ends',
                    triggers: ['onExitCombat'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !item.system?.destroyed;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [FLAG_LEVEL]: 1 });
                    }
                }
            ]
        }
    });

    // Allies moving in and out of adjacency: the GM refreshes who holds the buff.
    let timer = null;
    Hooks.on('updateToken', (doc, change) => {
        if (!game.user.isActiveGM || !('x' in change || 'y' in change)) return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
            for (const actor of game.actors.filter(x => x.type === 'mech' && hasSystem(x, BLACK_ICE))) {
                try { await syncBlackWitchMech(api, actor); } catch (err) { console.error('la-talents | Black ICE sync failed', err); }
            }
        }, 400);
    });
    console.info('la-talents | Black ICE registered');
}
