// SSC Dusk Wing license automations. [beta]
// Frame: traits and core
//  Harlequin Cloak: Invisible from the start of your turn until its end.
//  Maneuverability Jets (hover) and Fragile are left to Lancer and the table.
//  Hall of Mirrors (core): for the rest of the scene, each move you start on your turn leaves a hologram marker
//    (a small template) in the space you left. A hostile that starts its turn in or adjacent to one, or ends a move
//    there, sets it off: Agility save or 1d6 energy (half on a save), and the hologram is gone. Hologram Teleport
//    (quick action) moves you to a hologram and detonates them all (Burst 1 each); no new holograms until your next
//    turn. Moving *through* a hologram mid-move is a table ruling.
// Gear: LL1-3
//  Neurospike (LL1): Shrike Code makes the target take 2 heat whenever it attacks until the end of its next turn;
//    Mirage makes you or an ally Invisible to the target until the end of its next turn.
//  Veil Rifle (LL1): allies caught in the Line get soft cover until the end of their next turn (don't apply damage
//    to them; a card reminds you).
//  Flicker Field Projector (LL2): after a voluntary move you count as Invisible for the next attack against you.
//    (Moved from systems/.)
//  Burst Launcher (LL2): a crit Impairs the target until the end of its next turn.
//  StunCrown (LL3): hostiles within Burst 3 with line of sight to you make an Agility save or are Jammed and a
//    Systems save or are Impaired, until the end of their next turn. Targets in cover from you are a table ruling.
//  OASIS Wall (LL3): you move in straight lines until the start of your next turn; the light barrier is a table
//    ruling (a card describes it).

import { card } from '../common.js';
import { charactersNear } from '../helpers/actors.js';
import { useFrame, useSystem, weaponHit, saveOrStatus, statusNextTurn } from '../helpers/reactions.js';

const FRAME = 'mf_dusk_wing';
const LABEL = 'License: Dusk Wing';
const HALL = 'dwHallOfMirrors';
const HOLOS = 'dwHolograms';         // [{ id: templateId, x, y }]
const NO_HOLO = 'dwNoNewHolograms';
const SHRIKE = 'Shrike Code';

// Grid distance (spaces) from a token to a point (template centre).
function spacesTo(token, x, y) {
    const gs = canvas.grid.size;
    const d = token.document;
    const cx = Math.max(d.x, Math.min(x, d.x + (d.width ?? 1) * gs));
    const cy = Math.max(d.y, Math.min(y, d.y + (d.height ?? 1) * gs));
    return Math.floor(Math.max(Math.abs(cx - x), Math.abs(cy - y)) / gs + 0.5);
}

async function addHologram(a, token, pos) {
    const gs = canvas.grid.size;
    const w = (token.document.width ?? 1) * gs, h = (token.document.height ?? 1) * gs;
    const x = pos.x + w / 2, y = pos.y + h / 2;
    const [tpl] = await canvas.scene.createEmbeddedDocuments('MeasuredTemplate', [{
        t: 'circle', x, y, distance: canvas.scene.grid.distance * 0.5, fillColor: '#88ccff', borderColor: '#88ccff',
        flags: { 'la-talents': { hologram: token.id } }
    }]);
    const list = [...(a.getActorFlags(token.actor, HOLOS) ?? []), { id: tpl?.id, x, y }];
    await a.addActorFlags(token.actor, { [HOLOS]: list });
}

async function detonate(a, owner, holos, title) {
    const caught = new Map();
    for (const h of holos) {
        for (const t of canvas.tokens.placeables) {
            if (!t.actor || t.actor.type === 'deployable' || t.document.hidden || !a.isHostile(owner, t)) continue;
            if (spacesTo(t, h.x, h.y) <= 1) caught.set(t.id, t);
        }
    }
    const ids = holos.map(h => h.id).filter(id => canvas.scene.templates.get(id));
    if (ids.length) await canvas.scene.deleteEmbeddedDocuments('MeasuredTemplate', ids);
    const left = (a.getActorFlags(owner.actor, HOLOS) ?? []).filter(h => !holos.some(x => x.id === h.id));
    await a.addActorFlags(owner.actor, { [HOLOS]: left });
    if (!caught.size) return card(owner.actor, title, 'The hologram bursts harmlessly.', 'clone');
    await a.executeSaveVsEffect([...caught.values()], { stat: 'AGI', title, origin: owner, halfDamageOnSave: { value: '1d6', type: 'Energy', title } });
}

