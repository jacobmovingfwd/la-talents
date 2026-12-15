// IPS-N Drake license automations. [beta]
// Frame: traits and core
//  Heavy Frame: pushes, pulls and knockbacks from a smaller character are cancelled. (Prone from a smaller character
//    is a table ruling: the status doesn't say who caused it.)
//  Blast Plating: Resistance to damage, burn and heat from Blast, Burst, Line and Cone attacks.
//  Guardian: adjacent allies using the Drake as hard cover is a table ruling (pick it in the attack HUD).
//  Slow is applied by the Lancer system.
//  Fortress Protocol (core): you're Immobilized, have hard cover, are immune to Prone and cancel any forced movement,
//    until you use it again or the scene ends. A card reminds you to draw the two cover sections, that Bracing lets
//    you take a full action next turn, and that characters in your cover gain the same protections (table rulings).
// Gear: LL1-3
//  Argonaut Shield (LL1): an adjacent ally gains Resistance to all damage until they break adjacency. When they take
//    damage you're offered half of it (before Armor and Resistance), by type.
//  Assault Cannon (LL1), Leviathan Heavy Assault Cannon (LL3): switching to the Spin-Up profile makes you Slowed;
//    switching back to Standard clears it. The profiles carry their own damage and Reliable.
//  Aegis Shield Generator (LL2): three d6 of power. When a character within Burst 1 of the generator loses HP, you're
//    offered a die to reduce the damage by the roll; the generator powers down after the third.
//  Concussion Missiles (LL2): on a hit, Hull save or Impaired until the end of the target's next turn. Knockback is
//    a Lancer tag.
//  Portable Bunker (LL3): cover and Resistance inside the bunker are table rulings; the Lancer system places it.

import { card } from '../common.js';
import { syncFrameBonuses } from '../helpers/bonuses.js';
import { useFrame, useSystem, useWeapon, weaponHit, saveOrStatus } from '../helpers/reactions.js';
import { slowEffect, clearEffect } from '../helpers/toggles.js';

const FRAME = 'mf_drake';
const LABEL = 'License: Drake';
const FORTRESS = 'drakeFortress';
const FORT_COVER = 'drake-fortress-cover';
const FORT_PRONE = 'drake-fortress-prone';
const ARGONAUT = 'drakeArgonautTarget';
const argonautId = (drake) => `drake-argonaut:${drake.id}`;
const AEGIS = 'drakeAegis';
const SPIN = 'drakeSpinning';

const TABLE = [{
    frame: FRAME,
    bonuses: [{ id: 'drake-blast-plating', name: 'Blast Plating', type: 'resistance', damageTypes: ['AoE'] }]
}];

export async function syncDrakeMech(api, mech) {
    return syncFrameBonuses(api, mech, TABLE);
}

async function fortressOff(a, token, why) {
    await a.removeActorFlags(token.actor, { [FORTRESS]: true });
    await a.removeGlobalBonus(token.actor, (b) => b?.id === FORT_COVER || b?.id === FORT_PRONE);
    await a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Fortress Protocol' });
    await card(token.actor, 'FORTRESS PROTOCOL', `<b>${token.name}</b> folds up its stabilizers (${why}). Remove the cover sections.`, 'chess-rook');
}

// Spin-Up profiles: switching profile from the token HUD reports the profile name as the action.
const spinUp = (lidLabel) => useWeapon({
    comments: `${lidLabel}: Spin-Up makes you Slowed, Standard clears it`,
    action: /spin|standard/i,
    run: async ({ a, token, item, action }) => {
        const spinning = /spin/i.test(action);
        const was = a.getActorFlags(token.actor, SPIN) === item.id;
        if (spinning && !was) {
            await a.addActorFlags(token.actor, { [SPIN]: item.id });
            await slowEffect(a, token, item.name);
            await card(token.actor, item.name.toUpperCase(), `<b>${token.name}</b> spins up the barrels: <b>Slowed</b> until it switches back to Standard (a protocol).`, 'sync');
        } else if (!spinning && was) {
            await a.removeActorFlags(token.actor, { [SPIN]: true });
            await clearEffect(a, token, item.name);
            await card(token.actor, item.name.toUpperCase(), `<b>${token.name}</b> spins down: no longer Slowed.`, 'sync');
        }
    }
});

