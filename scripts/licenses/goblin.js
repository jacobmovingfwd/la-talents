// HORUS Goblin license automations. [beta]
//  H0R_OS System Upgrade I (LL1):
//    Puppet System (invade): you move the target its full Speed in a direction you choose. It's involuntary but provokes
//      reactions and engagement as normal. If you don't own the target, its owner (usually the GM) confirms your path.
//    Eject Power Cores (invade): Jammed until the end of its next turn; characters adjacent to it take 2 energy. Once per
//      scene on each character.
//  Metahook (LL2): link with an ally within Sensors and line of sight. Heat and conditions either of you takes are
//    copied to the other while the link holds; it breaks when they leave Sensors or line of sight. Sharing Sensors,
//    line of sight and Systems is a table ruling.
//  H0R_OS System Upgrade II (LL2), False Idol: pick who the idol protects. A hostile with line of sight to the idol
//    that tries to attack or tech-attack them makes a Systems save; on a failure the action is cancelled (not lost) and
//    they're fooled until the end of their next turn. Ideal Image is left to the Lancer system's deployable.
//  Autopod (LL1): Autonomous Assault reaction (1/round) when another character attacks a target within Range 15 of you
//    and consumes Lock On: an automatic hit for 3 kinetic.
//  Reactive Code (frame): when a hostile tech attack hits you, spend your reaction to take one Quick Tech or Invade
//    for free (a one-use free cost, until the end of the turn).
//  Symbiosis (core): attach to a larger, adjacent allied mech. You move with it, get hard cover, and take any heat and
//    conditions it takes. Detach (quick action), Stunned on either of you, or the end of the scene ends it. Acting on
//    your host's turn and lending it your Systems, E-Defense and Tech Attack are table rulings.
//  Liturgicode and Fragile are applied by the Lancer system.

import { card, sensorsOf, statusOn } from './common.js';

const FRAME = 'mf_goblin';
const ECHO = 'gobEcho';
const LINK = 'metahookPartner';
const HOST = 'symbiosisHost';
const EJECT = 'ejectPowerCoresUsed';
const IDOL = 'falseIdol';
const COVER_ID = 'gob-symbiosis-cover';
const FOOLED = 'Fooled by False Idol';

// Mirroring between two tokens. Each copy leaves an "echo" on the reacting actor so the copy's own event is skipped.
async function pushEcho(a, actor, entry) {
    const list = [...(a.getActorFlags(actor, ECHO) ?? []), entry];
    await a.addActorFlags(actor, { [ECHO]: list.slice(-10) });
}
async function consumeEcho(a, actor, tokenId, kind, key) {
    const list = [...(a.getActorFlags(actor, ECHO) ?? [])];
    const i = list.findIndex(e => e.tokenId === tokenId && e.kind === kind && e.key === key);
    if (i < 0) return false;
    list.splice(i, 1);
    await a.addActorFlags(actor, { [ECHO]: list });
    return true;
}
async function copyHeat(a, reactorToken, to, amount, label) {
    if (!(amount > 0)) return;
    await pushEcho(a, reactorToken.actor, { tokenId: to.id, kind: 'heat', key: amount });
    if (to.actor?.isOwner) await to.actor.update({ 'system.heat.value': (Number(to.actor.system?.heat?.value) || 0) + amount });
    else await a.executeDamageRoll(reactorToken, [to], amount, 'Heat', label);
}
async function copyStatus(a, reactorToken, to, statusId, label) {
    if (statusOn(to.actor, statusId)) return;
    await pushEcho(a, reactorToken.actor, { tokenId: to.id, kind: 'status', key: statusId });
    await a.applyEffectsToTokens({ tokens: [to], effectNames: [statusId], note: label });
}

async function endSymbiosis(a, goblin, reason) {
    const hostId = a.getActorFlags(goblin.actor, HOST);
    if (!hostId) return;
    await a.removeActorFlags(goblin.actor, { [HOST]: true });
    await a.removeGlobalBonus(goblin.actor, (b) => b?.id === COVER_ID);
    const host = canvas.tokens.get(hostId);
    await card(goblin.actor, 'SYMBIOSIS', `<b>${goblin.name}</b> detaches${host ? ` from <b>${host.name}</b>` : ''} (${reason}). It doesn't take a turn until next round.`, 'unlink');
    if (host) await a.knockBackToken([goblin], -1, { title: 'SYMBIOSIS: DETACH', description: `Place ${goblin.name} next to ${host.name}.`, stayAdjacentTo: host, actionName: 'Symbiosis' });
}