async function endHall(a, token) {
    const holos = a.getActorFlags(token.actor, HOLOS) ?? [];
    const ids = holos.map(h => h.id).filter(id => canvas.scene.templates.get(id));
    if (ids.length) await canvas.scene.deleteEmbeddedDocuments('MeasuredTemplate', ids);
    await a.removeActorFlags(token.actor, { [HALL]: true, [HOLOS]: true, [NO_HOLO]: true });
}

export function registerDuskWing(api) {
    api.registerDefaultItemReactions({
        'ms_flicker_field_projector': {
            category: 'License: Dusk Wing',
            itemType: 'mech_system',
            reactions: [{
                comments: 'Flicker Field Projector: after you move voluntarily you count as Invisible the next time you are attacked',
                triggers: ['onMove'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
                    if (!inst || item.system?.destroyed || item.system?.disabled) return false;
                    const mi = data.moveInfo ?? {};
                    return !mi.isInvoluntary && !mi.isTeleport && (data.distanceMoved ?? 0) > 0;
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    // One instance at a time: skip if the field's Invisible is already up.
                    if (a.findEffectOnToken(reactorToken, (e) => e.flags?.['lancer-automations']?.flickerField)) return;
                    await a.applyEffectsToTokens({
                        tokens: [reactorToken], effectNames: ['invisible'], note: 'Flicker Field Projector', notify: false
                    }, {
                        stack: 1, flickerField: true,
                        consumption: { trigger: ['onHit', 'onMiss'], originId: reactorToken.id, role: 'target' }
                    });
                    await card(reactorToken.actor, 'FLICKER FIELD PROJECTOR', `<b>${reactorToken.name}</b> leaves dazzling afterimages: <b>Invisible</b> the next time they are attacked.`, 'eye-slash');
                }
            }]
        },

        [FRAME]: {
            category: LABEL,
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Harlequin Cloak: Invisible during your turn; Hall of Mirrors lets you make holograms again',
                    triggers: ['onTurnStart'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [NO_HOLO]: true });
                        await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Harlequin Cloak', notify: false });
                    }
                },
                {
                    comments: 'Harlequin Cloak: reappear at the end of your turn',
                    triggers: ['onTurnEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeEffectsByNameFromTokens({ tokens: [reactorToken], effectNames: ['invisible'], note: 'Harlequin Cloak' });
                    }
                },
                useFrame({
                    comments: 'Hall of Mirrors: holograms for the rest of the scene',
                    action: /hall of mirrors/i,
                    core: true,
                    run: async ({ a, token }) => {
                        await a.addActorFlags(token.actor, { [HALL]: true });
                        await card(token.actor, 'HALL OF MIRRORS', `For the rest of the scene, each move <b>${token.name}</b> starts on its turn leaves a hologram behind. Hostiles that start a turn in or next to one, or end a move there, make an Agility save or take 1d6 energy (half on a save). <b>Hologram Teleport</b> (quick action) is available.`, 'clone');
                    }
                }),
                useFrame({
                    comments: 'Hologram Teleport: jump to a hologram and detonate them all',
                    action: /hologram teleport/i,
                    run: async ({ a, token }) => {
                        const holos = (a.getActorFlags(token.actor, HOLOS) ?? []).filter(h => canvas.scene.templates.get(h.id));
                        if (!holos.length) return ui.notifications.warn('No holograms to teleport to.');
                        let dest = holos[0];
                        if (holos.length > 1) {
                            const pick = await a.startChoiceCard({
                                title: 'HOLOGRAM TELEPORT', description: 'Teleport to which hologram? (Highlighted on the map as blue circles.)',
                                originToken: token, userIdControl: a.getTokenOwnerUserId(token),
                                choices: holos.map((h, i) => ({ text: `Hologram ${i + 1} (${Math.round(spacesTo(token, h.x, h.y))} spaces away)`, icon: 'fas fa-clone', callback: async () => {} }))
                            });
                            dest = holos[pick?.choiceIdx] ?? dest;
                        }
                        const gs = canvas.grid.size;
                        await token.document.update({ x: dest.x - (token.document.width ?? 1) * gs / 2, y: dest.y - (token.document.height ?? 1) * gs / 2 }, { teleport: true, animate: false });
                        await a.addActorFlags(token.actor, { [NO_HOLO]: true });
                        await detonate(a, token, holos, 'Hologram Teleport');
                    }
                }),
                {
                    comments: 'Hall of Mirrors: leave a hologram where each move started',
                    triggers: ['onMove'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (!a.getActorFlags(reactorToken.actor, 'dwHallOfMirrors') || a.getActorFlags(reactorToken.actor, 'dwNoNewHolograms')) return false;
                        return game.combat?.combatant?.tokenId === reactorToken.id && !!data.startPos;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await addHologram(a, reactorToken, data.startPos);
                    }
                },
                {
                    comments: 'Hall of Mirrors: hostiles starting a turn or ending a move at a hologram set it off',
                    triggers: ['onTurnStart', 'onMove'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const holos = a.getActorFlags(reactorToken.actor, 'dwHolograms') ?? [];
                        const t = data.triggeringToken;
                        return holos.length > 0 && !!t?.actor && t.actor.type !== 'deployable' && a.isHostile(reactorToken, t);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const t = data.triggeringToken;
                        const near = (a.getActorFlags(reactorToken.actor, HOLOS) ?? []).filter(h => spacesTo(t, h.x, h.y) <= 1);
                        for (const h of near) await detonate(a, reactorToken, [h], 'Hall of Mirrors');
                    }
                },
                {
                    comments: 'Hall of Mirrors: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'dwHallOfMirrors');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await endHall(a, reactorToken);
                    }
                }
            ]
        },

        'ms_neurospike': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Neurospike: Shrike Code and Mirage invades',
                    triggers: ['onInvadeHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.techItem?.id === item.id && /shrike|mirage/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const targets = (data.targets ?? []).map(h => h.target).filter(t => t?.actor);
                        if (/shrike/i.test(String(data.actionName))) {
                            for (const t of targets) {
                                await a.applyEffectsToTokens({ tokens: [t], effectNames: [{ name: SHRIKE, icon: 'icons/svg/lightning.svg', isCustom: true, description: 'Takes 2 heat whenever it attacks.' }], note: 'Neurospike', duration: a.untilEndOfTurn(t) });
                                await card(reactorToken.actor, 'SHRIKE CODE', `<b>${t.name}</b> takes <b>2 heat</b> whenever it attacks, until the end of its next turn.`, 'bolt');
                            }
                            return;
                        }
                        const picked = await a.chooseToken(reactorToken, { title: 'MIRAGE', description: 'Who does the target see as Invisible? You or an ally.', range: 'sensors', count: 1, includeSelf: true, disposition: 'friendly' });
                        const ally = picked?.[0] ?? reactorToken;
                        for (const t of targets) {
                            await a.addGlobalBonus(ally.actor, {
                                id: `dw-mirage:${t.id}`, name: `Mirage (Invisible to ${t.name})`, type: 'target_modifier', subtype: 'invisible',
                                applyToTargetter: true, applyTo: [t.id]
                            }, { duration: 'end', durationTurns: 1, origin: t, refresh: true });
                            await card(reactorToken.actor, 'MIRAGE', `<b>${t.name}</b> treats <b>${ally.name}</b> as Invisible until the end of its next turn.`, 'eye-slash');
                        }
                    }
                },
                {
                    comments: 'Shrike Code: 2 heat whenever the coded character attacks',
                    triggers: ['onAttack', 'onTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!data.triggeringToken?.actor?.effects?.some(e => e.name === 'Shrike Code' && !e.disabled);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.executeDamageRoll(reactorToken, [data.triggeringToken], 2, 'Heat', 'Shrike Code');
                    }
                }
            ]
        },

        'mw_veil_rifle': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Veil Rifle: allies in the Line get soft cover instead of being attacked',
                triggers: ['onAttack'],
                triggerSelf: true, triggerOther: false,
                outOfCombat: true, autoActivate: true, awaitActivationCompletion: false,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    return data.weapon?.id === item.id && (data.targets ?? []).some(t => t?.id !== reactorToken.id && a.isFriendly(reactorToken, t));
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const allies = (data.targets ?? []).filter(t => t?.actor && t.id !== reactorToken.id && a.isFriendly(reactorToken, t));
                    for (const t of allies) {
                        await a.addGlobalBonus(t.actor, { id: 'dw-veil-cover', name: 'Veil Rifle (soft cover)', type: 'target_modifier', subtype: 'soft_cover', rollTypes: ['attack'], applyToTargetter: true }, { duration: 'end', durationTurns: 1, origin: t, refresh: true });
                    }
                    await card(reactorToken.actor, 'VEIL RIFLE', `${allies.map(t => `<b>${t.name}</b>`).join(', ')} ${allies.length > 1 ? 'are' : 'is'} shrouded instead of hit: soft cover until the end of their next turn. Don't apply damage to them.`, 'eye-slash');
                }
            }]
        },

        'mw_burst_launcher': {
            category: LABEL,
            itemType: 'mech_weapon',
            reactions: [weaponHit({
                comments: 'Burst Launcher: a crit Impairs the target',
                crit: true,
                run: ({ a, hits }) => statusNextTurn(a, hits, ['impaired'], 'Burst Launcher')
            })]
        },

        'ms_stuncrown': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'StunCrown: Burst 3, Agility save or Jammed, Systems save or Impaired',
                run: async ({ a, token }) => {
                    const hit = charactersNear(a, token, 3).filter(t => a.isHostile(token, t) && a.hasLineOfSight(t, token));
                    if (!hit.length) return card(token.actor, 'STUNCROWN', 'The flash catches no hostiles.', 'sun');
                    await card(token.actor, 'STUNCROWN', `Flash! ${hit.map(t => `<b>${t.name}</b>`).join(', ')}: Agility save or Jammed, then Systems save or Impaired (until the end of their next turn). Anyone in cover from ${token.name} is unaffected: skip their saves.`, 'sun');
                    await saveOrStatus(a, token, hit, { stat: 'AGI', statuses: ['jammed'], title: 'StunCrown (Jammed)' });
                    await saveOrStatus(a, token, hit, { stat: 'SYS', statuses: ['impaired'], title: 'StunCrown (Impaired)' });
                }
            })]
        },

        'ms_oasis_wall': {
            category: LABEL,
            itemType: 'mech_system',
            reactions: [useSystem({
                comments: 'OASIS Wall: straight-line movement until your next turn, light barrier left as a table ruling',
                run: async ({ a, token }) => {
                    await a.addGlobalBonus(token.actor, { id: 'dw-oasis-straight', name: 'OASIS Wall (straight lines)', type: 'movement', subtype: 'straight_line' }, { duration: 'start', durationTurns: 1, origin: token, refresh: true });
                    await card(token.actor, 'OASIS WALL', `Until the start of its next turn <b>${token.name}</b> moves only in straight lines, leaving a light barrier in each space it moves through (lasts the scene, or until OASIS Wall is used again). Adjacent characters get hard cover and Resistance to energy from it. It isn't an obstruction and is immune to damage; characters can pass through but not end a turn inside, and forced movement stops at it.`, 'border-all');
                }
            })]
        }
    });
}