export function registerDrake(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                useFrame({
                    comments: 'Fortress Protocol: toggle on or off',
                    core: true,
                    run: async ({ a, token }) => {
                        if (a.getActorFlags(token.actor, FORTRESS)) return fortressOff(a, token, 'deactivated');
                        await a.addActorFlags(token.actor, { [FORTRESS]: true });
                        await a.applyEffectsToTokens({ tokens: [token], effectNames: ['immobilized'], note: 'Fortress Protocol', duration: { label: 'encounter' } });
                        await a.addGlobalBonus(token.actor, { id: FORT_COVER, name: 'Fortress Protocol (hard cover)', type: 'target_modifier', subtype: 'hard_cover', rollTypes: ['attack'], applyToTargetter: true }, { duration: 'encounter', origin: token });
                        await a.addGlobalBonus(token.actor, { id: FORT_PRONE, name: 'Fortress Protocol (immune to Prone)', type: 'immunity', subtype: 'effect', effects: ['Prone'] }, { duration: 'encounter', origin: token });
                        await card(token.actor, 'FORTRESS PROTOCOL', `<b>${token.name}</b> digs in: <b>Immobilized</b>, hard cover everywhere, immune to Prone and forced movement for the rest of the scene. Draw two cover sections (Line 2, Size 1, immune to all damage). When you Brace you can take a full action next turn. Characters taking hard cover from you or the sections gain the same immunities and Blast Plating.`, 'chess-rook');
                    }
                }),
                {
                    comments: 'Heavy Frame / Fortress Protocol: cancel forced movement',
                    triggers: ['onPreInvoluntaryMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        if (data.triggeringToken?.id !== reactorToken.id) return false;
                        if (a.getActorFlags(reactorToken.actor, 'drakeFortress')) return true;
                        const src = data.sourceToken;
                        return !!src && src.id !== reactorToken.id && (Number(src.actor?.system?.size) || 1) < (Number(reactorToken.actor?.system?.size) || 1);
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const why = a.getActorFlags(reactorToken.actor, FORTRESS) ? 'Fortress Protocol' : 'Heavy Frame';
                        const cancel = data.cancelTriggeredMove ?? data.cancel;
                        cancel?.(`${why}: ${reactorToken.name} can't be moved${why === 'Heavy Frame' ? ' by a smaller character' : ''}.`);
                    }
                },
                {
                    comments: 'Fortress Protocol: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'drakeFortress');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await fortressOff(a, reactorToken, 'the scene ended');
                    }
                }
            ]
        },

        'ms_argonaut_shield': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                useSystem({
                    comments: 'Argonaut Shield: an adjacent ally gains Resistance to all damage',
                    run: async ({ a, token }) => {
                        const picked = await a.chooseToken(token, { title: 'ARGONAUT SHIELD', description: 'Choose an adjacent character to shield.', range: 1, count: 1, includeSelf: false, disposition: 'friendly' });
                        const t = picked?.[0];
                        if (!t) return;
                        const old = canvas.tokens.get(a.getActorFlags(token.actor, ARGONAUT));
                        if (old?.actor) await a.removeGlobalBonus(old.actor, (b) => b?.id === argonautId(token));
                        await a.addGlobalBonus(t.actor, { id: argonautId(token), name: `Argonaut Shield (${token.name})`, type: 'resistance', damageTypes: ['all'] }, { duration: 'indefinite', origin: token });
                        await a.addActorFlags(token.actor, { [ARGONAUT]: t.id });
                        await card(token.actor, 'ARGONAUT SHIELD', `<b>${token.name}</b> covers <b>${t.name}</b>: Resistance to all damage while adjacent. ${token.name} takes half the damage ${t.name} would take.`, 'shield-alt');
                    }
                }),
                {
                    comments: 'Argonaut Shield: ends when the shielded ally breaks adjacency',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'drakeArgonautTarget');
                        if (!id) return false;
                        const mover = data.triggeringToken?.id;
                        return mover === id || mover === reactorToken.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = canvas.tokens.get(a.getActorFlags(reactorToken.actor, ARGONAUT));
                        if (t && a.getTokenDistance(reactorToken, t) <= 1) return;
                        if (t?.actor) await a.removeGlobalBonus(t.actor, (b) => b?.id === argonautId(reactorToken));
                        await a.removeActorFlags(reactorToken.actor, { [ARGONAUT]: true });
                        await card(reactorToken.actor, 'ARGONAUT SHIELD', `${t?.name ?? 'The shielded ally'} broke adjacency: the shield drops.`, 'shield-alt');
                    }
                },
                {
                    comments: 'Argonaut Shield: you take half the damage the shielded ally would take',
                    triggers: ['onDamage'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const id = a.getActorFlags(reactorToken.actor, 'drakeArgonautTarget');
                        return !!id && data.target?.id === id && (data.damages ?? []).some(d => d > 0);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const byType = {};
                        (data.damages ?? []).forEach((d, i) => { const ty = data.types?.[i] ?? 'Kinetic'; byType[ty] = (byType[ty] ?? 0) + (Number(d) || 0); });
                        const rows = Object.entries(byType).map(([ty, v]) => [ty, Math.ceil(v / 2)]).filter(([, v]) => v > 0);
                        if (!rows.length) return;
                        a.afterFlow(data, async () => {
                            await card(reactorToken.actor, 'ARGONAUT SHIELD', `<b>${reactorToken.name}</b> takes half of the hit on <b>${data.target.name}</b>: ${rows.map(([ty, v]) => `${v} ${ty}`).join(', ')}.`, 'shield-alt');
                            for (const [ty, v] of rows) await a.executeDamageRoll(reactorToken, [reactorToken], v, ty, 'Argonaut Shield');
                        });
                    }
                }
            ]
        },

        'mw_assault_cannon': { category: LABEL, itemType: 'mech_weapon', reactions: [spinUp('Assault Cannon')] },
        'mw_leviathan_heavy_assault_cannon': { category: LABEL, itemType: 'mech_weapon', reactions: [spinUp('Leviathan')] },

        'mw_concussion_missiles': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Concussion Missiles: Hull save or Impaired',
                run: ({ a, token, hits }) => saveOrStatus(a, token, hits, { stat: 'HULL', statuses: ['impaired'], title: 'Concussion Missiles' })
            })]
        },

        'ms_aegis_shield_generator': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Aegis Shield Generator: three dice of power when deployed',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.item?.id === item.id && (data.deployedTokens ?? []).length > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const doc = (data.deployedTokens ?? []).map(d => d?.document ?? d)[0];
                        await a.addActorFlags(reactorToken.actor, { [AEGIS]: { id: doc.id, dice: 3 } });
                        await card(reactorToken.actor, 'AEGIS SHIELD GENERATOR', 'The generator projects a Burst 1 shield with <b>3 dice</b> of power. When a character inside takes damage, you\'ll be offered a die to reduce it.', 'shield-virus');
                    }
                },
                {
                    comments: 'Aegis Shield Generator: reduce damage to a character in the shield by 1d6',
                    triggers: ['onPreHpChange'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const aegis = a.getActorFlags(reactorToken.actor, 'drakeAegis');
                        if (!aegis?.dice || !(data.delta < 0)) return false;
                        const gen = canvas.tokens.get(aegis.id);
                        return !!gen && !!data.triggeringToken && a.getTokenDistance(gen, data.triggeringToken) <= 1;
                    },
                    activationCode: function (triggerType, data, reactorToken, item, name, a) {
                        const aegis = a.getActorFlags(reactorToken.actor, AEGIS);
                        const roll = 1 + Math.floor(Math.random() * 6);
                        const t = data.triggeringToken;
                        const newHP = Math.min(data.previousHP, data.newHP + roll);
                        const preConfirm = async () => (await a.askCard({
                            title: 'AEGIS SHIELD',
                            description: `<b>${t.name}</b> is about to lose ${-data.delta} HP inside the shield. Spend a die (${aegis.dice} left) to reduce it?`,
                            yesText: 'Roll a die', noText: 'Save it', owner: reactorToken, originToken: reactorToken, relatedToken: t, item
                        })).confirmed;
                        const postChoice = async (chose) => {
                            if (!chose) return;
                            const left = Math.max(0, aegis.dice - 1);
                            await a.addActorFlags(reactorToken.actor, { [AEGIS]: { id: aegis.id, dice: left } });
                            await card(reactorToken.actor, 'AEGIS SHIELD', `Shield die: <b>${roll}</b>. ${t.name}'s damage is reduced by ${roll}. ${left ? `${left} dice left.` : 'The generator loses power.'}`, 'shield-virus');
                        };
                        data.modifyHpChange?.(newHP, `Aegis Shield reduces the damage by ${roll}.`, false, a.getTokenOwnerUserId(reactorToken), preConfirm, postChoice);
                    }
                },
                {
                    comments: 'Aegis Shield Generator: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'drakeAegis');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [AEGIS]: true });
                    }
                }
            ]
        }
    });
}
