// GMS Chomolungma (Operation Solstice Rain) automations. [beta]
//  Data Siphon (frame trait): whenever the Chomolungma makes a tech attack against hostile characters, it may also
//    Scan them. One prompt per attack lists every hostile target, so Wide-Area Code Pulse scans the whole group.
//  Wide-Area Code Pulse (core power): activating it arms the next tech attack; hostile targets that attack misses are
//    Impaired until the end of their next turn. Picking targets (ignoring Invisible and line of sight) and the Invade
//    options on a hit are left to Lancer Automations' tech attack HUD.
//  Brilliance and Advanced Intrusion Package's invade options are not automated yet; Replaceable Parts is applied by
//  the Lancer system.

import { card } from '../common.js';

const FRAME = 'mf_chomolungma';
const ARMED = 'codePulseArmed';
const LIVE = 'codePulseLive';

// Run Lancer's own Scan flow (Lancer Automations overrides its steps) so the result matches a normal Scan.
async function scanTargets(targets) {
    const Flow = game.lancer?.flows?.get('ScanFlow');
    if (!Flow) return ui.notifications.warn('la-talents | Data Siphon: the Lancer Scan flow is not available.');
    for (const t of targets) {
        try { await new Flow(t.actor.uuid, { target: t }).begin(); }
        catch (err) { console.error('la-talents | Data Siphon scan failed for', t.name, err); }
    }
}

export function registerChomolungma(api) {
    api.registerDefaultItemReactions({
        [FRAME]: {
            category: 'GMS: Chomolungma',
            itemType: 'frame',
            reactions: [
                {
                    comments: 'Data Siphon: Scan the hostile targets of your tech attack',
                    triggers: ['onTechAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return (data.targets ?? []).some(t => t?.actor && a.isHostile(reactorToken, t));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const hostiles = (data.targets ?? []).filter(t => t?.actor && a.isHostile(reactorToken, t));
                        if (!hostiles.length) return;
                        const names = hostiles.map(t => t.name).join(', ');
                        const { confirmed } = await a.askCard({
                            title: 'DATA SIPHON',
                            description: `Scan ${hostiles.length > 1 ? `all ${hostiles.length} targets` : names} as part of this tech attack? (${names})`,
                            yesText: 'Scan', noText: 'Skip', owner: reactorToken, originToken: reactorToken, item
                        });
                        if (!confirmed) return;
                        await scanTargets(hostiles);
                    }
                },
                {
                    comments: 'Wide-Area Code Pulse: arm the next tech attack',
                    triggers: ['onActivation'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return data.item?.id === item.id && /code pulse/i.test(String(data.actionName ?? ''));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.addActorFlags(reactorToken.actor, { [ARMED]: true });
                        await card(reactorToken.actor, 'WIDE-AREA CODE PULSE', `Make the special Invade now: target any number of hostiles within Sensors (ignore Invisible and line of sight). Hits get Invade options as normal; misses are <b>Impaired</b> until the end of their next turn. Data Siphon offers to Scan them all.`, 'broadcast-tower');
                    }
                },
                {
                    comments: 'Wide-Area Code Pulse: mark whether this tech attack is the pulse',
                    triggers: ['onTechAttack'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        return !!a.getActorFlags(reactorToken.actor, 'codePulseArmed') || !!a.getActorFlags(reactorToken.actor, 'codePulseLive');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const armed = !!a.getActorFlags(reactorToken.actor, ARMED);
                        await a.removeActorFlags(reactorToken.actor, { [ARMED]: true });
                        if (armed) await a.addActorFlags(reactorToken.actor, { [LIVE]: true });
                        else await a.removeActorFlags(reactorToken.actor, { [LIVE]: true });
                    }
                },
                {
                    comments: 'Wide-Area Code Pulse: Impaired on a miss',
                    triggers: ['onTechMiss'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
                        if (!a.getActorFlags(reactorToken.actor, 'codePulseLive')) return false;
                        return (data.targets ?? []).some(m => m?.target?.actor && a.isHostile(reactorToken, m.target));
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        const missed = (data.targets ?? []).map(m => m?.target).filter(t => t?.actor && a.isHostile(reactorToken, t));
                        for (const t of missed)
                            await a.applyEffectsToTokens({ tokens: [t], effectNames: ['impaired'], note: 'Wide-Area Code Pulse', duration: a.untilEndOfTurn(t) });
                        await card(reactorToken.actor, 'WIDE-AREA CODE PULSE', `Missed: ${missed.map(t => `<b>${t.name}</b>`).join(', ')} ${missed.length > 1 ? 'are' : 'is'} <b>Impaired</b> until the end of their next turn.`, 'broadcast-tower');
                    }
                },
                {
                    comments: 'Wide-Area Code Pulse: clear the pulse markers at the end of the scene',
                    triggers: ['onCombatEnd'],
                    triggerSelf: true, triggerOther: false,
                    outOfCombat: true, autoActivate: true,
                    activationType: 'code', activationMode: 'instead',
                    evaluate: function (triggerType, data, reactorToken, item, name, a) {
                        return !!a.getActorFlags(reactorToken.actor, 'codePulseArmed') || !!a.getActorFlags(reactorToken.actor, 'codePulseLive');
                    },
                    activationCode: async function (triggerType, data, reactorToken, item, name, a) {
                        await a.removeActorFlags(reactorToken.actor, { [ARMED]: true, [LIVE]: true });
                    }
                }
            ]
        }
    });
}