export function registerGoblin(api) {
    api.registerDefaultItemReactions({
        'ms_h0r_os_system_upgrade_i': {
            category: 'License: Goblin',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Puppet System: move the target its full Speed',
                    triggers: ['onInvadeHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.techItem?.id === item.id && /puppet/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        for (const t of (data.targets ?? []).map(h => h.target).filter(t => t?.actor)) {
                            const speed = Number(t.actor.system?.speed) || 0;
                            if (!speed) continue;
                            const opts = { free: true, range: speed, title: 'PUPPET SYSTEM', description: `Move ${t.name} up to ${speed} spaces in a direction you choose. It provokes reactions and engagement as normal.` };
                            if (t.document.isOwner) { await a.moveTokenRuler(t, opts); continue; }
                            const plans = await a.moveTokenRuler(t, { ...opts, planOnly: true });
                            const dest = plans?.[0]?.path?.at(-1);
                            if (!dest) continue;
                            await a.asOwner(t).moveTokenRuler(t, { ...opts, presets: { [t.id]: { x: dest.x, y: dest.y } }, description: `${reactorToken.name} puppets ${t.name}: confirm the planned path.` });
                        }
                    }
                },
                {
                    comments: 'Eject Power Cores: Jammed, 2 energy to adjacent characters, once per scene per character',
                    triggers: ['onInvadeHit'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return data.techItem?.id === item.id && /eject/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const used = { ...(a.getActorFlags(reactorToken.actor, EJECT) ?? {}) };
                        for (const t of (data.targets ?? []).map(h => h.target).filter(t => t?.actor)) {
                            if (used[t.actor.id]) {
                                await card(reactorToken.actor, 'EJECT POWER CORES', `Already used on <b>${t.name}</b> this scene: no effect.`, 'ban');
                                continue;
                            }
                            used[t.actor.id] = true;
                            await a.applyEffectsToTokens({ tokens: [t], effectNames: ['jammed'], note: 'Eject Power Cores', duration: a.untilEndOfTurn(t) });
                            const near = canvas.tokens.placeables.filter(o => o.id !== t.id && o.actor && o.actor.type !== 'deployable' && !o.document.hidden && a.getTokenDistance(t, o) <= 1);
                            await card(reactorToken.actor, 'EJECT POWER CORES', `<b>${t.name}</b> is <b>Jammed</b> until the end of its next turn.${near.length ? ` Ejected cores hit ${near.map(o => `<b>${o.name}</b>`).join(', ')} for 2 energy.` : ''}`, 'bolt');
                            if (near.length) await a.executeDamageRoll(reactorToken, near, 2, 'Energy', 'Eject Power Cores');
                        }
                        await a.addActorFlags(reactorToken.actor, { [EJECT]: used });
                    }
                },
                {
                    comments: 'Eject Power Cores: the once-per-scene list resets with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'ejectPowerCoresUsed');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [EJECT]: true });
                    }
                }
            ]
        },

        'ms_metahook': {
            category: 'License: Goblin',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'Metahook: link with an ally',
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
                            title: 'METAHOOK', description: 'Choose an allied character within Sensors and line of sight.',
                            range: 'sensors', count: 1, includeSelf: false, disposition: 'friendly'
                        });
                        const t = picked?.[0];
                        if (!t) return;
                        await a.addActorFlags(reactorToken.actor, { [LINK]: t.id });
                        await card(reactorToken.actor, 'METAHOOK', `<b>${reactorToken.name}</b> links systems with <b>${t.name}</b>. Heat and conditions either takes are copied to the other while ${t.name} stays within Sensors and line of sight.`, 'link');
                    }
                },
                {
                    comments: 'Metahook: copy heat and conditions across the link',
                    triggers: ['onHeatGain', 'onStatusApplied'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const partner = a.getActorFlags(reactorToken.actor, 'metahookPartner');
                        if (!partner || item.system?.destroyed || item.system?.disabled) return false;
                        const id = data.triggeringToken?.id;
                        if (id !== reactorToken.id && id !== partner) return false;
                        if (triggerType === 'onStatusApplied') return a.isConditionStatus(data.statusId);
                        return (data.heatChange ?? 0) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const partner = canvas.tokens.get(a.getActorFlags(reactorToken.actor, LINK));
                        if (!partner?.actor) return a.removeActorFlags(reactorToken.actor, { [LINK]: true });
                        const inRange = a.getTokenDistance(reactorToken, partner) <= sensorsOf(reactorToken.actor) && a.hasLineOfSight(reactorToken, partner);
                        if (!inRange) {
                            await a.removeActorFlags(reactorToken.actor, { [LINK]: true });
                            return card(reactorToken.actor, 'METAHOOK', `<b>${partner.name}</b> is out of Sensors or line of sight: the link breaks.`, 'unlink');
                        }
                        const from = data.triggeringToken;
                        const to = from.id === reactorToken.id ? partner : reactorToken;
                        const heat = triggerType === 'onHeatGain';
                        const key = heat ? data.heatChange : data.statusId;
                        if (await consumeEcho(a, reactorToken.actor, from.id, heat ? 'heat' : 'status', key)) return;
                        if (heat) await copyHeat(a, reactorToken, to, data.heatChange, 'Metahook');
                        else await copyStatus(a, reactorToken, to, data.statusId, 'Metahook');
                    }
                }
            ]
        },

        'ms_h0r_os_system_upgrade_ii': {
            category: 'License: Goblin',
            itemType: 'mech_system',
            reactions: [
                {
                    comments: 'False Idol: choose who the idol protects',
                    triggers: ['onDeploy'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (data.item?.id !== item.id) return false;
                        return (data.deployedTokens ?? []).some(d => /false idol/i.test(String((d?.document ?? d)?.name ?? '')));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const idolDoc = (data.deployedTokens ?? []).map(d => d?.document ?? d).find(d => /false idol/i.test(String(d?.name ?? '')));
                        const old = a.getActorFlags(reactorToken.actor, IDOL);
                        if (old?.idolId && old.idolId !== idolDoc.id) {
                            const oldTok = canvas.tokens.get(old.idolId);
                            if (oldTok) await a.removeDeployableToken(oldTok);
                        }
                        const picked = await a.chooseToken(reactorToken, {
                            title: 'FALSE IDOL', description: 'Who does the idol copy? You or an ally within Sensors.',
                            range: 'sensors', count: 1, includeSelf: true, disposition: 'friendly'
                        });
                        const t = picked?.[0] ?? reactorToken;
                        await a.addActorFlags(reactorToken.actor, { [IDOL]: { idolId: idolDoc.id, protectedId: t.id } });
                        await card(reactorToken.actor, 'FALSE IDOL', `A false idol of <b>${t.name}</b> appears. Hostiles who can see it make a <b>Systems save</b> before acting against ${t.name}; on a failure they believe the idol is real until the end of their next turn.`, 'user-secret');
                    }
                },
                {
                    comments: 'False Idol: Systems save before a hostile attacks the protected character',
                    triggers: ['onInitAttack', 'onInitTechAttack'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const idol = a.getActorFlags(reactorToken.actor, 'falseIdol');
                        if (!idol?.idolId || !canvas.tokens.get(idol.idolId)) return false;
                        const attacker = data.triggeringToken;
                        if (!attacker || attacker.id === idol.idolId || !a.isHostile(reactorToken, attacker)) return false;
                        if (!(data.targets ?? []).some(t => t?.id === idol.protectedId)) return false;
                        return a.hasLineOfSight(attacker, canvas.tokens.get(idol.idolId));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const idol = a.getActorFlags(reactorToken.actor, IDOL);
                        const attacker = data.triggeringToken;
                        const prot = canvas.tokens.get(idol.protectedId);
                        const cancel = data.cancelAttack ?? data.cancelTechAttack;
                        const reason = `${attacker.name} believes the false idol is ${prot?.name ?? 'the target'}: target the idol instead (the action isn't lost).`;
                        if (attacker.actor?.effects?.some(e => e.name === FOOLED)) return cancel?.(reason, 'FALSE IDOL', true);
                        const res = await a.executeSaveVsEffect([attacker], { stat: 'SYS', title: 'False Idol', origin: reactorToken });
                        if (res?.[0]?.passed) return;
                        await a.applyEffectsToTokens({
                            tokens: [attacker],
                            effectNames: [{ name: FOOLED, icon: 'icons/svg/mystery-man.svg', isCustom: true, description: `Can't target ${prot?.name ?? 'the protected character'}; believes the false idol is real.` }],
                            note: 'False Idol', duration: a.untilEndOfTurn(attacker)
                        });
                        cancel?.(reason, 'FALSE IDOL', true);
                    }
                }
            ]
        },

        'mw_autopod': {
            category: 'License: Goblin',
            itemType: 'mech_weapon',
            reactions: [{
                comments: 'Autonomous Assault: automatic hit when an attack within Range 15 consumes Lock On',
                actionType: 'Reaction',
                triggers: ['onAttack'],
                triggerSelf: false, triggerOther: true,
                outOfCombat: false, autoActivate: true, checkReaction: true,
                activationType: 'code', activationMode: 'instead',
                evaluate: function (triggerType, data, reactorToken, item, name, a) {
                    if (item.system?.destroyed || data.triggeringToken?.id === reactorToken.id) return false;
                    return (data.targets ?? []).some(t => t?.actor && a.getTokenDistance(reactorToken, t) <= 15
                        && (t.actor.statuses?.has?.('lockon') || t.actor.system?.statuses?.lockon));
                },
                activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                    const locked = (data.targets ?? []).filter(t => t?.actor && a.getTokenDistance(reactorToken, t) <= 15 && statusOn(t.actor, 'lockon'));
                    a.afterFlow(data, async () => {
                        const consumed = locked.filter(t => !statusOn(t.actor, 'lockon'));
                        if (!consumed.length || !reactorToken.actor.system?.action_tracker?.reaction) return;
                        const pick = consumed[0];
                        const { confirmed } = await a.askCard({
                            title: 'AUTONOMOUS ASSAULT',
                            description: `${data.triggeringToken.name} consumed Lock On on <b>${pick.name}</b>. Spend your reaction for an automatic Autopod hit (3 kinetic)?`,
                            yesText: 'Fire', noText: 'Hold', owner: reactorToken, originToken: reactorToken, relatedToken: pick, item
                        });
                        if (!confirmed) return;
                        if (!(await a.consumeOncePerRound(reactorToken, 'autopod-assault'))) return ui.notifications.warn('Autonomous Assault is 1/round.');
                        await a.setReaction(reactorToken, false);
                        await a.executeDamageRoll(reactorToken, [pick], 3, 'Kinetic', 'Autopod: Autonomous Assault');
                    });
                }
            }]
        },

        [FRAME]: {
            category: 'License: Goblin',
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Symbiosis: adds the Detach quick action',
                    triggers: [],
                    triggerSelf: false, triggerOther: false, autoActivate: false,
                    activationType: 'none',
                    onInit: async function (token, item, api) {
                        await api.addExtraActions(item, [{ name: 'Detach', activation: 'Quick', detail: 'End Symbiosis and detach from your host.' }]);
                    }
                },
                {
                    comments: 'Reactive Code: a free Quick Tech against a hostile whose tech attack hit you',
                    actionType: 'Reaction',
                    triggers: ['onTechHit'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: false, autoActivate: true, checkReaction: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        const attacker = data.triggeringToken;
                        if (!attacker || !a.isHostile(reactorToken, attacker)) return false;
                        return (data.targets ?? []).some(h => h?.target?.id === reactorToken.id);
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const attacker = data.triggeringToken;
                        const { confirmed } = await a.askCard({
                            title: 'REACTIVE CODE',
                            description: `${attacker.name}'s tech attack hit you. Spend your reaction to take a Quick Tech action (Invade, Lock On, Scan...) against ${attacker.name}?`,
                            yesText: 'Respond', noText: 'Ignore', owner: reactorToken, originToken: reactorToken, relatedToken: attacker, item
                        });
                        if (!confirmed) return;
                        await a.setReaction(reactorToken, false);
                        const opts = { duration: 'anyTurnEnd', origin: reactorToken, refresh: true };
                        await a.addGlobalBonus(reactorToken.actor, { id: 'gob-reactive-code-qt', name: 'Reactive Code (free Quick Tech)', type: 'action_cost', actionKind: 'Quick Tech', cost: 'Free', mode: 'add', uses: 1 }, opts);
                        await a.addGlobalBonus(reactorToken.actor, { id: 'gob-reactive-code-inv', name: 'Reactive Code (free Invade)', type: 'action_cost', action: 'Invade', cost: 'Free', mode: 'add', uses: 1 }, opts);
                        await card(reactorToken.actor, 'REACTIVE CODE', `<b>${reactorToken.name}</b> answers <b>${attacker.name}</b>: take one Quick Tech action against them now at the <b>Free</b> cost. Remove the unused option afterwards.`, 'code');
                    }
                },
                {
                    comments: 'Symbiosis: attach to a larger adjacent ally',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id || data.item?.id !== item.id) return false;
                        return !/reactive code/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (/detach/i.test(String(data.actionName ?? ''))) return endSymbiosis(a, reactorToken, 'detached');
                        const mySize = Number(reactorToken.actor.system?.size) || 1;
                        const hosted = new Set(canvas.tokens.placeables.map(t => t.actor && a.getActorFlags(t.actor, HOST)).filter(Boolean));
                        const picked = await a.chooseToken(reactorToken, {
                            title: 'SYMBIOSIS', description: 'Choose a willing, larger, adjacent allied mech that isn\'t already hosting a Goblin.',
                            range: 1, count: 1, includeSelf: false, disposition: 'friendly', soft: false,
                            filter: (t) => t.actor?.type === 'mech' && (Number(t.actor.system?.size) || 1) > mySize && !hosted.has(t.id),
                            filterWarning: 'Needs a larger allied mech that isn\'t hosting a Goblin'
                        });
                        const host = picked?.[0];
                        if (!host) return;
                        await a.addActorFlags(reactorToken.actor, { [HOST]: host.id });
                        await reactorToken.document.update({ x: host.document.x, y: host.document.y, elevation: host.document.elevation });
                        await a.addGlobalBonus(reactorToken.actor, {
                            id: COVER_ID, name: 'Symbiosis (hard cover)', type: 'target_modifier', subtype: 'hard_cover', rollTypes: ['attack'], applyToTargetter: true
                        }, { duration: 'indefinite', origin: reactorToken });
                        await card(reactorToken.actor, 'SYMBIOSIS', `<b>${reactorToken.name}</b> attaches to <b>${host.name}</b>: it moves with its host, has hard cover, and takes any heat and conditions the host takes. From next round it acts during ${host.name}'s turn (two quick actions or one full action), can't move or Overcharge, and ${host.name} may use its Systems, E-Defense and Tech Attack.`, 'link');
                    }
                },
                {
                    comments: 'Symbiosis: move with the host',
                    triggers: ['onMove'],
                    triggerSelf: false, triggerOther: true,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const host = a.getActorFlags(reactorToken.actor, 'symbiosisHost');
                        return !!host && data.triggeringToken?.id === host;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const host = data.triggeringToken;
                        const x = data.endPos?.x ?? host.document.x, y = data.endPos?.y ?? host.document.y;
                        await reactorToken.document.update({ x, y, elevation: host.document.elevation });
                    }
                },
                {
                    comments: 'Symbiosis: take heat and conditions the host takes; Stunned ends it',
                    triggers: ['onHeatGain', 'onStatusApplied'],
                    triggerSelf: true, triggerOther: true,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        const host = a.getActorFlags(reactorToken.actor, 'symbiosisHost');
                        if (!host) return false;
                        const id = data.triggeringToken?.id;
                        if (triggerType === 'onStatusApplied' && data.statusId === 'stunned' && (id === host || id === reactorToken.id)) return true;
                        if (id !== host) return false;
                        if (triggerType === 'onStatusApplied') return a.isConditionStatus(data.statusId);
                        return (data.heatChange ?? 0) > 0;
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        if (triggerType === 'onStatusApplied' && data.statusId === 'stunned') return endSymbiosis(a, reactorToken, 'Stunned');
                        if (triggerType === 'onHeatGain') {
                            await reactorToken.actor.update({ 'system.heat.value': (Number(reactorToken.actor.system?.heat?.value) || 0) + data.heatChange });
                        } else if (!statusOn(reactorToken.actor, data.statusId)) {
                            await a.applyEffectsToTokens({ tokens: [reactorToken], effectNames: [data.statusId], note: 'Symbiosis' });
                        }
                    }
                },
                {
                    comments: 'Symbiosis: ends with the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'symbiosisHost');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await endSymbiosis(a, reactorToken, 'end of scene');
                    }
                }
            ]
        }
    });
}

